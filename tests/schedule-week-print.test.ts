import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  buildScheduleMultiStoreWeekPrintHtml,
  buildScheduleWeekPrintHtml,
  chunkScheduleExportStoreRows,
  downloadScheduleMultiStoreWeekPng,
  downloadScheduleWeekPng,
  SCHEDULE_EXPORT_STORES_PER_ROW,
} from "../src/lib/schedule-week-print";

const labels = {
  title: "Weekly schedule",
  storeLabel: "Location",
  weekLabel: "Week",
  personColumn: "Person",
  fromColumn: "From",
  toColumn: "To",
  durationColumn: "Duration",
  noShifts: "No shifts",
  noSchedule: "Няма график",
  dayNames: [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ],
  hoursUnit: "h",
  minutesUnit: "m",
  printHint: "Print hint",
};

function daysWith(
  overrides: Partial<Record<number, "DRAFT" | "FINALIZED">> = {},
) {
  return [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => ({
    dayIndex,
    status: overrides[dayIndex] ?? "DRAFT",
    excludedUserIds: [] as string[],
  }));
}

describe("schedule week print", () => {
  test("lists entered shifts in compact day rows", () => {
    const html = buildScheduleWeekPrintHtml({
      weekStart: "2026-09-28",
      storeName: "Main",
      staff: [
        { id: "a", username: "alice", displayName: "Alice A" },
        { id: "b", username: "bob" },
      ],
      shifts: [
        { userId: "a", dayIndex: 0, startMin: 7 * 60, endMin: 12 * 60 },
        { userId: "b", dayIndex: 5, startMin: 12 * 60, endMin: 18 * 60 },
      ],
      days: daysWith({ 0: "DRAFT", 5: "DRAFT" }),
      labels,
    });
    assert.match(html, /board-header/);
    assert.match(html, /board-logo/);
    assert.match(html, /brand-mark\.png/);
    assert.match(html, /wm-expire">expire</);
    assert.match(html, /wm-365">365</);
    assert.match(html, /day-band/);
    assert.match(html, /Alice A 07:00-12:00/);
    assert.match(html, /bob 12:00-18:00/);
    assert.match(html, /28\.09 MONDAY/);
    assert.doesNotMatch(html, /Няма график/);
    assert.doesNotMatch(html, /<table/);
  });

  test("skips excluded people on days with shifts", () => {
    const days = daysWith({ 0: "DRAFT" });
    days[0]!.excludedUserIds = ["b"];
    const html = buildScheduleWeekPrintHtml({
      weekStart: "2026-09-28",
      storeName: "Main",
      staff: [
        { id: "a", username: "alice", displayName: "Alice A" },
        { id: "b", username: "bob" },
      ],
      shifts: [
        { userId: "a", dayIndex: 0, startMin: 7 * 60, endMin: 12 * 60 },
        { userId: "b", dayIndex: 0, startMin: 12 * 60, endMin: 18 * 60 },
      ],
      days,
      labels,
    });
    assert.match(html, /Alice A 07:00-12:00/);
    assert.doesNotMatch(html, /bob 12:00/);
  });

  test("picture download fails outside the browser", async () => {
    assert.deepEqual(
      await downloadScheduleWeekPng({
        weekStart: "2026-09-28",
        storeName: "Main",
        staff: [],
        shifts: [],
        days: daysWith(),
        labels,
      }),
      { status: "failed" },
    );
  });

  test("chunks stores into rows of at most three", () => {
    assert.deepEqual(chunkScheduleExportStoreRows([1, 2, 3, 4, 5], 3), [
      [1, 2, 3],
      [4, 5],
    ]);
    assert.equal(SCHEDULE_EXPORT_STORES_PER_ROW, 3);
  });

  test("multi-store print aligns the same weekdays across stores", () => {
    const html = buildScheduleMultiStoreWeekPrintHtml({
      weekStart: "2026-09-28",
      stores: [
        {
          storeName: "Main",
          staff: [{ id: "a", username: "alice", displayName: "Alice A" }],
          shifts: [
            { userId: "a", dayIndex: 0, startMin: 7 * 60, endMin: 12 * 60 },
          ],
          days: daysWith({ 0: "DRAFT" }),
        },
        {
          storeName: "Branch",
          staff: [{ id: "b", username: "bob" }],
          shifts: [
            { userId: "b", dayIndex: 1, startMin: 9 * 60, endMin: 17 * 60 },
          ],
          days: daysWith({ 1: "DRAFT" }),
        },
      ],
      labels,
    });
    assert.match(html, /Main/);
    assert.match(html, /Branch/);
    assert.match(html, /Alice A 07:00-12:00/);
    assert.match(html, /bob 09:00-17:00/);
    assert.match(html, /store-heads cols-2/);
    assert.match(html, /day-band cols-2/);
    assert.match(html, /size: A4 landscape/);
    assert.match(html, /#34d399/);
    assert.doesNotMatch(html, /легенда|legend/i);
    // Monday band contains both store cells before Tuesday content.
    const mondayBand = html.match(
      /day-band cols-2">([\s\S]*?)day-band cols-2">/,
    );
    assert.ok(mondayBand);
    assert.match(mondayBand![1]!, /28\.09 MONDAY/);
    assert.match(mondayBand![1]!, /Alice A 07:00-12:00/);
    assert.doesNotMatch(mondayBand![1]!, /bob 09:00/);
  });

  test("four stores wrap into a second aligned group", () => {
    const html = buildScheduleMultiStoreWeekPrintHtml({
      weekStart: "2026-09-28",
      stores: ["A", "B", "C", "D"].map((storeName) => ({
        storeName,
        staff: [],
        shifts: [],
        days: daysWith(),
      })),
      labels,
    });
    assert.match(html, /store-heads cols-3/);
    assert.equal((html.match(/class="board-group"/g) || []).length, 2);
    assert.match(html, /store-head">A</);
    assert.match(html, /store-head">D</);
  });

  test("multi-store picture download fails outside the browser", async () => {
    assert.deepEqual(
      await downloadScheduleMultiStoreWeekPng({
        weekStart: "2026-09-28",
        stores: [
          {
            storeName: "Main",
            staff: [],
            shifts: [],
            days: daysWith(),
          },
        ],
        labels,
      }),
      { status: "failed" },
    );
  });
});
