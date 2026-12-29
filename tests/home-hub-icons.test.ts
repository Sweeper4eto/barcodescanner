import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

function sliceExport(src: string, name: string): string {
  const start = src.indexOf(`export function ${name}`);
  assert.ok(start >= 0, `missing ${name}`);
  const next = src.indexOf("export function ", start + 1);
  return next >= 0 ? src.slice(start, next) : src.slice(start);
}

test("incoming and health-book hub icons use a wide optical box", () => {
  const src = readFileSync(resolve("src/components/home-hub-icons.tsx"), "utf8");
  const incoming = sliceExport(src, "HubIncomingIcon");
  const health = sliceExport(src, "HubHealthBooksIcon");

  assert.doesNotMatch(incoming, /M8\.2 4\.4h7\.6/);
  assert.doesNotMatch(health, /M7\.2 3\.6h9\.6/);
  assert.match(incoming, /M6\.3 5\.9h11\.4/);
  assert.match(health, /M6\.2 4\.4h11\.6/);
  assert.match(incoming, /4\.6 18\.2V7\.6/);
  assert.match(health, /4\.4 17\.8V6\.2/);
});
