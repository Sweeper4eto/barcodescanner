import { Prisma } from "@/generated/prisma/client";

/**
 * SQLite LIKE / LOWER only fold ASCII A–Z. Bulgarian Cyrillic stays
 * case-sensitive there. JS toLowerCase handles Unicode; use it for
 * in-memory match, or sqlFoldColumn for raw SQL LIKE.
 */

/** Bulgarian + common Cyrillic uppercase that SQLite will not fold. */
const CYRILLIC_UPPER =
  "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЬЮЯЇІЄҐЎ";
const CYRILLIC_LOWER =
  "абвгдеёжзийклмнопрстуфхцчшщъьюяїієґў";

export function normalizeSearchText(value: string): string {
  return value.trim().toLowerCase();
}

/** Stored catalog search key: trimmed lowercase name, including Cyrillic. */
export function foldProductName(name: string): string {
  return normalizeSearchText(name);
}

export type AuditSearchFields = {
  username?: string | null;
  event?: string | null;
  details?: string | null;
  payloadJson?: string | null;
  ipAddress?: string | null;
  deviceInfo?: string | null;
};

/** Stored audit search blob: same fields as free-text search, lowercased. */
export function buildAuditSearchFolded(row: AuditSearchFields): string {
  return [
    row.username ?? "",
    row.event ?? "",
    row.details ?? "",
    row.payloadJson ?? "",
    row.ipAddress ?? "",
    row.deviceInfo ?? "",
  ]
    .join("\n")
    .toLowerCase();
}

/** Escape `!`, `%`, and `_` so a user needle cannot widen a LIKE prefix. */
export function escapeSqliteLike(value: string): string {
  return value.replace(/[!%_]/g, (ch) => `!${ch}`);
}

/**
 * Inclusive/exclusive bounds so `column >= gte AND column < lt`
 * matches the same rows as `column LIKE prefix%`, and can use a BINARY index.
 */
export function sqlitePrefixRange(prefix: string): { gte: string; lt: string } {
  const chars = [...prefix];
  if (chars.length === 0) return { gte: "", lt: "\uffff" };
  const last = chars.pop()!;
  const next = String.fromCodePoint((last.codePointAt(0) ?? 0) + 1);
  return { gte: prefix, lt: `${chars.join("")}${next}` };
}

export function searchTextIncludes(
  haystack: string | null | undefined,
  needle: string,
): boolean {
  const n = normalizeSearchText(needle);
  if (!n) return true;
  if (!haystack) return false;
  return normalizeSearchText(haystack).includes(n);
}

/**
 * Trusted SQL identifier only (e.g. `name`, `Product.name`).
 * LOWER() for ASCII + REPLACE chain for Cyrillic uppercase.
 */
export function sqlFoldColumn(column: string): Prisma.Sql {
  if (!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(column)) {
    throw new Error("sqlFoldColumn: invalid column identifier");
  }
  let expr = `LOWER(${column})`;
  for (let i = 0; i < CYRILLIC_UPPER.length; i++) {
    const from = CYRILLIC_UPPER[i];
    const to = CYRILLIC_LOWER[i];
    expr = `REPLACE(${expr}, '${from}', '${to}')`;
  }
  return Prisma.raw(expr);
}

/** LIKE pattern for a needle already passed through normalizeSearchText. */
export function sqlContainsPattern(normalizedNeedle: string): string {
  return `%${normalizedNeedle}%`;
}

export function sqlPrefixPattern(normalizedNeedle: string): string {
  return `${normalizedNeedle}%`;
}
