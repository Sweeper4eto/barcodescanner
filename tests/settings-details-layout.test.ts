import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("Settings module Details keeps extra settings above the store list", () => {
  const src = readFileSync(
    resolve("src/app/app/settings/page.tsx"),
    "utf8",
  );
  const extra = src.indexOf("data-settings-details-extra");
  const stores = src.indexOf("data-settings-details-stores");
  const done = src.indexOf("onClick={closeModuleDetails}");
  assert.ok(extra >= 0, "missing extra settings slot");
  assert.ok(stores >= 0, "missing store list");
  assert.ok(done >= 0, "missing Details Done");
  assert.ok(extra < stores, "extra settings must sit above stores");
  assert.ok(stores < done, "store list must sit above Done");
});
