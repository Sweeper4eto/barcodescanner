import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  SCHEDULE_STAFF_PALETTE,
  scheduleStaffColor,
  scheduleStaffColorMap,
} from "../src/lib/schedule";

describe("schedule staff colors", () => {
  test("assigns a distinct color to each user while the palette lasts", () => {
    const ids = Array.from({ length: SCHEDULE_STAFF_PALETTE.length }, (_, i) =>
      `user-${String(i).padStart(2, "0")}`,
    );
    const map = scheduleStaffColorMap(ids);
    const colors = ids.map((id) => map.get(id)!);
    assert.equal(new Set(colors).size, ids.length);
    assert.deepEqual([...colors].sort(), [...SCHEDULE_STAFF_PALETTE].sort());
  });

  test("keeps the same color for the same id across call order", () => {
    const a = scheduleStaffColorMap(["b", "a", "c"]);
    const b = scheduleStaffColorMap(["c", "a", "b"]);
    assert.equal(a.get("a"), b.get("a"));
    assert.equal(a.get("b"), b.get("b"));
    assert.equal(a.get("c"), b.get("c"));
  });

  test("scheduleStaffColor prefers the provided map", () => {
    const map = scheduleStaffColorMap(["alice", "bob"]);
    assert.equal(scheduleStaffColor("alice", map), map.get("alice"));
    assert.equal(scheduleStaffColor("bob", map), map.get("bob"));
    assert.notEqual(
      scheduleStaffColor("alice", map),
      scheduleStaffColor("bob", map),
    );
  });

  test("ignores blank ids and dedupes", () => {
    const map = scheduleStaffColorMap(["x", "", "x", "  ", "y"]);
    assert.equal(map.size, 2);
    assert.ok(map.has("x"));
    assert.ok(map.has("y"));
  });
});
