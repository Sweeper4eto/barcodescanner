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

test("Expired Mustard hub label can wrap to two lines", () => {
  const css = readFileSync(resolve("src/app/globals.css"), "utf8");
  const start = css.indexOf(".home-hub-tile-label-wrap .home-hub-label {");
  assert.ok(start >= 0);
  const block = css.slice(start, css.indexOf("}", start) + 1);
  assert.match(block, /white-space:\s*normal/);
  assert.match(block, /line-clamp:\s*2/);
});

test("English hub health books label stays Health books", () => {
  const src = readFileSync(resolve("src/i18n/messages/en.ts"), "utf8");
  assert.match(src, /hubHealthBooks:\s*"Health books"/);
});

test("Bulgarian assistant name is Изтекла горчица", () => {
  const bg = readFileSync(resolve("src/i18n/messages/bg.ts"), "utf8");
  const help = readFileSync(resolve("src/lib/assistant-help.ts"), "utf8");
  const catalog = readFileSync(resolve("src/lib/whats-new-catalog.ts"), "utf8");
  assert.match(bg, /hubAssistant:\s*"Изтекла горчица"/);
  assert.match(bg, /title:\s*"Изтекла горчица"/);
  assert.match(bg, /Изтекла горчица не е налична в момента/);
  assert.doesNotMatch(bg, /Expired Mustard/);
  assert.match(help, /title: "Изтекла горчица"/);
  assert.match(catalog, /Изтекла горчица на Начало/);
  assert.doesNotMatch(catalog, /имат Expired Mustard/);
});
