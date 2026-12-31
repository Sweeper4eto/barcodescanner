/** Client-safe DDD helpers. Keep Prisma and session code out of this file. */

import { expiryDateBounds } from "@/lib/expiry-date-bounds";
import { sameStringList } from "@/lib/record-form-save";
import { isLocalUploadPath } from "@/lib/upload-path";

export const DDD_FEATURE_ENABLED = true;
export const DDD_MAX_PHOTOS = 8;
export const DDD_DESCRIPTION_MAX = 2000;

export const DDD_STATUSES = ["upcoming", "passed"] as const;
export type DddStatus = (typeof DDD_STATUSES)[number];

export type DddVisitPhotoDto = {
  id: string;
  imagePath: string;
};

export type DddVisitDto = {
  id: string;
  storeId: string;
  status: DddStatus;
  treatedOn: string | null;
  description: string;
  photos: DddVisitPhotoDto[];
  createdAt: string;
  passedAt: string | null;
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDddStatus(value: string | null | undefined): value is DddStatus {
  return value === "upcoming" || value === "passed";
}

export function isValidDddYmd(value: string): boolean {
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

/** Past and future dates stay allowed within the shared picker window. */
export function isDddDateAllowed(value: string): boolean {
  const trimmed = value.trim();
  if (!isValidDddYmd(trimmed)) return false;
  const { min, max } = expiryDateBounds(true);
  return trimmed >= min && trimmed <= max;
}

export function normalizeDddDescription(value: string | null | undefined): string {
  return (value ?? "").trim().slice(0, DDD_DESCRIPTION_MAX);
}

export function normalizeDddPhotoPaths(paths: unknown): string[] | null {
  if (!Array.isArray(paths)) return null;
  if (paths.length > DDD_MAX_PHOTOS) return null;
  const clean: string[] = [];
  for (const path of paths) {
    if (typeof path !== "string" || !isLocalUploadPath(path)) return null;
    if (!clean.includes(path)) clean.push(path);
  }
  return clean;
}

export function dddDraftDirty(
  original: {
    treatedOn: string;
    description: string;
    photoPaths: string[];
  },
  current: {
    treatedOn: string;
    description: string;
    photoPaths: string[];
  },
): boolean {
  return (
    original.treatedOn !== current.treatedOn ||
    original.description !== current.description ||
    !sameStringList(original.photoPaths, current.photoPaths)
  );
}

/** Mark as passed needs a valid date and at least one protocol photo. */
export function dddCanMarkPassed(input: {
  status: DddStatus;
  treatedOn: string;
  photoCount: number;
}): boolean {
  if (input.status !== "upcoming") return false;
  if (!isDddDateAllowed(input.treatedOn)) return false;
  return input.photoCount > 0;
}

/**
 * Oldest at the bottom. Upcoming and the visit that just passed stay at the top.
 */
export function compareDddVisits(
  a: Pick<DddVisitDto, "status" | "treatedOn" | "createdAt" | "passedAt">,
  b: Pick<DddVisitDto, "status" | "treatedOn" | "createdAt" | "passedAt">,
): number {
  const aUpcoming = a.status === "upcoming" ? 0 : 1;
  const bUpcoming = b.status === "upcoming" ? 0 : 1;
  if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;

  const aDate = a.treatedOn?.trim() || "";
  const bDate = b.treatedOn?.trim() || "";
  if (aDate && bDate && aDate !== bDate) return aDate < bDate ? 1 : -1;
  if (aDate && !bDate) return -1;
  if (!aDate && bDate) return 1;

  const aPassed = a.passedAt?.trim() || "";
  const bPassed = b.passedAt?.trim() || "";
  if (aPassed && bPassed && aPassed !== bPassed) {
    return aPassed < bPassed ? 1 : -1;
  }

  return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
}

export function sortDddVisits<T extends Pick<DddVisitDto, "status" | "treatedOn" | "createdAt" | "passedAt">>(
  visits: T[],
): T[] {
  return [...visits].sort(compareDddVisits);
}
