import { temperatureCalendarYmd } from "@/lib/temperature";

export const INCOMING_REMOVED_RETENTION_MONTHS = 3;

/** Soft-deleted incoming files stay until this cutoff, then cron purges them. */
export function incomingRemovedPurgeCutoff(now = new Date()): Date {
  const cutoff = new Date(now.getTime());
  cutoff.setMonth(cutoff.getMonth() - INCOMING_REMOVED_RETENTION_MONTHS);
  return cutoff;
}

export type IncomingDocumentListItem = {
  id: string;
  filePath: string;
  fileMime: string;
  fileLabel: string | null;
  uploadedAt: string;
  journalYmd: string;
  addedByName: string | null;
  supplierName: string | null;
  documentNumber: string | null;
  comment: string | null;
};

export type IncomingDocumentDetail = IncomingDocumentListItem & {
  storeId: string;
  supplierAddress: string | null;
  supplierTaxId: string | null;
  documentKind: string | null;
  documentDate: string | null;
  recipient: string | null;
  headerOcrStatus: string;
  photos: Array<{ id: string; imagePath: string; createdAt: string }>;
  entries: Array<{
    id: string;
    inventoryEntryId: string | null;
    productName: string;
    barcode: string | null;
    quantity: number;
    expiryYmd: string;
  }>;
};

export const INCOMING_DOCUMENT_KINDS = ["invoice", "goods_receipt"] as const;
export type IncomingDocumentKind = (typeof INCOMING_DOCUMENT_KINDS)[number];

export type IncomingHeaderFields = {
  supplierName: string | null;
  supplierAddress: string | null;
  supplierTaxId: string | null;
  documentKind: IncomingDocumentKind | null;
  documentNumber: string | null;
  documentDate: string | null;
  recipient: string | null;
};

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

export function normalizeIncomingHeader(raw: unknown): IncomingHeaderFields {
  const row =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const kindRaw = emptyToNull(
    typeof row.documentKind === "string" ? row.documentKind : null,
  )?.toLowerCase();
  let documentKind: IncomingDocumentKind | null = null;
  if (
    kindRaw === "invoice" ||
    kindRaw === "фактура" ||
    kindRaw === "faktura"
  ) {
    documentKind = "invoice";
  } else if (
    kindRaw === "goods_receipt" ||
    kindRaw === "goods-receipt" ||
    kindRaw === "стокова разписка" ||
    kindRaw === "стокова" ||
    kindRaw === "delivery_note"
  ) {
    documentKind = "goods_receipt";
  }

  const dateRaw = emptyToNull(
    typeof row.documentDate === "string" ? row.documentDate : null,
  );
  let documentDate: string | null = null;
  if (dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)) {
    documentDate = dateRaw;
  } else if (dateRaw) {
    const dmy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(dateRaw);
    if (dmy) {
      documentDate = `${dmy[3]}-${dmy[2]!.padStart(2, "0")}-${dmy[1]!.padStart(2, "0")}`;
    }
  }

  return {
    supplierName: emptyToNull(
      typeof row.supplierName === "string" ? row.supplierName : null,
    ),
    supplierAddress: emptyToNull(
      typeof row.supplierAddress === "string" ? row.supplierAddress : null,
    ),
    supplierTaxId: emptyToNull(
      typeof row.supplierTaxId === "string" ? row.supplierTaxId : null,
    ),
    documentKind,
    documentNumber: emptyToNull(
      typeof row.documentNumber === "string" ? row.documentNumber : null,
    ),
    documentDate,
    recipient: emptyToNull(
      typeof row.recipient === "string" ? row.recipient : null,
    ),
  };
}

export function incomingCalendarYmd(date: Date = new Date()): string {
  return temperatureCalendarYmd(date);
}

export function isIncomingYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** Day the incoming journal shows this copy under. */
export function incomingJournalYmd(doc: {
  journalYmd?: string | null;
  uploadedAt: Date | string;
}): string {
  const stored = doc.journalYmd?.trim() ?? "";
  if (isIncomingYmd(stored)) return stored;
  const uploadedAt =
    typeof doc.uploadedAt === "string" ? new Date(doc.uploadedAt) : doc.uploadedAt;
  return incomingCalendarYmd(uploadedAt);
}

export function incomingDayBounds(ymd: string): { start: Date; end: Date } {
  const start = new Date(`${ymd}T00:00:00.000Z`);
  start.setUTCDate(start.getUTCDate() - 1);
  const end = new Date(`${ymd}T00:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 2);
  return { start, end };
}

export type IncomingDocumentFormFields = {
  comment: string;
  supplierName: string;
  supplierAddress: string;
  supplierTaxId: string;
  documentKind: string;
  documentNumber: string;
  documentDate: string;
  recipient: string;
};

export function incomingDocumentFormFields(
  doc: Pick<
    IncomingDocumentDetail,
    | "comment"
    | "supplierName"
    | "supplierAddress"
    | "supplierTaxId"
    | "documentKind"
    | "documentNumber"
    | "documentDate"
    | "recipient"
  >,
): IncomingDocumentFormFields {
  return {
    comment: doc.comment ?? "",
    supplierName: doc.supplierName ?? "",
    supplierAddress: doc.supplierAddress ?? "",
    supplierTaxId: doc.supplierTaxId ?? "",
    documentKind: doc.documentKind ?? "",
    documentNumber: doc.documentNumber ?? "",
    documentDate: doc.documentDate ?? "",
    recipient: doc.recipient ?? "",
  };
}

export function incomingDocumentFormDirty(
  doc: Parameters<typeof incomingDocumentFormFields>[0],
  form: IncomingDocumentFormFields,
): boolean {
  const saved = incomingDocumentFormFields(doc);
  return (
    saved.comment !== form.comment ||
    saved.supplierName !== form.supplierName ||
    saved.supplierAddress !== form.supplierAddress ||
    saved.supplierTaxId !== form.supplierTaxId ||
    saved.documentKind !== form.documentKind ||
    saved.documentNumber !== form.documentNumber ||
    saved.documentDate !== form.documentDate ||
    saved.recipient !== form.recipient
  );
}

export type IncomingSearchFields = {
  supplierName?: string | null;
  supplierAddress?: string | null;
  supplierTaxId?: string | null;
  documentKind?: string | null;
  documentNumber?: string | null;
  documentDate?: string | null;
  recipient?: string | null;
  comment?: string | null;
  fileLabel?: string | null;
  journalYmd?: string | null;
  addedByName?: string | null;
  entries?: Array<{
    productName?: string | null;
    barcode?: string | null;
    expiryYmd?: string | null;
    articul?: string | null;
    lot?: string | null;
    linkedProductName?: string | null;
    linkedBarcode?: string | null;
  }>;
};

function foldIncomingSearch(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when the query matches document fields or a linked product/attribute. */
export function incomingDocumentMatchesQuery(
  doc: IncomingSearchFields,
  query: string,
): boolean {
  const needle = foldIncomingSearch(query);
  if (!needle) return true;
  const haystacks = [
    doc.supplierName,
    doc.supplierAddress,
    doc.supplierTaxId,
    doc.documentKind,
    doc.documentNumber,
    doc.documentDate,
    doc.recipient,
    doc.comment,
    doc.fileLabel,
    doc.journalYmd,
    doc.addedByName,
    ...(doc.entries ?? []).flatMap((entry) => [
      entry.productName,
      entry.barcode,
      entry.expiryYmd,
      entry.articul,
      entry.lot,
      entry.linkedProductName,
      entry.linkedBarcode,
    ]),
  ];
  return haystacks.some((value) => foldIncomingSearch(value).includes(needle));
}

export type IncomingFilePreviewKind = "image" | "pdf" | "text" | "file";

/** How the incoming journal should open a stored page copy. */
export function incomingFilePreviewKind(
  mime: string,
  filePath?: string | null,
): IncomingFilePreviewKind {
  const lower = mime.toLowerCase();
  const path = (filePath ?? "").toLowerCase();
  if (lower.startsWith("image/")) return "image";
  if (lower === "application/pdf" || path.endsWith(".pdf")) return "pdf";
  if (
    lower.startsWith("text/") ||
    lower === "text/csv" ||
    path.endsWith(".csv") ||
    path.endsWith(".txt")
  ) {
    return "text";
  }
  return "file";
}
