import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  findCrossStoreOverlap,
  formatDurationMinutes,
  isValidScheduleHoursPair,
  monthStartYmd,
  parseClockToMinutes,
  resolveScheduleHours,
  SCHEDULE_CLOSE_MIN,
  SCHEDULE_OPEN_MIN,
  scheduleCoverageRatio,
  scheduleDayMark,
  shiftsOverlap,
  stepScheduleMinutes,
  suggestedShiftTimes,
  timesWhenSelectingShiftPerson,
  sumShiftMinutesInRange,
  validateDayShifts,
  validateWindow,
} from "../src/lib/schedule";
import {
  scheduleCustomHoursAvailable,
  scheduleCustomHoursConfigured,
} from "../src/lib/schedule-custom-hours-ui";

import {
  nextMonthStartYmd,
  previousYearMonths,
  summarizeTeamUserHours,
} from "../src/lib/schedule-month-hours-summary";

describe("schedule month hours", () => {
  test("monthStartYmd is the first local day of the month", () => {
    assert.equal(monthStartYmd(new Date(2026, 9, 3)), "2026-10-01");
  });

  test("sumShiftMinutesInRange includes days from start up to exclusive end", () => {
    const shifts = [
      {
        weekStart: "2026-09-28",
        dayIndex: 3, // 2026-10-01
        startMin: 7 * 60,
        endMin: 15 * 60,
      },
      {
        weekStart: "2026-09-28",
        dayIndex: 4, // 2026-10-02
        startMin: 10 * 60,
        endMin: 14 * 60,
      },
      {
        weekStart: "2026-09-28",
        dayIndex: 5, // 2026-10-03 — excluded when exclusive end is 10-03
        startMin: 7 * 60,
        endMin: 22 * 60,
      },
    ];
    const minutes = sumShiftMinutesInRange(
      shifts,
      "2026-10-01",
      "2026-10-03",
    );
    assert.equal(minutes, 8 * 60 + 4 * 60);
  });

  test("formatDurationMinutes always shows hours and zero-padded minutes", () => {
    assert.equal(formatDurationMinutes(195, "ч", "мин"), "3ч 15мин");
    assert.equal(formatDurationMinutes(180, "h", "m"), "3h 00m");
    assert.equal(formatDurationMinutes(45, "h", "m"), "0h 45m");
  });

  test("worked hours stop at yesterday; projected is the full month", () => {
    const shifts = [
      {
        weekStart: "2026-11-02",
        dayIndex: 0, // 2026-11-02
        startMin: 8 * 60,
        endMin: 11 * 60,
      },
      {
        weekStart: "2026-11-30",
        dayIndex: 1, // 2026-12-01
        startMin: 8 * 60,
        endMin: 12 * 60,
      },
      {
        weekStart: "2026-12-14",
        dayIndex: 3, // 2026-12-17 yesterday if today is 18
        startMin: 9 * 60,
        endMin: 13 * 60,
      },
      {
        weekStart: "2026-12-14",
        dayIndex: 4, // 2026-12-18 today, not worked yet
        startMin: 7 * 60,
        endMin: 15 * 60,
      },
      {
        weekStart: "2026-12-28",
        dayIndex: 2, // 2026-12-30 future in month
        startMin: 10 * 60,
        endMin: 14 * 60,
      },
    ];
    const summary = summarizeTeamUserHours(shifts, "2026-12-18", 2);
    assert.equal(summary.hoursWorkedMin, 4 * 60 + 4 * 60);
    assert.equal(summary.hoursProjectedMin, 4 * 60 + 4 * 60 + 8 * 60 + 4 * 60);
    assert.deepEqual(
      summary.history.map((row) => row.month),
      ["2026-11", "2026-10"],
    );
    assert.equal(summary.history[0]?.hoursWorkedMin, 3 * 60);
  });

  test("previousYearMonths lists newest first across a year boundary", () => {
    assert.deepEqual(previousYearMonths("2026-01-05", 2), ["2025-12", "2025-11"]);
    assert.equal(nextMonthStartYmd("2026-12-01"), "2027-01-01");
  });
});

describe("schedule day mark", () => {
  test("finalized days use a lock, not a tick, even on today", () => {
    assert.equal(scheduleDayMark("FINALIZED", true, false), "lock");
    assert.equal(scheduleDayMark("FINALIZED", false, true), "lock");
  });

  test("draft today shows a dot only when the day is not selected", () => {
    assert.equal(scheduleDayMark("DRAFT", true, false), "today-dot");
    assert.equal(scheduleDayMark("DRAFT", true, true), null);
    assert.equal(scheduleDayMark(undefined, false, false), null);
  });
});

describe("schedule overlap and coverage", () => {
  test("shiftsOverlap detects intersecting windows", () => {
    assert.equal(
      shiftsOverlap(
        { startMin: 8 * 60, endMin: 12 * 60 },
        { startMin: 11 * 60, endMin: 15 * 60 },
      ),
      true,
    );
    assert.equal(
      shiftsOverlap(
        { startMin: 8 * 60, endMin: 12 * 60 },
        { startMin: 12 * 60, endMin: 16 * 60 },
      ),
      false,
    );
  });

  test("findCrossStoreOverlap finds same person elsewhere", () => {
    const hit = findCrossStoreOverlap({
      userId: "u1",
      dayIndex: 2,
      startMin: 10 * 60,
      endMin: 14 * 60,
      otherShifts: [
        {
          userId: "u1",
          dayIndex: 2,
          startMin: 13 * 60,
          endMin: 18 * 60,
          storeId: "s2",
          storeName: "1177",
        },
      ],
    });
    assert.equal(hit?.storeName, "1177");
    assert.equal(
      findCrossStoreOverlap({
        userId: "u1",
        dayIndex: 2,
        startMin: 10 * 60,
        endMin: 12 * 60,
        otherShifts: [
          {
            userId: "u1",
            dayIndex: 2,
            startMin: 12 * 60,
            endMin: 16 * 60,
            storeName: "1177",
          },
        ],
      }),
      null,
    );
  });

  test("validateDayShifts rejects duplicate user on same day", () => {
    const check = validateDayShifts(
      [
        { userId: "a", dayIndex: 0, startMin: 8 * 60, endMin: 12 * 60 },
        { userId: "a", dayIndex: 0, startMin: 13 * 60, endMin: 17 * 60 },
      ],
      { allowOverlap: true },
    );
    assert.equal(check.ok, false);
    assert.equal(check.reason, "duplicateUser");
  });

  test("scheduleCoverageRatio is full when open window is covered", () => {
    assert.equal(
      scheduleCoverageRatio([
        { startMin: SCHEDULE_OPEN_MIN, endMin: SCHEDULE_CLOSE_MIN },
      ]),
      1,
    );
    assert.ok(
      scheduleCoverageRatio([
        { startMin: SCHEDULE_OPEN_MIN, endMin: SCHEDULE_OPEN_MIN + 60 },
      ]) < 1,
    );
  });

  test("resolveScheduleHours prefers valid store custom over client default", () => {
    assert.deepEqual(
      resolveScheduleHours({
        clientOpenMin: 8 * 60,
        clientCloseMin: 20 * 60,
        storeOpenMin: 9 * 60,
        storeCloseMin: 18 * 60,
      }),
      { openMin: 9 * 60, closeMin: 18 * 60 },
    );
    assert.deepEqual(
      resolveScheduleHours({
        clientOpenMin: 8 * 60,
        clientCloseMin: 20 * 60,
        storeOpenMin: null,
        storeCloseMin: null,
      }),
      { openMin: 8 * 60, closeMin: 20 * 60 },
    );
  });

  test("coverage and validateWindow use a custom window", () => {
    const window = { openMin: 9 * 60, closeMin: 17 * 60 };
    assert.equal(
      scheduleCoverageRatio(
        [{ startMin: 9 * 60, endMin: 17 * 60 }],
        window,
      ),
      1,
    );
    assert.equal(validateWindow(8 * 60, 12 * 60, window), false);
    assert.equal(validateWindow(10 * 60, 16 * 60, window), true);
    assert.equal(isValidScheduleHoursPair(9 * 60, 9 * 60), false);
    assert.equal(isValidScheduleHoursPair(9 * 60, 17 * 60), true);
  });

  test("parseClockToMinutes accepts colon, hour-only, and mobile digits", () => {
    assert.equal(parseClockToMinutes("23:00"), 23 * 60);
    assert.equal(parseClockToMinutes("23"), 23 * 60);
    assert.equal(parseClockToMinutes("2300"), 23 * 60);
    assert.equal(parseClockToMinutes("22:50"), 22 * 60 + 50);
    assert.equal(parseClockToMinutes("2250"), 22 * 60 + 50);
    assert.equal(parseClockToMinutes("2101"), 21 * 60 + 1);
    assert.equal(parseClockToMinutes("9:30"), 9 * 60 + 30);
    assert.equal(parseClockToMinutes("930"), 9 * 60 + 30);
    assert.equal(parseClockToMinutes("0800"), 8 * 60);
    assert.equal(parseClockToMinutes("080"), 8 * 60);
    assert.equal(parseClockToMinutes("800"), 8 * 60);
    assert.equal(parseClockToMinutes("0830"), 8 * 60 + 30);
    assert.equal(parseClockToMinutes("08"), 8 * 60);
    assert.equal(parseClockToMinutes("24:00"), 24 * 60);
    assert.equal(parseClockToMinutes("2400"), 24 * 60);
    assert.equal(parseClockToMinutes("25"), null);
    assert.equal(parseClockToMinutes("2360"), null);
  });

  test("typed hours keep exact minutes; arrows move on the 15-min grid", () => {
    assert.equal(isValidScheduleHoursPair(7 * 60, 22 * 60 + 50), true);
    assert.equal(stepScheduleMinutes(22 * 60 + 50, 1), 23 * 60);
    assert.equal(stepScheduleMinutes(22 * 60 + 50, -1), 22 * 60 + 45);
    assert.equal(stepScheduleMinutes(22 * 60, 1), 22 * 60 + 15);
    assert.equal(stepScheduleMinutes(22 * 60, -1), 21 * 60 + 45);
  });

  test("timesWhenSelectingShiftPerson keeps typed times unless person has a shift", () => {
    const existingByUser = new Map([
      ["u-existing", { startMin: 9 * 60, endMin: 17 * 60 }],
    ]);
    const typed = { startMin: 8 * 60, endMin: 12 * 60 };
    assert.deepEqual(
      timesWhenSelectingShiftPerson({
        nextUserId: "u-new",
        existingByUser,
        current: typed,
      }),
      typed,
    );
    assert.deepEqual(
      timesWhenSelectingShiftPerson({
        nextUserId: "u-existing",
        existingByUser,
        current: typed,
      }),
      { startMin: 9 * 60, endMin: 17 * 60 },
    );
  });

  test("suggestedShiftTimes uses store window then chains after last end", () => {
    const window = { openMin: 8 * 60, closeMin: 20 * 60 };
    assert.deepEqual(suggestedShiftTimes(window), {
      startMin: 8 * 60,
      endMin: 20 * 60,
    });
    assert.deepEqual(
      suggestedShiftTimes(window, [
        { startMin: 8 * 60, endMin: 12 * 60 },
        { startMin: 10 * 60, endMin: 14 * 60 },
      ]),
      { startMin: 14 * 60, endMin: 20 * 60 },
    );
    assert.deepEqual(
      suggestedShiftTimes(window, [{ startMin: 8 * 60, endMin: 20 * 60 }]),
      { startMin: 8 * 60, endMin: 20 * 60 },
    );
  });

  test("custom hours UI partitions configured vs available stores", () => {
    const stores = [
      {
        id: "a",
        customHours: true,
        scheduleOpenMin: 9 * 60,
        scheduleCloseMin: 18 * 60,
      },
      {
        id: "b",
        customHours: false,
        scheduleOpenMin: null,
        scheduleCloseMin: null,
      },
      {
        id: "c",
        customHours: true,
        scheduleOpenMin: null,
        scheduleCloseMin: null,
      },
    ];
    assert.deepEqual(
      scheduleCustomHoursConfigured(stores).map((s) => s.id),
      ["a"],
    );
    assert.deepEqual(
      scheduleCustomHoursAvailable(stores).map((s) => s.id),
      ["b", "c"],
    );
  });
});
