import type { DocumentOcrRow } from "@/lib/document-ai";

function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** First product has no date, but a later product on the same page does. */
export function firstDocumentRowNeedsExpiryRecovery(
  rows: DocumentOcrRow[],
): boolean {
  if (rows.length < 2) return false;
  if (rows[0]?.expiryYmd) return false;
  return rows.slice(1).some((row) => Boolean(row.expiryYmd));
}

function rowsLikelySame(base: DocumentOcrRow, recovered: DocumentOcrRow): boolean {
  const baseArt = digitsOnly(base.articul) || digitsOnly(base.barcode);
  const recoveredArt = digitsOnly(recovered.articul) || digitsOnly(recovered.barcode);
  if (
    baseArt.length >= 4 &&
    recoveredArt.length >= 4 &&
    (baseArt.includes(recoveredArt) || recoveredArt.includes(baseArt))
  ) {
    return true;
  }
  const baseName = normalizeName(base.name);
  const recoveredName = normalizeName(recovered.name);
  if (!baseName || !recoveredName) return false;
  if (baseName === recoveredName) return true;
  if (baseName.includes(recoveredName) || recoveredName.includes(baseName)) {
    return true;
  }
  const baseHead = baseName.split(" ").slice(0, 2).join(" ");
  const recoveredHead = recoveredName.split(" ").slice(0, 2).join(" ");
  return baseHead.length >= 6 && baseHead === recoveredHead;
}

/**
 * Copy expiry (and lot, when missing) from a recovery pass onto matching rows.
 * Never overwrite a date the first pass already read.
 */
export function fillMissingDocumentExpiries(
  baseRows: DocumentOcrRow[],
  recoveredRows: DocumentOcrRow[],
): { rows: DocumentOcrRow[]; filled: number } {
  if (baseRows.length === 0 || recoveredRows.length === 0) {
    return { rows: baseRows, filled: 0 };
  }

  const used = new Set<number>();
  let filled = 0;
  const rows = baseRows.map((base) => {
    if (base.expiryYmd) return base;
    const matchIndex = recoveredRows.findIndex(
      (recovered, index) =>
        !used.has(index) &&
        Boolean(recovered.expiryYmd) &&
        rowsLikelySame(base, recovered),
    );
    if (matchIndex < 0) return base;
    used.add(matchIndex);
    const recovered = recoveredRows[matchIndex]!;
    filled += 1;
    return {
      ...base,
      expiryYmd: recovered.expiryYmd,
      lot: base.lot ?? recovered.lot,
    };
  });

  return { rows, filled };
}

/**
 * Fill only the first product, and only from a matching recovered row that
 * already has a date. A blank first band stays blank.
 */
export function fillFirstDocumentRowExpiry(
  baseRows: DocumentOcrRow[],
  recoveredRows: DocumentOcrRow[],
): { rows: DocumentOcrRow[]; filled: number } {
  const first = baseRows[0];
  if (!first || first.expiryYmd || recoveredRows.length === 0) {
    return { rows: baseRows, filled: 0 };
  }
  const recovered = recoveredRows.find(
    (row) => Boolean(row.expiryYmd) && rowsLikelySame(first, row),
  );
  if (!recovered?.expiryYmd) return { rows: baseRows, filled: 0 };
  return {
    rows: [
      {
        ...first,
        expiryYmd: recovered.expiryYmd,
      },
      ...baseRows.slice(1),
    ],
    filled: 1,
  };
}
