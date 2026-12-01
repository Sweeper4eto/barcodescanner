import test from "node:test";
import assert from "node:assert/strict";
import { clampWriteOffQuantity } from "../src/lib/inventory-write-off";
import {
  auditInventoryAdded,
  auditInventoryMerged,
  auditInventoryRemoved,
  auditInventoryUpdated,
} from "../src/lib/audit-details";

test("clampWriteOffQuantity stays within 0…quantity", () => {
  assert.equal(clampWriteOffQuantity(3, 5), 3);
  assert.equal(clampWriteOffQuantity(0, 5), 0);
  assert.equal(clampWriteOffQuantity(9, 5), 5);
  assert.equal(clampWriteOffQuantity(-2, 5), 0);
  assert.equal(clampWriteOffQuantity(2.9, 5), 2);
  assert.equal(clampWriteOffQuantity(Number.NaN, 5), 0);
});

test("auditInventoryRemoved includes write-off when set", () => {
  const withOff = auditInventoryRemoved({
    productName: "Мляко",
    barcode: "3800123456789",
    quantity: 4,
    storeName: "Main",
    expiryDate: new Date("2026-11-20T00:00:00.000Z"),
    writeOffQuantity: 2,
  });
  assert.match(withOff, /qty 4/);
  assert.match(withOff, /write-off 2/);

  const without = auditInventoryRemoved({
    productName: "Мляко",
    barcode: "3800123456789",
    quantity: 4,
    storeName: "Main",
    expiryDate: new Date("2026-11-20T00:00:00.000Z"),
  });
  assert.doesNotMatch(without, /write-off/);
});

test("audit inventory details include articul and lot when present", () => {
  const added = auditInventoryAdded({
    productName: "Бургер",
    barcode: "3800111",
    quantity: 6,
    storeName: "1060",
    expiryDate: new Date("2026-12-01T00:00:00.000Z"),
    articul: "900005058",
    lot: "L261201",
  });
  assert.match(added, /articul 900005058/);
  assert.match(added, /lot L261201/);

  const merged = auditInventoryMerged({
    productName: "Бургер",
    barcode: "3800111",
    addedQty: 2,
    totalQty: 8,
    storeName: "1060",
    expiryDate: new Date("2026-12-01T00:00:00.000Z"),
    articul: "900005058",
    lot: null,
  });
  assert.match(merged, /articul 900005058/);
  assert.doesNotMatch(merged, /\blot\b/);

  const removed = auditInventoryRemoved({
    productName: "Бургер",
    barcode: "3800111",
    quantity: 1,
    storeName: "1060",
    expiryDate: new Date("2026-12-01T00:00:00.000Z"),
    articul: "900005058",
    lot: "L261201",
  });
  assert.match(removed, /articul 900005058/);
  assert.match(removed, /lot L261201/);

  const updated = auditInventoryUpdated({
    productName: "Бургер",
    barcode: "3800111",
    storeName: "1060",
    beforeQty: 2,
    afterQty: 2,
    beforeExpiry: new Date("2026-12-01T00:00:00.000Z"),
    afterExpiry: new Date("2026-12-01T00:00:00.000Z"),
    beforeArticul: null,
    afterArticul: "900005058",
    beforeLot: null,
    afterLot: "L99",
  });
  assert.match(updated, /articul 900005058/);
  assert.match(updated, /lot L99/);
  assert.match(updated, /articul — → 900005058/);
  assert.match(updated, /lot — → L99/);
});

test("audit inventory details omit empty articul and lot", () => {
  const added = auditInventoryAdded({
    productName: "Вода",
    barcode: "3800222",
    quantity: 1,
    storeName: "Main",
    expiryDate: new Date("2026-12-01T00:00:00.000Z"),
    articul: "  ",
    lot: "",
  });
  assert.doesNotMatch(added, /\barticul\b/);
  assert.doesNotMatch(added, /\blot\b/);
});
