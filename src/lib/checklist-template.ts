import {
  normalizeChecklistTrainer,
  parseChecklistKind,
} from "@/lib/checklist";
import { db } from "@/lib/db";

/** Save or update a store task template, unique by location + title. */
export async function upsertChecklistTemplate(input: {
  storeId: string;
  title: string;
  kind: string;
  note: string | null;
  trainer?: string | null;
  recurrence: string;
  dueDate: string | null;
  weekday: number | null;
  monthDay: number | null;
}) {
  const title = input.title.trim();
  const kind = parseChecklistKind(input.kind);
  const trainer = normalizeChecklistTrainer(kind, input.trainer);
  return db.checklistFavourite.upsert({
    where: {
      storeId_title: { storeId: input.storeId, title },
    },
    create: {
      storeId: input.storeId,
      title,
      kind,
      note: input.note,
      trainer,
      recurrence: input.recurrence,
      dueDate: input.dueDate,
      weekday: input.weekday,
      monthDay: input.monthDay,
    },
    update: {
      kind,
      note: input.note,
      trainer,
      recurrence: input.recurrence,
      dueDate: input.dueDate,
      weekday: input.weekday,
      monthDay: input.monthDay,
    },
  });
}
