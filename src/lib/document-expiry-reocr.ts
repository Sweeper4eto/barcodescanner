import type { DocumentOcrRow } from "@/lib/document-ai";

const ALERT_TIME_ZONE = "Europe/Sofia";

/** Calendar YYYY-MM-DD in Europe/Sofia. */
export function todayYmdSofia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ALERT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Rows whose Godnost is strictly before today (Sofia) — expired on the scan day. */
export function findExpiredDocumentRows(
  rows: DocumentOcrRow[],
  now: Date = new Date(),
): DocumentOcrRow[] {
  const today = todayYmdSofia(now);
  return rows.filter(
    (row) =>
      typeof row.expiryYmd === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(row.expiryYmd) &&
      row.expiryYmd < today,
  );
}

function formatYmdBg(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}

function normalizeNameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Stable match key: articul → barcode → normalized name. */
export function documentRowMatchKey(row: DocumentOcrRow): string | null {
  const articul = row.articul?.trim();
  if (articul) return `a:${articul}`;
  const barcode = row.barcode?.trim();
  if (barcode) return `b:${barcode}`;
  const name = normalizeNameKey(row.name);
  if (name) return `n:${name}`;
  return null;
}

/**
 * Focused second-pass prompt: re-read Godnost only for the listed expired rows.
 * Does not ask for the whole document again.
 */
export function buildExpiryConfirmSystemPrompt(
  suspects: DocumentOcrRow[],
  todayYmd: string = todayYmdSofia(),
): string {
  const lines = suspects.map((row, index) => {
    const parts = [`${index + 1}.`];
    if (row.articul) parts.push(`SKU ${row.articul}`);
    if (row.name.trim()) parts.push(`"${row.name.trim()}"`);
    parts.push(`qty=${row.quantity}`);
    if (row.expiryYmd) parts.push(`firstExpiry=${formatYmdBg(row.expiryYmd)}`);
    if (row.lot) parts.push(`lot=${row.lot}`);
    return parts.join(" ");
  });

  return `Re-check Godnost (expiry) on this Bulgarian store document photo.

Today (Sofia) is ${formatYmdBg(todayYmd)}. The first OCR pass marked these lines as EXPIRED (Godnost before today). That first date may be wrong (e.g. year 2027 misread as 2026 because of digits in the lot).

SUSPECT LINES (re-read ONLY these products from the photo):
${lines.join("\n")}

OUTPUT (mandatory):
- Return ONLY one JSON object. No markdown. No commentary.
- Root MUST be {"items":[...]} with ONLY the suspect products above (same SKU / name / quantity).
- Each item: {"name":"...","barcode":null,"articul":"...","lot":null,"expiryPrinted":"DD.MM.YYYY","expiryDate":null,"quantity":1}
- expiryDate must always be null. Put the printed Godnost in expiryPrinted exactly as on the photo.
- CRITICAL: copy the Godnost YEAR from the date cell only. Do NOT take 2026/26 digits from the lot/batch code next to it.
- If the same SKU appears on more than one line, re-read each listed line separately. Keep that line's own quantity and Godnost. Do not copy one line's date onto another line with the same SKU.
- If the photo truly shows an expired date, keep that date. If the photo shows a later year (e.g. 2027), return that year.
- Do not invent products that are not in the suspect list. Do not re-extract the whole page.`;
}

function confirmPairScore(
  base: DocumentOcrRow,
  confirm: DocumentOcrRow,
): number {
  const baseKey = documentRowMatchKey(base);
  const confirmKey = documentRowMatchKey(confirm);
  if (!baseKey || baseKey !== confirmKey) return -1;
  let score = 1;
  if (base.quantity === confirm.quantity) score += 4;
  if (base.lot && confirm.lot && base.lot === confirm.lot) score += 3;
  if (base.expiryYmd && confirm.expiryYmd && base.expiryYmd === confirm.expiryYmd) {
    score += 2;
  }
  if (normalizeNameKey(base.name) === normalizeNameKey(confirm.name)) score += 1;
  return score;
}

/**
 * Apply second-pass expiry (and lot when present) onto matching first-pass rows.
 * Other fields stay from the first pass. Unmatched confirm rows are ignored.
 * Same SKU on two lines stays two lines: each confirm row updates only one
 * first-pass row, preferring quantity, lot, and the original expiry.
 * When suspectRows is passed, only those first-pass rows may change.
 */
export function mergeExpiryConfirmRows(
  baseRows: DocumentOcrRow[],
  confirmRows: DocumentOcrRow[],
  suspectRows?: DocumentOcrRow[],
): { rows: DocumentOcrRow[]; updated: number } {
  if (confirmRows.length === 0) return { rows: baseRows, updated: 0 };

  const eligible = suspectRows ? new Set(suspectRows) : null;
  const pairs: { baseIndex: number; confirmIndex: number; score: number }[] = [];
  baseRows.forEach((base, baseIndex) => {
    if (eligible && !eligible.has(base)) return;
    confirmRows.forEach((confirm, confirmIndex) => {
      if (!confirm.expiryYmd) return;
      const score = confirmPairScore(base, confirm);
      if (score > 0) pairs.push({ baseIndex, confirmIndex, score });
    });
  });
  pairs.sort((a, b) => b.score - a.score || a.baseIndex - b.baseIndex);

  const assigned = new Map<number, DocumentOcrRow>();
  const usedConfirm = new Set<number>();
  for (const pair of pairs) {
    if (assigned.has(pair.baseIndex) || usedConfirm.has(pair.confirmIndex)) {
      continue;
    }
    assigned.set(pair.baseIndex, confirmRows[pair.confirmIndex]!);
    usedConfirm.add(pair.confirmIndex);
  }
  if (assigned.size === 0) return { rows: baseRows, updated: 0 };

  let updated = 0;
  const rows = baseRows.map((row, index) => {
    const confirm = assigned.get(index);
    if (!confirm?.expiryYmd) return row;
    if (
      confirm.expiryYmd === row.expiryYmd &&
      (confirm.lot == null || confirm.lot === row.lot)
    ) {
      return row;
    }
    updated += 1;
    return {
      ...row,
      expiryYmd: confirm.expiryYmd,
      lot: confirm.lot ?? row.lot,
    };
  });

  return { rows, updated };
}
