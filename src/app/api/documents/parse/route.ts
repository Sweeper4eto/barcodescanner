export const maxDuration = 300;

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { userCanAccessRetailStore } from "@/lib/store-access";
import {
  documentDataUrlFromPath,
  extractDocumentRows,
  extractDocumentRowsFromPath,
  GEMINI_PAID_FALLBACK_MODEL,
  getDocumentAiStatus,
  isDocumentAiConfigured,
} from "@/lib/document-ai";
import {
  fillFirstDocumentRowExpiry,
  firstDocumentRowNeedsExpiryRecovery,
} from "@/lib/document-expiry-recover";
import { cropFirstProductBand } from "@/lib/document-first-row-band";
import { isImageDataUrl } from "@/lib/document-upload-types";
import { matchDocumentRows } from "@/lib/document-match";
import {
  mockDocumentOcrRows,
  shouldMockDocumentOcr,
} from "@/lib/document-ocr-mock";
import { takeDocumentOcrSlot } from "@/lib/document-ocr-rate-limit";
import {
  recordDocumentOcrPaidUse,
  recordDocumentOcrScan,
} from "@/lib/document-ocr-usage";
import { notifyAdminsDocumentAiFailure } from "@/lib/document-ai-admin-alert";
import {
  createDocumentExpiryAlert,
  findLongExpiredDocumentRows,
  readDocumentAlertImage,
} from "@/lib/document-expiry-alert";
import { findExpiredDocumentRows } from "@/lib/document-expiry-reocr";
import {
  documentOcrPassesAgree,
  resolveThirdPassConsensus,
} from "@/lib/document-ocr-consensus";
import { deleteLocalUpload } from "@/lib/upload";
import { apiT } from "@/i18n";

const parseSchema = z
  .object({
    storeId: z.string().min(1),
    dataUrl: z.string().min(32).optional(),
    imagePath: z.string().min(1).optional(),
  })
  .refine((value) => Boolean(value.dataUrl || value.imagePath), {
    message: "image required",
  });

function publicOcrError(request: Request, message: string): string {
  const lower = message.toLowerCase();
  if (message === "OCR_CASCADE_EXHAUSTED") {
    return apiT(request, "errors.documentAiTryAgainLater");
  }
  if (
    lower.includes("free_tier") ||
    lower.includes("generate_content_free_tier")
  ) {
    return apiT(request, "errors.documentAiQuotaExceeded");
  }
  if (message.startsWith("OCR_PROVIDER:")) {
    return apiT(request, "errors.documentParseFailed");
  }
  if (message.startsWith("OCR_EMPTY:")) {
    return apiT(request, "errors.documentNoItems");
  }
  if (message === "OCR_PARSE_FAILED") {
    return apiT(request, "errors.documentParseFailed");
  }
  if (message === "OCR_NOT_CONFIGURED") {
    return apiT(request, "errors.documentAiNotConfigured");
  }
  if (message === "UNSUPPORTED_DOCUMENT_TYPE") {
    return apiT(request, "errors.invalidDocumentFormat");
  }
  if (message === "OCR_DOCUMENT_NEEDS_GEMINI") {
    return apiT(request, "errors.documentNeedsGemini");
  }
  return apiT(request, "errors.documentParseFailed");
}

export async function POST(request: Request) {
  // Outer guard: never let an unhandled throw become an HTML 500 (which the
  // client cannot parse and mis-reports as a body-size error).
  try {
    let session;
    try {
      session = await requireSession();
    } catch {
      return NextResponse.json(
        { error: apiT(request, "errors.unauthorized") },
        { status: 401 },
      );
    }

    const useMock = shouldMockDocumentOcr();
    if (!useMock && !isDocumentAiConfigured()) {
      return NextResponse.json(
        { error: apiT(request, "errors.documentAiNotConfigured") },
        { status: 503 },
      );
    }

    const json = await request.json().catch(() => null);
    if (!json) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    const parsed = parseSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }

    let store;
    try {
      store = await userCanAccessRetailStore(
        session.userId,
        parsed.data.storeId,
      );
    } catch (error) {
      console.error("document parse: store access check failed", error);
      return NextResponse.json(
        { error: apiT(request, "errors.pageLoadFailed") },
        { status: 503 },
      );
    }
    if (!store) {
      return NextResponse.json(
        { error: apiT(request, "errors.noStoreAccess") },
        { status: 403 },
      );
    }

    const retryAfterMs = takeDocumentOcrSlot(session.userId);
    if (retryAfterMs !== null) {
      return NextResponse.json(
        { error: apiT(request, "errors.documentScanRateLimited") },
        {
          status: 429,
          headers: { "Retry-After": String(Math.ceil(retryAfterMs / 1000)) },
        },
      );
    }

    // Log as soon as the photo arrives — if this is missing while the phone
    // spins, the delay is still on-device (prep/upload), not Gemini.
    console.log(
      `document parse: request received store=${parsed.data.storeId} user=${session.username}`,
    );

    const scanMeta = {
      userId: session.userId,
      username: session.username,
      storeId: parsed.data.storeId,
    };

    try {
      const extractStart = Date.now();
      let rows;
      if (useMock) {
        // Brief delay so the processing UI is visible while testing design.
        await new Promise((r) => setTimeout(r, 700));
        rows = mockDocumentOcrRows();
        console.info(
          `[document parse] OCR mock — ${rows.length} rows (set OCR_MOCK=0 for real AI)`,
        );
        if (parsed.data.imagePath) {
          await deleteLocalUpload(parsed.data.imagePath);
        }
      } else {
        const extracted = parsed.data.imagePath
          ? await extractDocumentRowsFromPath(parsed.data.imagePath)
          : await extractDocumentRows(parsed.data.dataUrl!);
        rows = extracted.rows;
        let usedPaidFallback = extracted.usedPaidFallback;

        // Recheck the whole document when the first pass has an expired date.
        // Do not re-OCR only the suspect lines: that pass was copying neighbor dates.
        const expiredSuspects = findExpiredDocumentRows(rows);
        if (expiredSuspects.length > 0) {
          const recheckStarted = Date.now();
          try {
            const extractAgain = () =>
              parsed.data.imagePath
                ? extractDocumentRowsFromPath(parsed.data.imagePath)
                : extractDocumentRows(parsed.data.dataUrl!);
            const second = await extractAgain();
            usedPaidFallback = usedPaidFallback || second.usedPaidFallback;
            if (documentOcrPassesAgree(rows, second.rows)) {
              rows = second.rows;
              console.log(
                `document parse: full recheck pass=2 agree=1 rows=${rows.length} ms=${Date.now() - recheckStarted} user=${session.username}`,
              );
            } else {
              const third = await extractAgain();
              usedPaidFallback = usedPaidFallback || third.usedPaidFallback;
              rows = resolveThirdPassConsensus(rows, second.rows, third.rows);
              console.log(
                `document parse: full recheck pass=3 agree=0 rows=${rows.length} ms=${Date.now() - recheckStarted} user=${session.username}`,
              );
            }
          } catch (confirmError) {
            console.warn(
              "document parse: full recheck OCR failed; keeping first pass",
              confirmError,
            );
          }
        }

        // Re-read only the first product band, bounded by the printed
        // horizontal separator lines. If that band has no date, leave it empty.
        if (firstDocumentRowNeedsExpiryRecovery(rows)) {
          const recoverStarted = Date.now();
          try {
            const sourceUrl = parsed.data.dataUrl
              ? parsed.data.dataUrl
              : parsed.data.imagePath
                ? await documentDataUrlFromPath(parsed.data.imagePath)
                : null;
            if (sourceUrl && isImageDataUrl(sourceUrl)) {
              const band = await cropFirstProductBand(sourceUrl);
              if (band) {
                const recovered = await extractDocumentRows(band.dataUrl);
                usedPaidFallback =
                  usedPaidFallback || recovered.usedPaidFallback;
                const filled = fillFirstDocumentRowExpiry(
                  rows,
                  recovered.rows,
                );
                rows = filled.rows;
                console.log(
                  `document parse: first-row band recovery filled=${filled.filled} top=${band.top} height=${band.height} rows=${rows.length} ms=${Date.now() - recoverStarted} user=${session.username}`,
                );
              }
            }
          } catch (recoverError) {
            console.warn(
              "document parse: first-row band recovery failed; keeping first pass",
              recoverError,
            );
          }
        }

        if (usedPaidFallback) {
          void recordDocumentOcrPaidUse({
            userId: session.userId,
            username: session.username,
            storeId: parsed.data.storeId,
            model: GEMINI_PAID_FALLBACK_MODEL,
          });
          console.log(
            `document parse: paid last resort used model=${GEMINI_PAID_FALLBACK_MODEL} user=${session.username}`,
          );
        }
        if (findLongExpiredDocumentRows(rows).length > 0) {
          const image = await readDocumentAlertImage(parsed.data);
          await createDocumentExpiryAlert({
            userId: session.userId,
            username: session.username,
            clientId: store.clientId,
            storeId: store.id,
            storeName: store.name,
            rows,
            image,
          });
        }
        if (parsed.data.imagePath) {
          await deleteLocalUpload(parsed.data.imagePath);
        }
      }
      const extractMs = Date.now() - extractStart;

      // Count only after OCR finished (empty draft still counts as success).
      void recordDocumentOcrScan({ ...scanMeta, success: true });

      if (rows.length === 0) {
        return NextResponse.json(
          { error: apiT(request, "errors.documentNoItems") },
          { status: 422 },
        );
      }
      const matchStart = Date.now();
      const items = await matchDocumentRows(parsed.data.storeId, rows);
      console.log(
        `document parse timing: extract=${extractMs}ms match=${Date.now() - matchStart}ms rows=${rows.length}${useMock ? " mock=1" : ""}`,
      );
      return NextResponse.json({ items, mock: useMock || undefined });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message === "INVALID_IMAGE") {
        return NextResponse.json(
          { error: apiT(request, "errors.invalidImage") },
          { status: 400 },
        );
      }
      void recordDocumentOcrScan({ ...scanMeta, success: false });
      const status = getDocumentAiStatus();
      console.error("document parse failed", {
        message,
        provider: status.provider,
        model: status.model,
        error,
      });
      void notifyAdminsDocumentAiFailure(message);
      return NextResponse.json(
        { error: publicOcrError(request, message) },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error("document parse: unhandled error", error);
    return NextResponse.json(
      { error: apiT(request, "errors.documentParseFailed") },
      { status: 500 },
    );
  }
}
