import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isYmdSelectable,
  monthDayCells,
  parseYmdParts,
  shiftCalendarMonth,
  ymdFromParts,
} from "../src/lib/day-calendar";

test("monthDayCells is Monday-first with leading blanks", () => {
  // 2026-12-01 is Tuesday → one leading blank (Monday).
  const cells = monthDayCells(2026, 11);
  assert.equal(cells[0], null);
  assert.equal(cells[1], 1);
  assert.equal(cells[cells.length - 1], 31);
});

test("shiftCalendarMonth wraps year boundaries", () => {
  assert.deepEqual(shiftCalendarMonth(2026, 0, -1), {
    year: 2025,
    monthIndex: 11,
  });
  assert.deepEqual(shiftCalendarMonth(2025, 11, 1), {
    year: 2026,
    monthIndex: 0,
  });
});

test("ymd helpers round-trip valid calendar days", () => {
  assert.equal(ymdFromParts(2026, 11, 5), "2026-12-05");
  assert.deepEqual(parseYmdParts("2026-12-05"), {
    year: 2026,
    monthIndex: 11,
    day: 5,
  });
  assert.equal(parseYmdParts("2026-02-30"), null);
  assert.equal(parseYmdParts("not-a-date"), null);
});

test("isYmdSelectable respects inclusive min/max bounds", () => {
  assert.equal(isYmdSelectable("2026-06-15", "2026-01-01", "2026-12-31"), true);
  assert.equal(isYmdSelectable("2025-12-31", "2026-01-01", null), false);
  assert.equal(isYmdSelectable("2027-01-01", null, "2026-12-31"), false);
  assert.equal(isYmdSelectable("2026-01-01", "2026-01-01", "2026-01-01"), true);
});
