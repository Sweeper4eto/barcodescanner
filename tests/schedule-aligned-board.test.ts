import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  SCHEDULE_BOARD_COL_TRACK,
  scheduleAlignedBoardCells,
  scheduleBoardGridTemplate,
  scheduleBoardJustifyClass,
  scheduleBoardRowSpan,
  scheduleBoardRowsTemplate,
} from "../src/lib/schedule";

describe("schedule aligned board", () => {
  test("orders headers then the same weekday across stores", () => {
    const cells = scheduleAlignedBoardCells(2, 3);
    assert.deepEqual(cells, [
      { kind: "header", storeIndex: 0 },
      { kind: "header", storeIndex: 1 },
      { kind: "day", storeIndex: 0, dayIndex: 0 },
      { kind: "day", storeIndex: 1, dayIndex: 0 },
      { kind: "day", storeIndex: 0, dayIndex: 1 },
      { kind: "day", storeIndex: 1, dayIndex: 1 },
      { kind: "day", storeIndex: 0, dayIndex: 2 },
      { kind: "day", storeIndex: 1, dayIndex: 2 },
    ]);
  });

  test("monday cells sit on the same grid row for three stores", () => {
    const cells = scheduleAlignedBoardCells(3, 7);
    const monday = cells.filter(
      (cell) => cell.kind === "day" && cell.dayIndex === 0,
    );
    assert.equal(monday.length, 3);
    // After 3 headers, Monday occupies indices 3..5 (one CSS grid row).
    assert.deepEqual(
      monday.map((cell) => cells.indexOf(cell)),
      [3, 4, 5],
    );
  });

  test("grid template repeats one track per store", () => {
    assert.equal(
      scheduleBoardGridTemplate(2),
      `repeat(2, ${SCHEDULE_BOARD_COL_TRACK})`,
    );
    assert.equal(
      scheduleBoardGridTemplate(0),
      `repeat(1, ${SCHEDULE_BOARD_COL_TRACK})`,
    );
  });

  test("single store board is centered; multi stays start-aligned", () => {
    assert.equal(scheduleBoardJustifyClass(1), "justify-center");
    assert.equal(scheduleBoardJustifyClass(2), "justify-start");
    assert.equal(scheduleBoardJustifyClass(0), "justify-start");
  });

  test("subgrid column spans header plus each weekday", () => {
    assert.equal(scheduleBoardRowSpan(7), 8);
    assert.equal(scheduleBoardRowsTemplate(7), "auto repeat(7, auto)");
  });
});
