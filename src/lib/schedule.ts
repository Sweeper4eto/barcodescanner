/** Product default store open window (minutes from midnight). */
export const SCHEDULE_OPEN_MIN = 7 * 60;
export const SCHEDULE_CLOSE_MIN = 22 * 60;
export const SCHEDULE_SPAN_MIN = SCHEDULE_CLOSE_MIN - SCHEDULE_OPEN_MIN;
export const SCHEDULE_STEP_MIN = 15;
/** Absolute day bounds for configuring hours (00:00–24:00). */
export const SCHEDULE_DAY_MIN = 0;
export const SCHEDULE_DAY_MAX = 24 * 60;

export type ScheduleHoursWindow = {
  openMin: number;
  closeMin: number;
};

export function defaultScheduleHours(): ScheduleHoursWindow {
  return { openMin: SCHEDULE_OPEN_MIN, closeMin: SCHEDULE_CLOSE_MIN };
}

export function scheduleSpanMin(window: ScheduleHoursWindow): number {
  return Math.max(0, window.closeMin - window.openMin);
}

/** True when open/close are valid same-day working hours (any minute OK). */
export function isValidScheduleHoursPair(
  openMin: number,
  closeMin: number,
): boolean {
  return (
    Number.isInteger(openMin) &&
    Number.isInteger(closeMin) &&
    openMin >= SCHEDULE_DAY_MIN &&
    closeMin <= SCHEDULE_DAY_MAX &&
    closeMin - openMin >= SCHEDULE_STEP_MIN
  );
}

export function normalizeScheduleHours(
  openMin: number | null | undefined,
  closeMin: number | null | undefined,
): ScheduleHoursWindow | null {
  if (openMin == null || closeMin == null) return null;
  if (!isValidScheduleHoursPair(openMin, closeMin)) return null;
  return { openMin, closeMin };
}

/**
 * Store custom hours win when both are set and valid; otherwise client default
 * (or product default).
 */
export function resolveScheduleHours(args: {
  clientOpenMin?: number | null;
  clientCloseMin?: number | null;
  storeOpenMin?: number | null;
  storeCloseMin?: number | null;
}): ScheduleHoursWindow {
  const custom = normalizeScheduleHours(
    args.storeOpenMin,
    args.storeCloseMin,
  );
  if (custom) return custom;
  const client = normalizeScheduleHours(
    args.clientOpenMin,
    args.clientCloseMin,
  );
  return client ?? defaultScheduleHours();
}

export const SCHEDULE_ACCESS_OPTIONS = ["disabled", "private", "public"] as const;
export type ScheduleAccess = (typeof SCHEDULE_ACCESS_OPTIONS)[number];

export function parseScheduleAccess(
  value: string | null | undefined,
): ScheduleAccess {
  if (value && (SCHEDULE_ACCESS_OPTIONS as readonly string[]).includes(value)) {
    return value as ScheduleAccess;
  }
  return "private";
}

export type ScheduleMode = "auto" | "manual";
export type ScheduleStatus = "DRAFT" | "FINALIZED";
export type ScheduleDayMark = "lock" | "today-dot" | null;

/** Compact weekday cell: lock overlay when finalized, not a third-row tick. */
export function scheduleDayMark(
  status: ScheduleStatus | undefined,
  isToday: boolean,
  selected: boolean,
): ScheduleDayMark {
  if (status === "FINALIZED") return "lock";
  if (isToday && !selected) return "today-dot";
  return null;
}

export type ShiftDraft = {
  userId: string;
  dayIndex: number;
  startMin: number;
  endMin: number;
};

/** Monday YYYY-MM-DD for the week containing `date` (local calendar). */
export function mondayOfWeek(date = new Date()): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 Sun … 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + offset);
  return formatYmd(d);
}

export function addDaysYmd(weekStart: string, days: number): string {
  const d = parseYmd(weekStart);
  d.setDate(d.getDate() + days);
  return formatYmd(d);
}

export function parseYmd(ymd: string): Date {
  const [y, m, day] = ymd.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, day ?? 1);
}

export function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isValidWeekStart(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = parseYmd(value);
  return formatYmd(d) === value && d.getDay() === 1;
}

/** Keep a time inside a window without snapping to 15-minute steps. */
export function boundScheduleMinutes(
  min: number,
  window: ScheduleHoursWindow = defaultScheduleHours(),
): number {
  const rounded = Math.round(min);
  return Math.min(window.closeMin, Math.max(window.openMin, rounded));
}

/**
 * Snap to the 15-minute grid, then clamp to the window.
 * Used by arrow steppers and drag handles, not typed clock entry.
 */
export function clampScheduleMinutes(
  min: number,
  window: ScheduleHoursWindow = defaultScheduleHours(),
): number {
  const stepped = Math.round(min / SCHEDULE_STEP_MIN) * SCHEDULE_STEP_MIN;
  return boundScheduleMinutes(stepped, window);
}

/** Keep config hours inside the day without snapping to 15-minute steps. */
export function boundScheduleHoursConfigMinutes(min: number): number {
  const rounded = Math.round(min);
  return Math.min(SCHEDULE_DAY_MAX, Math.max(SCHEDULE_DAY_MIN, rounded));
}

/**
 * Snap config hours to the 15-minute day grid.
 * Used by arrow steppers only.
 */
export function clampScheduleHoursConfigMinutes(min: number): number {
  const stepped = Math.round(min / SCHEDULE_STEP_MIN) * SCHEDULE_STEP_MIN;
  return boundScheduleHoursConfigMinutes(stepped);
}

/**
 * Move along the 15-minute grid. Off-grid values (from typing) go to the
 * next/previous boundary first.
 */
export function stepScheduleMinutes(
  min: number,
  deltaSteps: number,
  bound: (value: number) => number = boundScheduleHoursConfigMinutes,
): number {
  if (deltaSteps === 0) return bound(min);
  if (deltaSteps > 0) {
    const nextGrid =
      Math.floor(min / SCHEDULE_STEP_MIN) * SCHEDULE_STEP_MIN +
      SCHEDULE_STEP_MIN;
    return bound(nextGrid + (deltaSteps - 1) * SCHEDULE_STEP_MIN);
  }
  const prevGrid =
    Math.ceil(min / SCHEDULE_STEP_MIN) * SCHEDULE_STEP_MIN - SCHEDULE_STEP_MIN;
  return bound(prevGrid + (deltaSteps + 1) * SCHEDULE_STEP_MIN);
}

/** First shift defaults to the full store working window. */
export function defaultShiftTimes(
  window: ScheduleHoursWindow = defaultScheduleHours(),
): { startMin: number; endMin: number } {
  return { startMin: window.openMin, endMin: window.closeMin };
}

/**
 * Next new shift: after the latest existing end, through store close.
 * If there is no room left, falls back to the full working window.
 */
export function suggestedShiftTimes(
  window: ScheduleHoursWindow,
  existing: Array<{ startMin: number; endMin: number }> = [],
): { startMin: number; endMin: number } {
  if (existing.length === 0) return defaultShiftTimes(window);
  const lastEnd = Math.max(...existing.map((shift) => shift.endMin));
  const startMin = boundScheduleMinutes(lastEnd, window);
  if (window.closeMin - startMin < SCHEDULE_STEP_MIN) {
    return defaultShiftTimes(window);
  }
  return { startMin, endMin: window.closeMin };
}

/**
 * When switching the person in the add-shift sheet: load that person's
 * existing times if they already have a shift; otherwise keep what the
 * user already typed (do not snap back to store open/close).
 */
export function timesWhenSelectingShiftPerson(args: {
  nextUserId: string;
  existingByUser: Map<string, { startMin: number; endMin: number }>;
  current: { startMin: number; endMin: number };
}): { startMin: number; endMin: number } {
  const existing = args.existingByUser.get(args.nextUserId);
  if (existing) {
    return { startMin: existing.startMin, endMin: existing.endMin };
  }
  return args.current;
}

export function formatMinutesAsClock(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Local calendar YYYY-MM-DD for the first day of the month containing `date`. */
export function monthStartYmd(date = new Date()): string {
  return formatYmd(new Date(date.getFullYear(), date.getMonth(), 1));
}

/**
 * Sum shift lengths (minutes) whose calendar day is in
 * `[fromYmd, toYmdExclusive)` (local dates as YYYY-MM-DD).
 */
export function sumShiftMinutesInRange(
  shifts: {
    weekStart: string;
    dayIndex: number;
    startMin: number;
    endMin: number;
  }[],
  fromYmd: string,
  toYmdExclusive: string,
): number {
  let total = 0;
  for (const shift of shifts) {
    const ymd = addDaysYmd(shift.weekStart, shift.dayIndex);
    if (ymd < fromYmd || ymd >= toYmdExclusive) continue;
    total += Math.max(0, shift.endMin - shift.startMin);
  }
  return total;
}

/** Human duration from total minutes, always hours + zero-padded minutes. */
export function formatDurationMinutes(
  totalMin: number,
  hoursUnit: string,
  minutesUnit: string,
): string {
  const safe = Math.max(0, Math.round(totalMin));
  const hours = Math.floor(safe / 60);
  const minutes = String(safe % 60).padStart(2, "0");
  return `${hours}${hoursUnit} ${minutes}${minutesUnit}`;
}

/**
 * Parse a clock string to minutes from midnight.
 * Accepts `HH:MM`, hour-only (`23` → 23:00), and digit-only mobile
 * entry (`2300` / `0800` → 23:00 / 08:00, `930` → 09:30).
 * Phone keyboards often blur mid-entry on `080`, so leading-zero
 * 3-digit values are treated as `HH` + one minute digit (`080` → 08:00).
 */
export function parseClockToMinutes(value: string): number | null {
  let raw = value.trim().replace(/\s+/g, "");
  if (!raw) return null;
  raw = raw.replace(/[.,;]/g, ":");
  raw = raw.replace(/[^\d:]/g, "");
  if (!raw) return null;

  let h: number;
  let m: number;

  if (raw.includes(":")) {
    const parts = raw.split(":");
    if (parts.length !== 2) return null;
    const hourPart = parts[0] ?? "";
    const minPart = parts[1] ?? "";
    if (!hourPart || !/^\d{1,2}$/.test(hourPart)) return null;
    h = Number(hourPart);
    if (minPart === "") m = 0;
    else if (!/^\d{1,2}$/.test(minPart)) return null;
    else if (minPart.length === 1) m = Number(minPart) * 10;
    else m = Number(minPart);
  } else if (/^\d{1,4}$/.test(raw)) {
    if (raw.length <= 2) {
      h = Number(raw);
      m = 0;
    } else if (raw.length === 3) {
      // 800 → 8:00; 080 → 08:00 (mobile often blurs before the last 0)
      if (raw.startsWith("0")) {
        h = Number(raw.slice(0, 2));
        m = Number(raw.slice(2)) * 10;
      } else {
        h = Number(raw.slice(0, 1));
        m = Number(raw.slice(1));
      }
    } else {
      h = Number(raw.slice(0, 2));
      m = Number(raw.slice(2));
    }
  } else {
    return null;
  }

  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  // Allow 24:00 as end-of-day (SCHEDULE_DAY_MAX).
  if (h === 24 && m === 0) return SCHEDULE_DAY_MAX;
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function validateWindow(
  startMin: number,
  endMin: number,
  window: ScheduleHoursWindow = defaultScheduleHours(),
): boolean {
  return (
    Number.isInteger(startMin) &&
    Number.isInteger(endMin) &&
    startMin >= window.openMin &&
    endMin <= window.closeMin &&
    endMin - startMin >= SCHEDULE_STEP_MIN
  );
}

export function shiftsOverlap(
  a: { startMin: number; endMin: number },
  b: { startMin: number; endMin: number },
): boolean {
  return a.startMin < b.endMin && b.startMin < a.endMin;
}

/**
 * Distinct accents for schedule people (readable on dark UI and light export).
 * Assigned by sorted user id so the same person keeps one color across stores.
 */
/** Soft staff colors: a step brighter than muted, still below neon. */
export const SCHEDULE_STAFF_PALETTE = [
  "#d49a68", // orange
  "#7eba92", // green
  "#8aa6d4", // blue
  "#c8b468", // gold
  "#c88aa4", // pink
  "#6eb8b0", // teal
  "#aa94c8", // purple
  "#d48a8a", // red
  "#9eb87a", // olive
  "#7ab8c8", // cyan
  "#d494a0", // rose
  "#a094c8", // violet
  "#d4a680", // amber
  "#7abba4", // emerald
  "#949cd4", // indigo
  "#c894c0", // fuchsia
  "#7aacc4", // sky
  "#a4b87a", // lime
  "#d48a9c", // crimson
  "#a490d4", // deep violet
] as const;

/** Unique color per user among `userIds` (stable sort by id). */
export function scheduleStaffColorMap(
  userIds: Iterable<string>,
): Map<string, string> {
  const unique = [
    ...new Set(
      [...userIds].map((id) => id.trim()).filter((id) => id.length > 0),
    ),
  ].sort((a, b) => a.localeCompare(b));
  const map = new Map<string, string>();
  unique.forEach((id, index) => {
    map.set(id, SCHEDULE_STAFF_PALETTE[index % SCHEDULE_STAFF_PALETTE.length]!);
  });
  return map;
}

/** Prefer `colorByUser` when provided; otherwise hash into the palette. */
export function scheduleStaffColor(
  userId: string,
  colorByUser?: ReadonlyMap<string, string>,
): string {
  const fromMap = colorByUser?.get(userId);
  if (fromMap) return fromMap;
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return SCHEDULE_STAFF_PALETTE[hash % SCHEDULE_STAFF_PALETTE.length]!;
}

/** One store column track on the mobile schedule board. */
export const SCHEDULE_BOARD_COL_TRACK = "minmax(14.8rem, 62.4vw)";

export type ScheduleAlignedBoardCell =
  | { kind: "header"; storeIndex: number }
  | { kind: "day"; storeIndex: number; dayIndex: number };

/**
 * Row-major cells for a day-aligned multi-store board:
 * store headers first, then Monday across stores, Tuesday across stores, …
 * Used to reason about alignment; the UI renders one subgrid column per store.
 */
export function scheduleAlignedBoardCells(
  storeCount: number,
  dayCount = 7,
): ScheduleAlignedBoardCell[] {
  const n = Math.max(0, Math.floor(storeCount));
  const days = Math.max(0, Math.floor(dayCount));
  const cells: ScheduleAlignedBoardCell[] = [];
  for (let storeIndex = 0; storeIndex < n; storeIndex += 1) {
    cells.push({ kind: "header", storeIndex });
  }
  for (let dayIndex = 0; dayIndex < days; dayIndex += 1) {
    for (let storeIndex = 0; storeIndex < n; storeIndex += 1) {
      cells.push({ kind: "day", storeIndex, dayIndex });
    }
  }
  return cells;
}

/** Header row + one row per weekday (for CSS subgrid `row-span`). */
export function scheduleBoardRowSpan(dayCount = 7): number {
  return Math.max(0, Math.floor(dayCount)) + 1;
}

export function scheduleBoardGridTemplate(storeCount: number): string {
  const n = Math.max(1, Math.floor(storeCount));
  return `repeat(${n}, ${SCHEDULE_BOARD_COL_TRACK})`;
}

/**
 * Horizontal alignment of the board tracks inside the scroll area.
 * One store: center the column. Two or more: keep left-aligned scroll.
 */
export function scheduleBoardJustifyClass(storeCount: number): string {
  return Math.floor(storeCount) === 1 ? "justify-center" : "justify-start";
}

export function scheduleBoardRowsTemplate(dayCount = 7): string {
  const days = Math.max(0, Math.floor(dayCount));
  return `auto repeat(${days}, auto)`;
}

/** Merged coverage minutes, optionally clipped to the open window. */
export function scheduleCoveredMinutes(
  ranges: { startMin: number; endMin: number }[],
  window: ScheduleHoursWindow = defaultScheduleHours(),
): number {
  const clipped = ranges
    .map((r) => ({
      startMin: Math.max(r.startMin, window.openMin),
      endMin: Math.min(r.endMin, window.closeMin),
    }))
    .filter((r) => r.endMin > r.startMin)
    .sort((a, b) => a.startMin - b.startMin);
  const merged: { startMin: number; endMin: number }[] = [];
  for (const range of clipped) {
    const last = merged[merged.length - 1];
    if (!last || range.startMin > last.endMin) {
      merged.push({ ...range });
    } else {
      last.endMin = Math.max(last.endMin, range.endMin);
    }
  }
  return merged.reduce((sum, r) => sum + (r.endMin - r.startMin), 0);
}

export function scheduleCoverageRatio(
  ranges: { startMin: number; endMin: number }[],
  window: ScheduleHoursWindow = defaultScheduleHours(),
): number {
  const span = scheduleSpanMin(window);
  if (span <= 0) return 0;
  return Math.min(1, scheduleCoveredMinutes(ranges, window) / span);
}

/**
 * People shown in the day shift sheet.
 * - add: staff without a shift that day
 * - edit: staff who already have a shift (fallback to add list if empty)
 */
export function scheduleSheetPeopleForDay(args: {
  intent: "add" | "edit";
  staff: Array<{ id: string; label: string }>;
  dayUserIds: string[];
}): Array<{ id: string; label: string }> {
  const taken = new Set(args.dayUserIds);
  const free = args.staff.filter((person) => !taken.has(person.id));
  if (args.intent === "add") return free;
  const scheduled = args.staff.filter((person) => taken.has(person.id));
  return scheduled.length > 0 ? scheduled : free;
}

/**
 * True when `candidate` overlaps any other-store shift for the same person
 * on the same day index (same calendar week alignment).
 */
export function findCrossStoreOverlap(args: {
  userId: string;
  dayIndex: number;
  startMin: number;
  endMin: number;
  otherShifts: Array<{
    userId: string;
    dayIndex: number;
    startMin: number;
    endMin: number;
    storeId?: string;
    storeName?: string;
  }>;
}): { storeId?: string; storeName?: string } | null {
  for (const other of args.otherShifts) {
    if (other.userId !== args.userId) continue;
    if (other.dayIndex !== args.dayIndex) continue;
    if (
      shiftsOverlap(
        { startMin: args.startMin, endMin: args.endMin },
        { startMin: other.startMin, endMin: other.endMin },
      )
    ) {
      return { storeId: other.storeId, storeName: other.storeName };
    }
  }
  return null;
}

/** Shifts must stay inside the open window. Overlaps optional (manual only). */
export function validateDayShifts(
  shifts: ShiftDraft[],
  options?: {
    allowOverlap?: boolean;
    window?: ScheduleHoursWindow;
  },
): {
  ok: boolean;
  reason?: "overlap" | "bounds" | "empty" | "duplicateUser";
} {
  if (shifts.length === 0) return { ok: true };
  const window = options?.window ?? defaultScheduleHours();
  const sorted = [...shifts].sort((a, b) => a.startMin - b.startMin);
  const seenUsers = new Set<string>();
  for (const shift of sorted) {
    if (!validateWindow(shift.startMin, shift.endMin, window)) {
      return { ok: false, reason: "bounds" };
    }
    if (seenUsers.has(shift.userId)) {
      return { ok: false, reason: "duplicateUser" };
    }
    seenUsers.add(shift.userId);
  }
  if (!options?.allowOverlap) {
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i]!.startMin < sorted[i - 1]!.endMin) {
        return { ok: false, reason: "overlap" };
      }
    }
  }
  return { ok: true };
}

