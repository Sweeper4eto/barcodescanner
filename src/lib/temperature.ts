/**
 * Retail per-location temperature journals (°C дневник).
 * Always-daily points, no recurrence periods or assignees.
 */

import {
  CHECKLIST_MAX_COMMENT_IMAGES,
  CHECKLIST_RETENTION_MONTHS,
  CHECKLIST_TIME_ZONE,
  addCalendarDaysYmd,
  checklistCalendarYmd,
  checklistRetentionCutoffYmd,
  parseCommentImagePaths,
} from "@/lib/checklist";
import { sameStringList } from "@/lib/record-form-save";

export {
  CHECKLIST_MAX_COMMENT_IMAGES as TEMPERATURE_MAX_COMMENT_IMAGES,
  isValidCommentImagePathValue,
  normalizeCommentImagePathForStorage,
  parseCommentImagePaths,
  serializeCommentImagePaths,
} from "@/lib/checklist";

/** Kill-switch: hide hub/menu + block page/API. Store module toggle also gates. */
export const TEMPERATURE_FEATURE_ENABLED = true;

export const TEMPERATURE_TIME_ZONE = CHECKLIST_TIME_ZONE;
export const TEMPERATURE_RETENTION_MONTHS = CHECKLIST_RETENTION_MONTHS;

/**
 * Home hub: staff see a disabled °C tile until the store has at least one
 * fridge/freezer point. Owners and store managers can always open it to add.
 */
export function isTemperatureHubLocked(input: {
  canManage: boolean;
  hasPoints: boolean;
}): boolean {
  if (input.canManage) return false;
  return !input.hasPoints;
}

/** Preset equipment kinds for the °C log “Point” dropdown. */
export const TEMPERATURE_POINT_KIND_IDS = [
  "chilled_display",
  "fridge",
  "freezer",
  "hot_display",
  "other",
] as const;

export type TemperaturePointKindId =
  (typeof TEMPERATURE_POINT_KIND_IDS)[number];

/**
 * Legacy titles used to encode kind as `kindId#n` (e.g. fridge#2) or an
 * EN/BG label. Prefer the `kind` column; these helpers stay for migration /
 * fallback when kind is missing.
 */
const TEMPERATURE_POINT_KIND_ALIASES: Record<
  TemperaturePointKindId,
  readonly string[]
> = {
  chilled_display: [
    "chilled_display",
    "Refrigerated display",
    "Хладилна витрина",
    "Display",
  ],
  hot_display: [
    "hot_display",
    "Hot display",
    "Топла витрина",
  ],
  fridge: ["fridge", "Fridge", "Хладилник"],
  freezer: ["freezer", "Freezer", "Фризер"],
  other: ["other", "Other", "Друго"],
};

export type TemperaturePointRef = {
  kind: TemperaturePointKindId;
  /** 1-based index among points of this kind at the store (legacy titles). */
  index: number;
};

export function isTemperaturePointKindId(
  value: string,
): value is TemperaturePointKindId {
  return (TEMPERATURE_POINT_KIND_IDS as readonly string[]).includes(value);
}

function resolveKindFromAlias(
  value: string,
): TemperaturePointKindId | null {
  if (isTemperaturePointKindId(value)) return value;
  const lower = value.toLowerCase();
  for (const id of TEMPERATURE_POINT_KIND_IDS) {
    for (const alias of TEMPERATURE_POINT_KIND_ALIASES[id]) {
      if (alias === value || alias.toLowerCase() === lower) return id;
    }
  }
  return null;
}

/** Parse legacy encoded title → kind + index (defaults to 1). */
export function parseTemperaturePointTitle(
  title: string | null | undefined,
): TemperaturePointRef | null {
  const trimmed = title?.trim();
  if (!trimmed) return null;

  const hashed =
    /^(chilled_display|hot_display|fridge|freezer|other)#(\d+)$/.exec(
      trimmed,
    );
  if (hashed) {
    const index = Number(hashed[2]);
    if (!Number.isFinite(index) || index < 1) return null;
    return { kind: hashed[1] as TemperaturePointKindId, index };
  }

  const bare = resolveKindFromAlias(trimmed);
  if (bare) return { kind: bare, index: 1 };

  for (const id of TEMPERATURE_POINT_KIND_IDS) {
    for (const alias of TEMPERATURE_POINT_KIND_ALIASES[id]) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const numbered = new RegExp(`^${escaped}\\s*#?(\\d+)$`, "i").exec(
        trimmed,
      );
      if (numbered) {
        const index = Number(numbered[1]);
        if (Number.isFinite(index) && index >= 1) {
          return { kind: id, index };
        }
      }
    }
  }
  return null;
}

/** @deprecated Prefer storing kind separately; kept for older tests/callers. */
export function formatTemperaturePointTitle(
  kind: TemperaturePointKindId,
  index: number,
): string {
  const n = Math.max(1, Math.floor(index));
  return `${kind}#${n}`;
}

/** Next free 1-based index for this kind among legacy encoded titles. */
export function nextTemperaturePointIndex(
  existingTitles: readonly string[],
  kind: TemperaturePointKindId,
): number {
  let max = 0;
  for (const title of existingTitles) {
    const ref = parseTemperaturePointTitle(title);
    if (ref?.kind === kind) max = Math.max(max, ref.index);
  }
  return max + 1;
}

/** Map stored title (id, id#n, or old locale label) → kind, or null if custom. */
export function resolveTemperaturePointKind(
  title: string | null | undefined,
): TemperaturePointKindId | null {
  return parseTemperaturePointTitle(title)?.kind ?? null;
}

/** Prefer explicit kind column; fall back to legacy title encoding. */
export function coerceTemperaturePointKind(
  kind: string | null | undefined,
  title?: string | null,
): TemperaturePointKindId {
  if (kind && isTemperaturePointKindId(kind)) return kind;
  return resolveTemperaturePointKind(title) ?? "fridge";
}

/** Absolute bounds for stored readings and configured min/max ranges. */
export const CELSIUS_ABS_MIN = -80;
export const CELSIUS_ABS_MAX = 120;

/** Typical BABH/HACCP bands applied when picking a kind. */
export function temperaturePointKindDefaults(
  kind: TemperaturePointKindId,
): { minCelsius: number | null; maxCelsius: number | null } {
  if (kind === "freezer") {
    return { minCelsius: -25, maxCelsius: -18 };
  }
  if (kind === "hot_display") {
    return { minCelsius: 60, maxCelsius: 75 };
  }
  if (kind === "other") {
    return { minCelsius: null, maxCelsius: null };
  }
  return { minCelsius: 0, maxCelsius: 4 };
}

/**
 * UI stepper limits for typed/stepped °C (readings and range fields).
 * Hot display needs values above the old global 40°C cap (defaults 60–75).
 */
export function celsiusStepperBoundsForKind(
  kind: TemperaturePointKindId | "" | null | undefined,
): { min: number; max: number } {
  if (kind === "hot_display") return { min: 0, max: 120 };
  if (kind === "freezer") return { min: -40, max: 10 };
  if (kind === "other") return { min: -40, max: 120 };
  return { min: -40, max: 40 };
}

/** Step a typed °C string by ±step (empty starts at 0). */
export function stepCelsiusValue(
  current: string,
  direction: 1 | -1,
  step = 0.5,
  min = -40,
  max = 40,
): string {
  const parsed = Number(String(current).trim().replace(",", "."));
  const base = Number.isFinite(parsed) ? parsed : 0;
  const next = Math.round((base + direction * step) * 10) / 10;
  const clamped = Math.min(max, Math.max(min, next));
  return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1);
}

export type TemperatureRangeStatus = "ok" | "high" | "low" | "unchecked";

export type TemperaturePersonDto = {
  id: string;
  username: string;
  displayName: string | null;
};

export type TemperaturePointDto = {
  id: string;
  storeId: string;
  /** Display name (Наименование). */
  title: string;
  /** Equipment kind for icon + default range. */
  kind: TemperaturePointKindId;
  note: string | null;
  minCelsius: number | null;
  maxCelsius: number | null;
  comment: string | null;
  /** First photo path (legacy / convenience). Prefer commentImagePaths. */
  commentImagePath: string | null;
  /** All measure photos (parsed from storage). */
  commentImagePaths: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
  /** True when a reading exists for the requested log date. */
  completed: boolean;
  completedAt: string | null;
  completedBy: TemperaturePersonDto | null;
  celsius: number | null;
  rangeStatus: TemperatureRangeStatus;
};

export function temperatureCalendarYmd(
  date: Date = new Date(),
  timeZone: string = TEMPERATURE_TIME_ZONE,
): string {
  return checklistCalendarYmd(date, timeZone);
}

/** Readings older than this YMD are purged (same 12-month window as checklists). */
export function temperatureRetentionCutoffYmd(
  now: Date = new Date(),
  timeZone: string = TEMPERATURE_TIME_ZONE,
): string {
  return checklistRetentionCutoffYmd(now, timeZone);
}

export function isValidTemperatureYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function temperatureRangeStatus(input: {
  celsius: number | null | undefined;
  minCelsius: number | null | undefined;
  maxCelsius: number | null | undefined;
  completed: boolean;
}): TemperatureRangeStatus {
  if (!input.completed) return "unchecked";
  if (input.celsius == null || !Number.isFinite(input.celsius)) return "ok";
  if (
    input.minCelsius != null &&
    Number.isFinite(input.minCelsius) &&
    input.celsius < input.minCelsius
  ) {
    return "low";
  }
  if (
    input.maxCelsius != null &&
    Number.isFinite(input.maxCelsius) &&
    input.celsius > input.maxCelsius
  ) {
    return "high";
  }
  return "ok";
}

export function normalizeTemperatureRange(input: {
  minCelsius?: number | null;
  maxCelsius?: number | null;
}):
  | { minCelsius: number | null; maxCelsius: number | null }
  | { error: "range" } {
  const min =
    input.minCelsius == null || Number.isNaN(input.minCelsius)
      ? null
      : input.minCelsius;
  const max =
    input.maxCelsius == null || Number.isNaN(input.maxCelsius)
      ? null
      : input.maxCelsius;
  if (
    min != null &&
    (min < CELSIUS_ABS_MIN || min > CELSIUS_ABS_MAX)
  ) {
    return { error: "range" };
  }
  if (
    max != null &&
    (max < CELSIUS_ABS_MIN || max > CELSIUS_ABS_MAX)
  ) {
    return { error: "range" };
  }
  if (min != null && max != null && min > max) return { error: "range" };
  return { minCelsius: min, maxCelsius: max };
}

export function normalizeReadingCelsius(
  value: number | null | undefined,
): number | null | { error: "celsius" } {
  if (value == null || Number.isNaN(value)) return null;
  if (
    !Number.isFinite(value) ||
    value < CELSIUS_ABS_MIN ||
    value > CELSIUS_ABS_MAX
  ) {
    return { error: "celsius" };
  }
  return Math.round(value * 10) / 10;
}

export function toTemperaturePointDto(input: {
  id: string;
  storeId: string;
  title: string;
  kind?: string | null;
  note: string | null;
  minCelsius: number | null;
  maxCelsius: number | null;
  comment: string | null;
  commentImagePath: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  dayReading?: {
    celsius: number | null;
    completedAt: Date;
    completedByUser?: TemperaturePersonDto | null;
  } | null;
}): TemperaturePointDto {
  const completed = Boolean(input.dayReading);
  const celsius = input.dayReading?.celsius ?? null;
  const commentImagePaths = parseCommentImagePaths(input.commentImagePath);
  return {
    id: input.id,
    storeId: input.storeId,
    title: input.title,
    kind: coerceTemperaturePointKind(input.kind, input.title),
    note: input.note,
    minCelsius: input.minCelsius,
    maxCelsius: input.maxCelsius,
    comment: input.comment,
    commentImagePath: commentImagePaths[0] ?? null,
    commentImagePaths,
    active: input.active,
    createdAt: input.createdAt.toISOString(),
    updatedAt: input.updatedAt.toISOString(),
    completed,
    completedAt: input.dayReading?.completedAt.toISOString() ?? null,
    completedBy: input.dayReading?.completedByUser ?? null,
    celsius,
    rangeStatus: temperatureRangeStatus({
      celsius,
      minCelsius: input.minCelsius,
      maxCelsius: input.maxCelsius,
      completed,
    }),
  };
}

type DbLike = {
  temperatureReading: {
    deleteMany: (args: {
      where: { logDate: { lt: string } };
    }) => Promise<unknown>;
  };
};

/** Drop readings older than retention (same 12-month window as checklists). */
export async function purgeTemperatureRetention(db: DbLike): Promise<void> {
  const cutoff = temperatureRetentionCutoffYmd();
  await db.temperatureReading.deleteMany({
    where: { logDate: { lt: cutoff } },
  });
}

export type TemperatureSetupDraft = {
  title: string;
  kind: string;
  note: string;
  minCelsius: string;
  maxCelsius: string;
};

export type TemperatureMeasureDraft = {
  comment: string;
  celsius: string;
  commentImagePaths: string[];
  commentImageDataUrls: string[];
};

export function temperatureSetupDraftCanSave(draft: {
  title: string;
  kind: string;
}): boolean {
  return Boolean(draft.kind) && Boolean(draft.title.trim());
}

export function temperatureSetupDraftDirty(
  original: TemperatureSetupDraft,
  current: TemperatureSetupDraft,
): boolean {
  return (
    original.title !== current.title ||
    original.kind !== current.kind ||
    original.note !== current.note ||
    original.minCelsius !== current.minCelsius ||
    original.maxCelsius !== current.maxCelsius
  );
}

export function temperatureMeasureDraftDirty(
  original: TemperatureMeasureDraft,
  current: TemperatureMeasureDraft,
): boolean {
  return (
    original.comment !== current.comment ||
    original.celsius !== current.celsius ||
    current.commentImageDataUrls.length > 0 ||
    !sameStringList(original.commentImagePaths, current.commentImagePaths)
  );
}

export function temperatureOwnerDraftDirty(
  original: TemperatureSetupDraft & TemperatureMeasureDraft,
  current: TemperatureSetupDraft & TemperatureMeasureDraft,
): boolean {
  return (
    temperatureSetupDraftDirty(original, current) ||
    temperatureMeasureDraftDirty(original, current)
  );
}

export { addCalendarDaysYmd };
