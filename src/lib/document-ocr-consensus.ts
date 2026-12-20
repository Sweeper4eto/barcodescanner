import type { DocumentOcrRow } from "@/lib/document-ai";

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Group key so two lines with the same SKU stay two lines, in page order. */
export function documentOcrRowGroupKey(row: DocumentOcrRow): string {
  const articul = row.articul?.trim();
  if (articul) return `a:${articul}|q:${row.quantity}`;
  const barcode = row.barcode?.trim();
  if (barcode) return `b:${barcode}|q:${row.quantity}`;
  return `n:${normalizeName(row.name)}|q:${row.quantity}`;
}

function sameComparedValues(a: DocumentOcrRow, b: DocumentOcrRow): boolean {
  return (
    (a.articul?.trim() || null) === (b.articul?.trim() || null) &&
    (a.barcode?.trim() || null) === (b.barcode?.trim() || null) &&
    normalizeName(a.name) === normalizeName(b.name) &&
    a.quantity === b.quantity &&
    (a.expiryYmd ?? null) === (b.expiryYmd ?? null) &&
    (a.lot?.trim() || null) === (b.lot?.trim() || null)
  );
}

/**
 * Align rows by SKU/barcode/name + quantity, keeping duplicate lines in order.
 * Returns null when the two passes do not have the same row groups.
 */
export function alignDocumentOcrPasses(
  base: DocumentOcrRow[],
  other: DocumentOcrRow[],
): DocumentOcrRow[] | null {
  if (base.length !== other.length) return null;
  const buckets = new Map<string, DocumentOcrRow[]>();
  for (const row of other) {
    const key = documentOcrRowGroupKey(row);
    const list = buckets.get(key) ?? [];
    list.push(row);
    buckets.set(key, list);
  }
  const aligned: DocumentOcrRow[] = [];
  for (const row of base) {
    const key = documentOcrRowGroupKey(row);
    const list = buckets.get(key);
    const match = list?.shift();
    if (!match) return null;
    aligned.push(match);
  }
  return aligned;
}

/** True when every aligned row has the same compared values. */
export function documentOcrPassesAgree(
  first: DocumentOcrRow[],
  second: DocumentOcrRow[],
): boolean {
  const aligned = alignDocumentOcrPasses(first, second);
  if (!aligned) return false;
  return first.every((row, index) => sameComparedValues(row, aligned[index]!));
}

/**
 * Third full-document pass. Keep a third-pass row only when its values match
 * the aligned row from pass 1 or pass 2. Otherwise keep the first pass row.
 */
export function resolveThirdPassConsensus(
  first: DocumentOcrRow[],
  second: DocumentOcrRow[],
  third: DocumentOcrRow[],
): DocumentOcrRow[] {
  const alignedSecond = alignDocumentOcrPasses(first, second);
  const alignedThird = alignDocumentOcrPasses(first, third);
  return first.map((firstRow, index) => {
    const thirdRow = alignedThird?.[index];
    if (!thirdRow) return firstRow;
    const secondRow = alignedSecond?.[index];
    if (
      sameComparedValues(thirdRow, firstRow) ||
      (secondRow != null && sameComparedValues(thirdRow, secondRow))
    ) {
      return thirdRow;
    }
    return firstRow;
  });
}
