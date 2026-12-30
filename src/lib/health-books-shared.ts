/** Client-safe health book helpers. Keep Prisma and session code out of this file. */

import { expiryDateBounds } from "@/lib/expiry-date-bounds";
import { toYmdLocal } from "@/lib/expiry-date-input";
import { sameIdSet } from "@/lib/record-form-save";

export const HEALTH_BOOKS_FEATURE_ENABLED = true;
export const HEALTH_BOOK_CARD_STORE_LIMIT = 2;

export type HealthBookPersonDto = {
  id: string;
  name: string;
  expiresOn: string | null;
  userId: string | null;
  storeIds: string[];
};

export type HealthBookCandidateDto = {
  userId: string;
  name: string;
  storeIds: string[];
};

export type HealthBookStoreOption = {
  id: string;
  name: string;
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidHealthBookYmd(value: string): boolean {
  const trimmed = value.trim();
  if (!YMD_RE.test(trimmed)) return false;
  const [year, month, day] = trimmed.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
  );
}

/** Past dates stay allowed within the shared picker window so expired books can be recorded. */
export function isHealthBookDateAllowed(value: string): boolean {
  const trimmed = value.trim();
  if (!isValidHealthBookYmd(trimmed)) return false;
  const { min, max } = expiryDateBounds(true);
  return trimmed >= min && trimmed <= max;
}

export function isHealthBookDatePast(
  value: string,
  today = toYmdLocal(new Date()),
): boolean {
  const trimmed = value.trim();
  return isValidHealthBookYmd(trimmed) && trimmed < today;
}

export function healthBookDraftCanSave(input: {
  extraPerson: boolean;
  name: string;
  expiresOn: string;
  storeIds: string[];
}): boolean {
  if (!input.name.trim()) return false;
  if (!isHealthBookDateAllowed(input.expiresOn)) return false;
  if (input.extraPerson && input.storeIds.length === 0) return false;
  return true;
}

export function healthBookDraftDirty(
  original: {
    name: string;
    expiresOn: string;
    storeIds: string[];
  },
  current: {
    name: string;
    expiresOn: string;
    storeIds: string[];
  },
): boolean {
  return (
    original.name !== current.name ||
    original.expiresOn !== current.expiresOn ||
    !sameIdSet(original.storeIds, current.storeIds)
  );
}

export function formatHealthBookPersonName(
  firstName: string,
  lastName: string,
): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
}

export function healthBookUserDisplayName(
  displayName: string | null | undefined,
  username: string,
): string {
  return (displayName ?? "").trim() || username.trim() || "User";
}

/** Book entries keep their own stored name. Empty rows fall back to the account Name, then username. */
export function healthBookListedName(input: {
  userId: string | null;
  firstName: string;
  lastName: string;
  displayName?: string | null;
  username?: string | null;
}): string {
  const stored = formatHealthBookPersonName(input.firstName, input.lastName);
  if (stored) return stored;
  if (!input.userId) return stored;
  return healthBookUserDisplayName(input.displayName, input.username ?? "");
}

export function normalizeHealthBookName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function formatHealthBookStoreNames(
  storeIds: string[],
  stores: HealthBookStoreOption[],
): string[] {
  const names = new Map(stores.map((store) => [store.id, store.name]));
  return storeIds
    .map((id) => names.get(id)?.trim() ?? "")
    .filter(Boolean);
}

/** Card line: at most two location names, then ... when more remain. */
export function formatHealthBookStoreCardLabel(names: string[]): string {
  const clean = names.map((name) => name.trim()).filter(Boolean);
  if (clean.length <= HEALTH_BOOK_CARD_STORE_LIMIT) return clean.join(", ");
  return `${clean.slice(0, HEALTH_BOOK_CARD_STORE_LIMIT).join(", ")}, ...`;
}

export function compareHealthBookPeople(
  a: Pick<HealthBookPersonDto, "name" | "expiresOn">,
  b: Pick<HealthBookPersonDto, "name" | "expiresOn">,
): number {
  const aDate = a.expiresOn?.trim() || "";
  const bDate = b.expiresOn?.trim() || "";
  if (aDate && bDate && aDate !== bDate) return aDate < bDate ? -1 : 1;
  if (aDate && !bDate) return -1;
  if (!aDate && bDate) return 1;
  return a.name.localeCompare(b.name, "bg");
}

export function personStoreIds(input: {
  userId: string | null;
  userStoreIds: string[];
  extraStoreIds: string[];
}): string[] {
  return input.userId ? input.userStoreIds : input.extraStoreIds;
}

/** Keep the add/edit sheet inside the visible viewport, including when the keyboard is open. */
export function healthBookSheetMaxHeight(viewportHeight: number): string {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return "min(92dvh, 42rem)";
  }
  return `min(42rem, ${Math.max(0, Math.round(viewportHeight) - 12)}px)`;
}

/** Owner sees unassigned team users. Managers only see people on their enabled stores. */
export function isHealthBookPersonInScope(input: {
  isOwner: boolean;
  storeIds: string[];
  enabledStoreIds: string[];
}): boolean {
  if (input.enabledStoreIds.length === 0) return false;
  if (input.storeIds.length === 0) return input.isOwner;
  const enabled = new Set(input.enabledStoreIds);
  return input.storeIds.some((id) => enabled.has(id));
}
