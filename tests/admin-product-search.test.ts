import test from "node:test";
import assert from "node:assert/strict";
import { isBarcodeLike } from "../src/lib/admin-product-search";
import { withProductNameFoldArgs } from "../src/lib/product-name-fold";

test("isBarcodeLike detects digit queries", () => {
  assert.equal(isBarcodeLike("7311570012295"), true);
  assert.equal(isBarcodeLike("7311"), true);
  assert.equal(isBarcodeLike("731"), false);
  assert.equal(isBarcodeLike("Chio"), false);
  assert.equal(isBarcodeLike("380 006"), true);
  assert.equal(isBarcodeLike("deva 123"), false);
});

test("withProductNameFoldArgs stores a lowercase search key", () => {
  const created = withProductNameFoldArgs("create", {
    data: { barcode: "1", name: "  МЛЯКО Верея " },
  });
  assert.equal(
    (created.data as { nameFolded: string }).nameFolded,
    "мляко верея",
  );

  const updated = withProductNameFoldArgs("update", {
    data: { name: { set: "Хляб" } },
  });
  assert.equal((updated.data as { nameFolded: string }).nameFolded, "хляб");
});
