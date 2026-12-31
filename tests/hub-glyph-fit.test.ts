import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import {
  HUB_GLYPH_INK,
  HUB_GLYPH_INK_TARGET,
  hubGlyphFitScale,
  hubGlyphFitTransform,
} from "../src/lib/hub-glyph-fit";

const HUB_FIT_IDS = [
  "expiry",
  "schedule",
  "team",
  "billing",
  "support",
  "list",
  "bell",
  "document",
  "analytics",
  "journal",
  "checklists",
  "settings",
  "healthBooks",
  "temperature",
  "incoming",
  "ddd",
  "dddNext",
  "dddPassed",
  "regulatory",
  "temperatureDisplay",
  "temperatureFridge",
  "temperatureFreezer",
  "temperatureHot",
  "temperatureOther",
] as const;

test("every hub glyph ink box scales to the same longest side", () => {
  for (const id of HUB_FIT_IDS) {
    const ink = HUB_GLYPH_INK[id];
    const scale = hubGlyphFitScale(ink);
    const fittedMax = Math.max(ink.w, ink.h) * scale;
    assert.ok(
      Math.abs(fittedMax - HUB_GLYPH_INK_TARGET) < 0.001,
      `${id} fitted max ${fittedMax}`,
    );
    assert.match(
      hubGlyphFitTransform(ink),
      /^translate\(12 12\) scale\([0-9.]+\) translate\(/,
    );
  }
});

test("homepage hub icons wrap artwork in the shared fit group", () => {
  const src = readFileSync(resolve("src/components/home-hub-icons.tsx"), "utf8");
  for (const id of HUB_FIT_IDS) {
    assert.match(src, new RegExp(`fit="${id}"`), id);
  }
  assert.match(src, /data-hub-fit=\{fit\}/);
});
