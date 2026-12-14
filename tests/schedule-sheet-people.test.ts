import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { scheduleSheetPeopleForDay } from "../src/lib/schedule";

const staff = [
  { id: "a", label: "Alice" },
  { id: "b", label: "Bob" },
  { id: "c", label: "Cara" },
];

describe("scheduleSheetPeopleForDay", () => {
  test("add lists only people without a shift", () => {
    assert.deepEqual(
      scheduleSheetPeopleForDay({
        intent: "add",
        staff,
        dayUserIds: ["a"],
      }),
      [
        { id: "b", label: "Bob" },
        { id: "c", label: "Cara" },
      ],
    );
  });

  test("edit lists people who already have a shift", () => {
    assert.deepEqual(
      scheduleSheetPeopleForDay({
        intent: "edit",
        staff,
        dayUserIds: ["b", "a"],
      }),
      [
        { id: "a", label: "Alice" },
        { id: "b", label: "Bob" },
      ],
    );
  });

  test("edit falls back to free people when the day is empty", () => {
    assert.deepEqual(
      scheduleSheetPeopleForDay({
        intent: "edit",
        staff,
        dayUserIds: [],
      }),
      staff,
    );
  });
});
