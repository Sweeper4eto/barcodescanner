import { HUB_GLYPH_INK_TARGET } from "./hub-glyph-fit";

/** Shared list-card tile. Photo and icon cards use this square. */
export const CARD_ICON_TILE_PX = 48;

/**
 * Drawing size inside a 48px card tile.
 * Matches the product "no picture" placeholder, which already reads well.
 */
export const CARD_ICON_ART_PCT = 82;
export const CARD_ICON_ART_SIZE_CLASS = "h-[82%] w-[82%]";

/** Mint tile border used by expiry, activity, and the other list cards. */
export const CARD_ICON_TILE_BORDER_CLASS = "border-primary/30";

/** Same longest-ink ratio as fitted homepage hub glyphs (19 / 24). */
export const CARD_ICON_INK_RATIO = HUB_GLYPH_INK_TARGET / 24;

export type CardGlyphInk = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/**
 * Ink boxes include stroke, measured in the unfitted 64×64 viewBox.
 * Longest side is scaled to the hub ink ratio and centered.
 */
export const CARD_GLYPH_INK = {
  miniMarket: { x: 11, y: 19.25, w: 42, h: 27.75 },
  calendar: { x: 10.88, y: 8.88, w: 42.25, h: 44.25 },
  clock: { x: 12.88, y: 11, w: 38.25, h: 42.13 },
  person: { x: 14.88, y: 12.88, w: 34.25, h: 38.25 },
  store: { x: 10.88, y: 12.88, w: 42.25, h: 40.25 },
  training: { x: 10.88, y: 16.88, w: 42.25, h: 34.25 },
} as const satisfies Record<string, CardGlyphInk>;

export type CardGlyphFitId = keyof typeof CARD_GLYPH_INK;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function cardGlyphFitScale(ink: CardGlyphInk, viewBox = 64): number {
  return (viewBox * CARD_ICON_INK_RATIO) / Math.max(ink.w, ink.h);
}

export function cardGlyphFitTransform(
  ink: CardGlyphInk,
  viewBox = 64,
): string {
  const scale = cardGlyphFitScale(ink, viewBox);
  const cx = ink.x + ink.w / 2;
  const cy = ink.y + ink.h / 2;
  const mid = viewBox / 2;
  return `translate(${mid} ${mid}) scale(${round4(scale)}) translate(${round4(-cx)} ${round4(-cy)})`;
}
