import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import {
  CARD_GLYPH_INK,
  CARD_ICON_ART_PCT,
  CARD_ICON_ART_SIZE_CLASS,
  CARD_ICON_INK_RATIO,
  CARD_ICON_TILE_BORDER_CLASS,
  CARD_ICON_TILE_PX,
  cardGlyphFitScale,
  cardGlyphFitTransform,
} from "../src/lib/card-icon";
import { HUB_GLYPH_INK_TARGET } from "../src/lib/hub-glyph-fit";

function src(rel: string): string {
  return readFileSync(resolve(rel), "utf8");
}

test("card icons share one 48px tile and 82% drawing", () => {
  assert.equal(CARD_ICON_TILE_PX, 48);
  assert.equal(CARD_ICON_ART_PCT, 82);
  assert.equal(CARD_ICON_ART_SIZE_CLASS, "h-[82%] w-[82%]");
});

test("card icon CSS overrides homepage glyph scale", () => {
  const css = src("src/app/globals.css");
  assert.match(css, /\.card-icon-art,/);
  assert.match(css, /\.card-icon-tile \.home-hub-glyph/);
  const start = css.indexOf(".card-icon-art,");
  const block = css.slice(start, css.indexOf("}", start) + 1);
  assert.match(block, /width:\s*82%\s*!important/);
  assert.match(block, /height:\s*82%\s*!important/);
});

test("list card icons use the shared tile class, not 24px or 28px glyphs", () => {
  const files = [
    "src/components/health-book-list-card.tsx",
    "src/components/ddd-list-card.tsx",
    "src/components/temperature-card.tsx",
    "src/components/incoming-list-card.tsx",
    "src/components/checklist-recurrence-placeholder.tsx",
    "src/components/no-picture-placeholder.tsx",
    "src/app/app/settings/page.tsx",
  ];
  for (const file of files) {
    const text = src(file);
    assert.match(text, /card-icon-tile/, file);
    assert.doesNotMatch(text, /home-hub-glyph\]:!h-7/, file);
    assert.doesNotMatch(text, /home-hub-glyph\]:!w-7/, file);
  }
  assert.doesNotMatch(src("src/components/temperature-card.tsx"), /size-6/);
  assert.doesNotMatch(
    src("src/components/checklist-recurrence-placeholder.tsx"),
    /h-\[64%\]/,
  );
});

test("card drawings scale to the same longest ink as hub glyphs", () => {
  assert.equal(CARD_ICON_INK_RATIO, HUB_GLYPH_INK_TARGET / 24);
  for (const id of Object.keys(CARD_GLYPH_INK) as Array<
    keyof typeof CARD_GLYPH_INK
  >) {
    const ink = CARD_GLYPH_INK[id];
    const fitted = Math.max(ink.w, ink.h) * cardGlyphFitScale(ink);
    assert.ok(
      Math.abs(fitted - 64 * CARD_ICON_INK_RATIO) < 0.001,
      `${id} fitted max ${fitted}`,
    );
    assert.match(
      cardGlyphFitTransform(ink),
      /^translate\(32 32\) scale\([0-9.]+\) translate\(/,
    );
  }
});

test("health books, temperature, and incoming file tiles use the mint expiry border", () => {
  assert.equal(CARD_ICON_TILE_BORDER_CLASS, "border-primary/30");
  assert.match(
    src("src/components/no-picture-placeholder.tsx"),
    /CARD_ICON_TILE_BORDER_CLASS/,
  );
  for (const file of [
    "src/components/health-book-list-card.tsx",
    "src/components/temperature-card.tsx",
    "src/components/temperature-point-sheet.tsx",
    "src/components/incoming-list-card.tsx",
    "src/components/document-page-section.tsx",
    "src/app/app/health-books/page.tsx",
    "src/components/ddd-list-card.tsx",
    "src/app/app/ddd/page.tsx",
  ]) {
    const text = src(file);
    assert.match(text, /CARD_ICON_TILE_BORDER_CLASS/, file);
    assert.doesNotMatch(
      text,
      /card-icon-tile[^"`]*border-card-border/,
      file,
    );
  }
});

test("placeholder and checklist icons wrap artwork in the shared card fit", () => {
  assert.match(
    src("src/components/goods-placeholder-art-set-b.tsx"),
    /data-card-fit="miniMarket"/,
  );
  const checklist = src("src/components/checklist-kind-icon.tsx");
  for (const id of ["calendar", "clock", "person", "store", "training"]) {
    assert.match(checklist, new RegExp(`fit="${id}"`), id);
  }
  assert.match(checklist, /data-card-fit=\{fit\}/);
});
