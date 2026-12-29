import { extractDocumentJson, documentDataUrlFromPath } from "@/lib/document-ai";
import { db } from "@/lib/db";
import {
  normalizeIncomingHeader,
  type IncomingHeaderFields,
} from "@/lib/incoming-control";
import { shouldMockDocumentOcr } from "@/lib/document-ocr-mock";

const HEADER_PROMPT = `Read the header of a Bulgarian store delivery document (invoice / фактура or goods receipt / стокова разписка).
Return ONLY one JSON object. No markdown. Shape:
{"supplierName":null,"supplierAddress":null,"supplierTaxId":null,"documentKind":null,"documentNumber":null,"documentDate":null,"recipient":null}
Rules:
- Fill a field only when it is printed on this page. Otherwise leave it null.
- Never invent a supplier, number, date, tax id, or recipient.
- documentKind is "invoice" for фактура, "goods_receipt" for стокова разписка / приемно-предавателен документ. Otherwise null.
- documentDate is YYYY-MM-DD when a clear document date is printed.
- supplierTaxId is ЕИК, ЕИК по БУЛСТАТ, or ДДС номер as printed.
- Do not extract product rows.`;

export function mockIncomingHeader(): IncomingHeaderFields {
  return {
    supplierName: "Демо Доставчик ООД",
    supplierAddress: "ул. Склад 1, София",
    supplierTaxId: "123456789",
    documentKind: "goods_receipt",
    documentNumber: "SR-1001",
    documentDate: "2026-12-27",
    recipient: "Магазин 1177",
  };
}

export async function extractIncomingHeader(
  dataUrl: string,
): Promise<IncomingHeaderFields> {
  if (shouldMockDocumentOcr()) {
    return mockIncomingHeader();
  }
  const json = await extractDocumentJson(
    dataUrl,
    HEADER_PROMPT,
    "Extract the document header fields listed in the system instructions.",
  );
  return normalizeIncomingHeader(json);
}

export async function runIncomingHeaderOcr(documentId: string): Promise<void> {
  const doc = await db.incomingDocument.findUnique({
    where: { id: documentId },
    select: { id: true, filePath: true, headerOcrStatus: true, removedAt: true },
  });
  if (!doc || doc.removedAt) return;
  try {
    const dataUrl = await documentDataUrlFromPath(doc.filePath);
    const header = await extractIncomingHeader(dataUrl);
    const current = await db.incomingDocument.findUnique({
      where: { id: documentId },
    });
    if (!current || current.removedAt) return;
    await db.incomingDocument.update({
      where: { id: documentId },
      data: {
        supplierName: current.supplierName ?? header.supplierName,
        supplierAddress: current.supplierAddress ?? header.supplierAddress,
        supplierTaxId: current.supplierTaxId ?? header.supplierTaxId,
        documentKind: current.documentKind ?? header.documentKind,
        documentNumber: current.documentNumber ?? header.documentNumber,
        documentDate: current.documentDate ?? header.documentDate,
        recipient: current.recipient ?? header.recipient,
        headerOcrStatus: "done",
      },
    });
  } catch (error) {
    console.error("incoming header OCR failed", documentId, error);
    await db.incomingDocument.update({
      where: { id: documentId },
      data: { headerOcrStatus: "failed" },
    }).catch(() => undefined);
  }
}

export async function queueIncomingHeaderOcr(
  documentIds: string[],
): Promise<void> {
  if (documentIds.length === 0) return;
  const run = async () => {
    for (const id of documentIds) {
      await runIncomingHeaderOcr(id);
    }
  };
  if (process.env.TEST_MODE === "1") {
    await run();
    return;
  }
  void run();
}
