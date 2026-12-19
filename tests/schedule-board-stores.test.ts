import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { resolveScheduleBoardStores } from "../src/lib/schedule-board-stores";

const stores = [
  { id: "a", name: "Alpha", scheduleAccess: "public" as const },
  { id: "b", name: "Beta", scheduleAccess: "private" as const },
  { id: "c", name: "Gamma", scheduleAccess: "disabled" as const },
  { id: "d", name: "Delta", scheduleAccess: "public" as const },
];

describe("resolveScheduleBoardStores", () => {
  test("see-all off shows only the selected store when allowed", () => {
    assert.deepEqual(
      resolveScheduleBoardStores({
        role: "MEMBER",
        selectedStoreId: "a",
        seeAllStores: false,
        clientStores: stores,
        managedStoreIds: [],
      }),
      [{ id: "a", name: "Alpha", canEdit: false }],
    );
  });

  test("see-all off hides private stores from members", () => {
    assert.deepEqual(
      resolveScheduleBoardStores({
        role: "MEMBER",
        selectedStoreId: "b",
        seeAllStores: false,
        clientStores: stores,
        managedStoreIds: [],
      }),
      [],
    );
  });

  test("see-all on lists every non-disabled store for members as view-only", () => {
    assert.deepEqual(
      resolveScheduleBoardStores({
        role: "MEMBER",
        selectedStoreId: "a",
        seeAllStores: true,
        clientStores: stores,
        managedStoreIds: [],
      }),
      [
        { id: "a", name: "Alpha", canEdit: false },
        { id: "b", name: "Beta", canEdit: false },
        { id: "d", name: "Delta", canEdit: false },
      ],
    );
  });

  test("owner can edit every visible store when see-all is on", () => {
    const rows = resolveScheduleBoardStores({
      role: "OWNER",
      selectedStoreId: "a",
      seeAllStores: true,
      clientStores: stores,
      managedStoreIds: ["a", "b", "d"],
    });
    assert.deepEqual(
      rows.map((r) => r.id),
      ["a", "b", "d"],
    );
    assert.ok(rows.every((r) => r.canEdit));
  });

  test("owner always sees all stores even when see-all is off", () => {
    const rows = resolveScheduleBoardStores({
      role: "OWNER",
      selectedStoreId: "a",
      seeAllStores: false,
      clientStores: stores,
      managedStoreIds: [],
    });
    assert.deepEqual(
      rows.map((r) => r.id),
      ["a", "b", "d"],
    );
    assert.ok(rows.every((r) => r.canEdit));
  });

  test("manager edits only managed stores but can see others when see-all is on", () => {
    const rows = resolveScheduleBoardStores({
      role: "STORE_MANAGER",
      selectedStoreId: "a",
      seeAllStores: true,
      clientStores: stores,
      managedStoreIds: ["a"],
    });
    assert.deepEqual(rows, [
      { id: "a", name: "Alpha", canEdit: true },
      { id: "b", name: "Beta", canEdit: false },
      { id: "d", name: "Delta", canEdit: false },
    ]);
  });

  test("manager with see-all off only gets the selected managed store", () => {
    assert.deepEqual(
      resolveScheduleBoardStores({
        role: "STORE_MANAGER",
        selectedStoreId: "a",
        seeAllStores: false,
        clientStores: stores,
        managedStoreIds: ["a", "d"],
      }),
      [{ id: "a", name: "Alpha", canEdit: true }],
    );
  });
});
