import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CHECKLIST_KINDS,
  isChecklistKind,
  normalizeChecklistTrainer,
  parseChecklistKind,
  toChecklistFavouriteDto,
  toChecklistTaskDto,
} from "../src/lib/checklist";

test("checklist kinds are the four task types", () => {
  assert.deepEqual([...CHECKLIST_KINDS], [
    "general",
    "personal_hygiene",
    "store_hygiene",
    "training",
  ]);
  assert.equal(isChecklistKind("store_hygiene"), true);
  assert.equal(isChecklistKind("haccp"), false);
});

test("unknown task kind falls back to general", () => {
  assert.equal(parseChecklistKind(undefined), "general");
  assert.equal(parseChecklistKind("training"), "training");
  assert.equal(parseChecklistKind("other"), "general");
});

test("trainer is kept only for training tasks", () => {
  assert.equal(normalizeChecklistTrainer("training", "  Иван  "), "Иван");
  assert.equal(normalizeChecklistTrainer("training", "Курс ООД"), "Курс ООД");
  assert.equal(normalizeChecklistTrainer("training", "   "), null);
  assert.equal(normalizeChecklistTrainer("general", "Иван"), null);
  assert.equal(normalizeChecklistTrainer("personal_hygiene", "Иван"), null);
});

test("task and favourite DTOs keep the saved kind", () => {
  const task = toChecklistTaskDto({
    id: "t1",
    storeId: "s1",
    title: "Hands",
    kind: "personal_hygiene",
    note: null,
    recurrence: "daily",
    dueDate: null,
    weekday: null,
    monthDay: null,
    active: true,
    createdAt: new Date("2026-12-22T00:00:00.000Z"),
    updatedAt: new Date("2026-12-22T00:00:00.000Z"),
    todayYmd: "2026-12-22",
  });
  assert.equal(task.kind, "personal_hygiene");

  const favourite = toChecklistFavouriteDto({
    id: "f1",
    storeId: "s1",
    title: "Shop clean",
    note: null,
    kind: "store_hygiene",
    trainer: "Should drop",
    recurrence: "weekly",
    dueDate: null,
    weekday: null,
    monthDay: null,
    createdAt: new Date("2026-12-22T00:00:00.000Z"),
    updatedAt: new Date("2026-12-22T00:00:00.000Z"),
  });
  assert.equal(favourite.kind, "store_hygiene");
  assert.equal(favourite.trainer, null);
});
