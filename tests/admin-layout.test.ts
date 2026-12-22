import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

test("admin layout wraps MobileI18nProvider so item details can render", () => {
  const src = readFileSync(resolve("src/app/admin/layout.tsx"), "utf8");
  assert.match(src, /MobileI18nProvider/);
});
