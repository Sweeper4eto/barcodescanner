import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checklistTaskAccentClass,
  recurrenceAccentClass,
} from "../src/lib/checklist-accent";

test("general tasks keep the period accent colors", () => {
  assert.equal(checklistTaskAccentClass("general", "daily"), "text-primary");
  assert.equal(checklistTaskAccentClass("general", "weekly"), "text-warning-fg");
  assert.equal(checklistTaskAccentClass("general", "monthly"), "text-sky-400");
  assert.equal(checklistTaskAccentClass("general", "once"), "text-violet-400");
  assert.equal(checklistTaskAccentClass("general", "anytime"), "text-amber-300");
  assert.equal(recurrenceAccentClass("daily"), "text-primary");
});

test("hygiene and training tasks use their own accent colors", () => {
  assert.equal(
    checklistTaskAccentClass("personal_hygiene", "weekly"),
    "text-cyan-300",
  );
  assert.equal(
    checklistTaskAccentClass("store_hygiene", "monthly"),
    "text-orange-400",
  );
  assert.equal(checklistTaskAccentClass("training", "once"), "text-fuchsia-400");
  assert.equal(checklistTaskAccentClass("unknown", "daily"), "text-primary");
});
