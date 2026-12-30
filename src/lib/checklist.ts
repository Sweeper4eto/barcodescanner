/**
 * Retail per-location checklists: due rules, favourites UX, 12-month retention.
 */

import { sameStringList } from "@/lib/record-form-save";
import { isLocalUploadPath } from "@/lib/upload-path";

/** Kill-switch: hide hub/menu + block page/API until the feature is ready. */
/** Ship-on: retail checklists are active in app + home hub. */
export const CHECKLISTS_FEATURE_ENABLED = true;

export const CHECKLIST_TIME_ZONE = "Europe/Sofia";
export const CHECKLIST_RETENTION_MONTHS = 12;
/** Max comment photos per checklist task (stored in commentImagePath). */
export const CHECKLIST_MAX_COMMENT_IMAGES = 5;

export const CHECKLIST_RECURRENCES = [
  "daily",
  "weekly",
  "monthly",
  "once",
  "anytime",
] as const;

export type ChecklistRecurrence = (typeof CHECKLIST_RECURRENCES)[number];

export const CHECKLIST_KINDS = [
  "general",
  "personal_hygiene",
  "store_hygiene",
  "training",
] as const;

export type ChecklistKind = (typeof CHECKLIST_KINDS)[number];

export const CHECKLIST_KIND_DEFAULT: ChecklistKind = "general";
export const CHECKLIST_TRAINER_MAX = 200;

/** Trainer is kept only for training tasks. Empty text becomes null. */
export function normalizeChecklistTrainer(
  kind: ChecklistKind,
  trainer: string | null | undefined,
): string | null {
  if (kind !== "training") return null;
  const value = trainer?.trim() ?? "";
  if (!value) return null;
  return value.slice(0, CHECKLIST_TRAINER_MAX);
}

export type ChecklistTaskLike = {
  recurrence: string;
  dueDate?: string | null;
  weekday?: number | null;
  monthDay?: number | null;
  active?: boolean;
};

/** Calendar YYYY-MM-DD in checklist timezone (default Europe/Sofia). */
export function checklistCalendarYmd(
  date: Date = new Date(),
  timeZone: string = CHECKLIST_TIME_ZONE,
): string {
  return date.toLocaleDateString("en-CA", { timeZone });
}

/** Monday = 0 … Sunday = 6 for the given calendar day in timezone. */
export function checklistWeekdayIndex(
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): number {
  const [y, m, d] = ymd.split("-").map(Number);
  // Noon UTC avoids DST edge cases for weekday of Sofia calendar day.
  const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const weekdayName = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
  }).format(probe);
  const map: Record<string, number> = {
    Mon: 0,
    Tue: 1,
    Wed: 2,
    Thu: 3,
    Fri: 4,
    Sat: 5,
    Sun: 6,
  };
  return map[weekdayName] ?? 0;
}

export function checklistMonthDay(ymd: string): number {
  const day = Number(ymd.slice(8, 10));
  return Number.isFinite(day) ? day : 1;
}

/** Monday YYYY-MM-DD of the ISO-ish week containing `ymd` (Mon–Sun). */
export function checklistWeekStartYmd(
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): string {
  const weekday = checklistWeekdayIndex(ymd, timeZone); // Mon=0
  return addCalendarDaysYmd(ymd, -weekday);
}

export function checklistWeekEndYmd(
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): string {
  return addCalendarDaysYmd(checklistWeekStartYmd(ymd, timeZone), 6);
}

export function checklistMonthStartYmd(ymd: string): string {
  return `${ymd.slice(0, 7)}-01`;
}

export function checklistMonthEndYmd(ymd: string): string {
  const [y, m] = ymd.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

export function addCalendarDaysYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Completion window for a recurrence on calendar day `ymd`.
 * Weekly = that Mon–Sun; monthly = that calendar month;
 * anytime = the whole lifetime; else = the day itself.
 */
export function checklistPeriodBounds(
  recurrence: string,
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): { start: string; end: string } {
  if (recurrence === "weekly") {
    return {
      start: checklistWeekStartYmd(ymd, timeZone),
      end: checklistWeekEndYmd(ymd, timeZone),
    };
  }
  if (recurrence === "monthly") {
    return {
      start: checklistMonthStartYmd(ymd),
      end: checklistMonthEndYmd(ymd),
    };
  }
  if (recurrence === "anytime") {
    return { start: "1970-01-01", end: "9999-12-31" };
  }
  return { start: ymd, end: ymd };
}

/** Completions needed to know if today's tasks are done. */
export function checklistCompletionLoadWhere(
  windowStart: string,
  todayYmd: string,
): {
  OR: Array<
    | { dueDate: { gte: string; lte: string } }
    | { dueDate: { lte: string }; task: { recurrence: string } }
  >;
} {
  return {
    OR: [
      { dueDate: { gte: windowStart, lte: todayYmd } },
      { dueDate: { lte: todayYmd }, task: { recurrence: "anytime" } },
    ],
  };
}

/** Earliest day we need when loading period completions for "today". */
export function checklistCompletionWindowStartYmd(
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): string {
  const weekStart = checklistWeekStartYmd(ymd, timeZone);
  const monthStart = checklistMonthStartYmd(ymd);
  return weekStart < monthStart ? weekStart : monthStart;
}

export function completionInChecklistPeriod(
  dueDate: string,
  recurrence: string,
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): boolean {
  const { start, end } = checklistPeriodBounds(recurrence, ymd, timeZone);
  return dueDate >= start && dueDate <= end;
}

export function isChecklistRecurrence(
  value: unknown,
): value is ChecklistRecurrence {
  return (
    typeof value === "string" &&
    (CHECKLIST_RECURRENCES as readonly string[]).includes(value)
  );
}

export function isChecklistKind(value: unknown): value is ChecklistKind {
  return (
    typeof value === "string" &&
    (CHECKLIST_KINDS as readonly string[]).includes(value)
  );
}

export function parseChecklistKind(value: unknown): ChecklistKind {
  return isChecklistKind(value) ? value : CHECKLIST_KIND_DEFAULT;
}

export function addCalendarMonthsYmd(ymd: string, deltaMonths: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const index = y * 12 + (m - 1) + deltaMonths;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(d, lastDay);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function checklistRetentionCutoffYmd(
  now: Date = new Date(),
  timeZone: string = CHECKLIST_TIME_ZONE,
): string {
  return addCalendarMonthsYmd(
    checklistCalendarYmd(now, timeZone),
    -CHECKLIST_RETENTION_MONTHS,
  );
}

/**
 * Whether the task is due on this calendar day.
 * Weekly: any day Mon–Sun (complete once that week).
 * Monthly: any day of the month (complete once that month).
 */
export function isChecklistTaskDueOn(
  task: ChecklistTaskLike,
  ymd: string,
  _timeZone: string = CHECKLIST_TIME_ZONE,
): boolean {
  if (task.active === false) return false;
  const recurrence = task.recurrence;
  if (recurrence === "daily") return true;
  if (recurrence === "weekly") return true;
  if (recurrence === "monthly") return true;
  if (recurrence === "anytime") return true;
  if (recurrence === "once") {
    return Boolean(task.dueDate && task.dueDate === ymd);
  }
  return false;
}

export function compareYmd(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/**
 * Delete completions older than retention, plus once/inactive tasks past cutoff.
 * Active daily/weekly/monthly definitions are kept.
 */
export async function purgeChecklistRetention(
  db: {
    checklistCompletion: {
      deleteMany: (args: {
        where: {
          dueDate: { lt: string };
          task?: { recurrence: { not: string } };
        };
      }) => Promise<{ count: number }>;
    };
    checklistTask: {
      deleteMany: (args: {
        where: {
          OR: Array<{
            active?: boolean;
            updatedAt?: { lt: Date };
            recurrence?: string;
            dueDate?: { not: null; lt: string } | null;
            createdAt?: { lt: Date };
          }>;
        };
      }) => Promise<{ count: number }>;
    };
  },
  now: Date = new Date(),
  timeZone: string = CHECKLIST_TIME_ZONE,
): Promise<{ completions: number; tasks: number }> {
  const cutoff = checklistRetentionCutoffYmd(now, timeZone);

  const completions = await db.checklistCompletion.deleteMany({
    where: {
      dueDate: { lt: cutoff },
      // Anytime tasks stay done. Dropping the completion would reopen them.
      task: { recurrence: { not: "anytime" } },
    },
  });

  const tasks = await db.checklistTask.deleteMany({
    where: {
      OR: [
        { active: false, updatedAt: { lt: new Date(`${cutoff}T00:00:00.000Z`) } },
        {
          recurrence: "once",
          dueDate: { not: null, lt: cutoff },
        },
        {
          recurrence: "once",
          dueDate: null,
          createdAt: { lt: new Date(`${cutoff}T00:00:00.000Z`) },
        },
      ],
    },
  });

  return { completions: completions.count, tasks: tasks.count };
}

export type ChecklistFields = {
  recurrence: ChecklistRecurrence;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
};

export type ChecklistFavouriteDto = {
  id: string;
  storeId: string;
  title: string;
  note: string | null;
  kind: ChecklistKind;
  trainer: string | null;
  recurrence: ChecklistRecurrence;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ChecklistAssigneeDto = {
  id: string;
  username: string;
  displayName: string | null;
};

/**
 * Parse stored comment photo field: legacy single `/uploads/…` path or JSON array.
 */
export function parseCommentImagePaths(
  stored: string | null | undefined,
): string[] {
  if (!stored) return [];
  const trimmed = stored.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter((p): p is string => typeof p === "string" && isLocalUploadPath(p))
        .slice(0, CHECKLIST_MAX_COMMENT_IMAGES);
    } catch {
      return [];
    }
  }
  return isLocalUploadPath(trimmed) ? [trimmed] : [];
}

/** Persist paths: one photo stays a plain path; 2+ become a JSON array string. */
export function serializeCommentImagePaths(paths: string[]): string | null {
  const clean = paths
    .filter((p) => isLocalUploadPath(p))
    .slice(0, CHECKLIST_MAX_COMMENT_IMAGES);
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0]!;
  return JSON.stringify(clean);
}

/** True when API body value is empty, a single upload path, or a JSON path array. */
export function isValidCommentImagePathValue(
  value: string | null | undefined,
): boolean {
  if (value == null || value === "") return true;
  if (isLocalUploadPath(value)) return true;
  if (!value.trim().startsWith("[")) return false;
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return false;
    if (parsed.length > CHECKLIST_MAX_COMMENT_IMAGES) return false;
    return parsed.every(
      (p) => typeof p === "string" && isLocalUploadPath(p),
    );
  } catch {
    return false;
  }
}

/** Normalize inbound commentImagePath (single or JSON) for DB write. */
export function normalizeCommentImagePathForStorage(
  value: string | null | undefined,
): string | null {
  if (value == null || value === "") return null;
  return serializeCommentImagePaths(parseCommentImagePaths(value));
}

export type ChecklistTaskDto = {
  id: string;
  storeId: string;
  title: string;
  kind: ChecklistKind;
  trainer: string | null;
  note: string | null;
  comment: string | null;
  /** First photo path (legacy / convenience). Prefer commentImagePaths. */
  commentImagePath: string | null;
  /** All comment photos (parsed from storage). */
  commentImagePaths: string[];
  recurrence: ChecklistRecurrence;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
  active: boolean;
  /**
   * Null = Everyone. Set = personalized task for that user.
   */
  assigneeUserId: string | null;
  assignee: ChecklistAssigneeDto | null;
  /** True when a favourite catalog entry exists for this store + title. */
  inFavourites: boolean;
  createdAt: string;
  updatedAt: string;
  dueToday: boolean;
  completedToday: boolean;
  completedTodayAt: string | null;
  /** Calendar day the current-period completion was marked, if any. */
  completedOn: string | null;
  completedTodayBy: {
    id: string;
    username: string;
    displayName: string | null;
  } | null;
};

/** Staff only see Everyone + own; owners see all (manage personal tasks). */
export function checklistVisibilityWhere(
  userId: string,
  isOwner: boolean,
): { OR: Array<{ assigneeUserId: null } | { assigneeUserId: string }> } | Record<string, never> {
  if (isOwner) return {};
  return {
    OR: [{ assigneeUserId: null }, { assigneeUserId: userId }],
  };
}

export function canViewChecklistTask(
  task: { assigneeUserId?: string | null },
  userId: string,
  isOwner: boolean,
): boolean {
  if (isOwner) return true;
  return task.assigneeUserId == null || task.assigneeUserId === userId;
}

export function normalizeChecklistFields(data: {
  recurrence: ChecklistRecurrence;
  dueDate?: string | null;
  weekday?: number | null;
  monthDay?: number | null;
}): ChecklistFields | { error: "dueDate" | "weekday" | "monthDay" } {
  const recurrence = data.recurrence;
  if (recurrence === "once") {
    if (!data.dueDate) return { error: "dueDate" };
    return {
      recurrence,
      dueDate: data.dueDate,
      weekday: null,
      monthDay: null,
    };
  }
  // Weekly / monthly / anytime: no fixed date. Anytime stays open until done once.
  return {
    recurrence,
    dueDate: null,
    weekday: null,
    monthDay: null,
  };
}

export function toChecklistFavouriteDto(input: {
  id: string;
  storeId: string;
  title: string;
  note: string | null;
  kind: string;
  trainer?: string | null;
  recurrence: string;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
  createdAt: Date;
  updatedAt: Date;
}): ChecklistFavouriteDto {
  return {
    id: input.id,
    storeId: input.storeId,
    title: input.title,
    note: input.note,
    kind: parseChecklistKind(input.kind),
    trainer: normalizeChecklistTrainer(
      parseChecklistKind(input.kind),
      input.trainer,
    ),
    recurrence: isChecklistRecurrence(input.recurrence)
      ? input.recurrence
      : "once",
    dueDate: input.dueDate,
    weekday: input.weekday,
    monthDay: input.monthDay,
    createdAt: input.createdAt.toISOString(),
    updatedAt: input.updatedAt.toISOString(),
  };
}

/** Fields copied from a saved template into a new or edited task draft. */
export function checklistFieldsFromTemplate(
  template: Pick<
    ChecklistFavouriteDto,
    | "title"
    | "note"
    | "kind"
    | "trainer"
    | "recurrence"
    | "dueDate"
    | "weekday"
    | "monthDay"
  >,
) {
  return {
    title: template.title,
    note: template.note ?? "",
    kind: template.kind,
    trainer: template.trainer ?? "",
    recurrence: template.recurrence,
    dueDate: template.dueDate ?? "",
    weekday: template.weekday ?? 0,
    monthDay: template.monthDay ?? 1,
  };
}

export type ChecklistCompletionLike = {
  dueDate: string;
  completedAt: Date;
  completedByUser?: {
    id: string;
    username: string;
    displayName: string | null;
  } | null;
};

/** Newest completion that falls in the task's current period for `ymd`. */
export function pickChecklistPeriodCompletion<T extends ChecklistCompletionLike>(
  completions: T[],
  recurrence: string,
  ymd: string,
  timeZone: string = CHECKLIST_TIME_ZONE,
): T | null {
  const inPeriod = completions.filter((row) =>
    completionInChecklistPeriod(row.dueDate, recurrence, ymd, timeZone),
  );
  if (inPeriod.length === 0) return null;
  inPeriod.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
  return inPeriod[0] ?? null;
}

export function toChecklistTaskDto(input: {
  id: string;
  storeId: string;
  title: string;
  kind?: string | null;
  trainer?: string | null;
  note: string | null;
  comment?: string | null;
  commentImagePath?: string | null;
  recurrence: string;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
  active: boolean;
  assigneeUserId?: string | null;
  assigneeUser?: {
    id: string;
    username: string;
    displayName: string | null;
  } | null;
  inFavourites?: boolean;
  createdAt: Date;
  updatedAt: Date;
  todayYmd: string;
  todayCompletion?: {
    dueDate?: string;
    completedAt: Date;
    completedByUser: {
      id: string;
      username: string;
      displayName: string | null;
    } | null;
  } | null;
  timeZone?: string;
}): ChecklistTaskDto {
  const recurrence = isChecklistRecurrence(input.recurrence)
    ? input.recurrence
    : "once";
  const dueToday = isChecklistTaskDueOn(
    {
      recurrence,
      dueDate: input.dueDate,
      weekday: input.weekday,
      monthDay: input.monthDay,
      active: input.active,
    },
    input.todayYmd,
    input.timeZone,
  );
  // For weekly/monthly, "completedToday" means completed in the current period.
  const completedToday = Boolean(input.todayCompletion);
  const assigneeUserId = input.assigneeUserId ?? null;
  const assignee =
    assigneeUserId && input.assigneeUser
      ? {
          id: input.assigneeUser.id,
          username: input.assigneeUser.username,
          displayName: input.assigneeUser.displayName,
        }
      : null;
  const commentImagePaths = parseCommentImagePaths(input.commentImagePath);
  return {
    id: input.id,
    storeId: input.storeId,
    title: input.title,
    kind: parseChecklistKind(input.kind),
    trainer: normalizeChecklistTrainer(
      parseChecklistKind(input.kind),
      input.trainer,
    ),
    note: input.note,
    comment: input.comment ?? null,
    commentImagePath: commentImagePaths[0] ?? null,
    commentImagePaths,
    recurrence,
    dueDate: input.dueDate,
    weekday: input.weekday,
    monthDay: input.monthDay,
    active: input.active,
    assigneeUserId,
    assignee,
    inFavourites: Boolean(input.inFavourites),
    createdAt: input.createdAt.toISOString(),
    updatedAt: input.updatedAt.toISOString(),
    dueToday,
    completedToday,
    completedTodayAt: input.todayCompletion?.completedAt.toISOString() ?? null,
    completedOn: input.todayCompletion?.dueDate ?? null,
    completedTodayBy: input.todayCompletion?.completedByUser
      ? {
          id: input.todayCompletion.completedByUser.id,
          username: input.todayCompletion.completedByUser.username,
          displayName: input.todayCompletion.completedByUser.displayName,
        }
      : null,
  };
}

export type ChecklistSaveDraft = {
  title: string;
  note: string;
  comment: string;
  commentImagePaths: string[];
  commentImageDataUrls: string[];
  kind: ChecklistKind;
  trainer: string;
  recurrence: ChecklistRecurrence;
  dueDate: string;
  saveAsFavourite: boolean;
  assigneeUserId: string;
};

export function checklistDraftCanSave(draft: {
  title: string;
  recurrence: ChecklistRecurrence;
  dueDate: string;
}): boolean {
  if (!draft.title.trim()) return false;
  if (draft.recurrence === "once" && !draft.dueDate.trim()) return false;
  return true;
}

export function checklistDraftDirty(
  original: ChecklistSaveDraft,
  current: ChecklistSaveDraft,
): boolean {
  return (
    original.title !== current.title ||
    original.note !== current.note ||
    original.kind !== current.kind ||
    original.trainer !== current.trainer ||
    original.recurrence !== current.recurrence ||
    original.dueDate !== current.dueDate ||
    original.saveAsFavourite !== current.saveAsFavourite ||
    original.assigneeUserId !== current.assigneeUserId ||
    checklistCommentDraftDirty(original, current)
  );
}

export function checklistCommentDraftDirty(
  original: {
    comment: string;
    commentImagePaths: string[];
    commentImageDataUrls: string[];
  },
  current: {
    comment: string;
    commentImagePaths: string[];
    commentImageDataUrls: string[];
  },
): boolean {
  return (
    original.comment !== current.comment ||
    current.commentImageDataUrls.length > 0 ||
    !sameStringList(original.commentImagePaths, current.commentImagePaths)
  );
}
