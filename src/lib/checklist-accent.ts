import {
  parseChecklistKind,
  type ChecklistKind,
  type ChecklistRecurrence,
} from "@/lib/checklist";

/** Period colors used by General tasks. */
export function recurrenceAccentClass(
  recurrence: ChecklistRecurrence | string,
): string {
  if (recurrence === "daily") return "text-primary";
  if (recurrence === "weekly") return "text-warning-fg";
  if (recurrence === "monthly") return "text-sky-400";
  if (recurrence === "anytime") return "text-amber-300";
  return "text-violet-400";
}

/**
 * Tile color: General keeps the period color.
 * Other types use a fixed type color.
 */
export function checklistTaskAccentClass(
  kind: ChecklistKind | string | null | undefined,
  recurrence: ChecklistRecurrence | string,
): string {
  const parsed = parseChecklistKind(kind);
  if (parsed === "personal_hygiene") return "text-cyan-300";
  if (parsed === "store_hygiene") return "text-orange-400";
  if (parsed === "training") return "text-fuchsia-400";
  return recurrenceAccentClass(recurrence);
}
