import assert from "node:assert/strict";
import { test } from "node:test";
import { checklistFieldsFromTemplate } from "../src/lib/checklist";

test("checklistFieldsFromTemplate copies task definition fields", () => {
  const fields = checklistFieldsFromTemplate({
    title: "Wash hands",
    note: "Before shift",
    kind: "personal_hygiene",
    trainer: null,
    recurrence: "daily",
    dueDate: null,
    weekday: null,
    monthDay: null,
  });
  assert.deepEqual(fields, {
    title: "Wash hands",
    note: "Before shift",
    kind: "personal_hygiene",
    trainer: "",
    recurrence: "daily",
    dueDate: "",
    weekday: 0,
    monthDay: 1,
  });
});

test("checklistFieldsFromTemplate keeps a one-time due date", () => {
  const fields = checklistFieldsFromTemplate({
    title: "Onboarding",
    note: null,
    kind: "training",
    trainer: "БАБХ курс",
    recurrence: "once",
    dueDate: "2026-12-30",
    weekday: null,
    monthDay: null,
  });
  assert.equal(fields.kind, "training");
  assert.equal(fields.trainer, "БАБХ курс");
  assert.equal(fields.recurrence, "once");
  assert.equal(fields.dueDate, "2026-12-30");
  assert.equal(fields.note, "");
});
