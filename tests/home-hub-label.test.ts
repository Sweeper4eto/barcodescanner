import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

test("homepage hub labels stay on one line", () => {
  const css = readFileSync(resolve("src/app/globals.css"), "utf8");
  const start = css.indexOf(".home-hub-label {");
  assert.ok(start >= 0);
  const block = css.slice(start, css.indexOf("}", start) + 1);
  assert.match(block, /white-space:\s*nowrap/);
  assert.match(block, /max-width:\s*100%/);
  assert.match(block, /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(block, /line-clamp:\s*2/);
  assert.doesNotMatch(block, /overflow-wrap:\s*anywhere/);
});

test("English hub health books label stays Health books", () => {
  const src = readFileSync(resolve("src/i18n/messages/en.ts"), "utf8");
  assert.match(src, /hubHealthBooks:\s*"Health books"/);
});
