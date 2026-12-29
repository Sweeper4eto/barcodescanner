import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  INCOMING_MANUAL_PAGE_MAX,
  incomingCalendarYmd,
  incomingDocumentInclude,
  isIncomingYmd,
  listIncomingDocumentsForDay,
  persistIncomingPages,
  requireIncomingAccess,
  toIncomingListItem,
} from "@/lib/incoming-control";
import { queueIncomingHeaderOcr } from "@/lib/incoming-header-ocr";
import { UploadError } from "@/lib/upload";
import { apiT } from "@/i18n";

const createSchema = z.object({
  storeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pages: z
    .array(
      z.object({
        label: z.string().max(200).optional().nullable(),
        dataUrl: z.string().min(32),
      }),
    )
    .min(1)
    .max(INCOMING_MANUAL_PAGE_MAX),
});

export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const date = url.searchParams.get("date")?.trim() || incomingCalendarYmd();
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  if (!isIncomingYmd(date)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingAccess(session.userId, storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const documents = await listIncomingDocumentsForDay(storeId, date);

  return NextResponse.json({
    todayYmd: incomingCalendarYmd(),
    date,
    documents: documents.map(toIncomingListItem),
  });
}

export async function POST(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingAccess(session.userId, parsed.data.storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  try {
    const ids = await persistIncomingPages({
      storeId: parsed.data.storeId,
      userId: session.userId,
      journalYmd: parsed.data.date,
      pages: parsed.data.pages,
    });
    await queueIncomingHeaderOcr(ids);
    const documents = await db.incomingDocument.findMany({
      where: { id: { in: ids }, storeId: parsed.data.storeId },
      include: incomingDocumentInclude,
      orderBy: { uploadedAt: "desc" },
    });
    return NextResponse.json({
      documents: documents.map(toIncomingListItem),
    });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json(
        { error: apiT(request, error.errorKey) },
        { status: 400 },
      );
    }
    console.error("incoming manual add failed", error);
    return NextResponse.json(
      { error: apiT(request, "errors.saveFailed") },
      { status: 500 },
    );
  }
}
