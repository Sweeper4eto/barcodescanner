/** Shared optical size for homepage hub glyphs inside the 24×24 viewBox. */
export const HUB_GLYPH_INK_TARGET = 19;

export type HubGlyphInk = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/**
 * Ink boxes include stroke, measured in the unfitted 24×24 viewBox.
 * Longest side is scaled to HUB_GLYPH_INK_TARGET and centered.
 */
export const HUB_GLYPH_INK = {
  expiry: { x: 2.87, y: 2.87, w: 18.25, h: 18.25 },
  schedule: { x: 2.63, y: 2.63, w: 18.75, h: 18.55 },
  team: { x: 3.1, y: 4.35, w: 18.7, h: 15.05 },
  billing: { x: 1.23, y: 4.22, w: 21.55, h: 15.55 },
  support: { x: 2.22, y: 1.22, w: 20.55, h: 20.55 },
  list: { x: 2.97, y: 4.58, w: 17, h: 14.85 },
  bell: { x: 4.07, y: 2.63, w: 15.85, h: 17.89 },
  document: { x: 4.92, y: 2.43, w: 14.75, h: 19.15 },
  analytics: { x: 2.82, y: 4.03, w: 18.35, h: 15.95 },
  journal: { x: 3.63, y: 2.63, w: 16.75, h: 18.75 },
  checklists: { x: 3.02, y: 4.47, w: 16.95, h: 15.05 },
  settings: { x: 0.22, y: 0.22, w: 23.55, h: 23.55 },
  healthBooks: { x: 3.63, y: 3.63, w: 16.75, h: 16.75 },
  temperature: { x: 1.23, y: 1.33, w: 21.05, h: 19.93 },
  incoming: { x: 3.82, y: 3.18, w: 16.35, h: 17.5 },
  ddd: { x: 3.63, y: 3.18, w: 16.75, h: 17.65 },
  dddNext: { x: 3.63, y: 3.18, w: 16.75, h: 17.65 },
  dddPassed: { x: 3.63, y: 3.18, w: 16.75, h: 17.65 },
  regulatory: { x: 3.63, y: 2.83, w: 16.75, h: 18.35 },
  assistant: { x: 2.4, y: 2.6, w: 19.2, h: 18.6 },
  temperatureDisplay: { x: 2.73, y: 5.73, w: 18.55, h: 16.05 },
  temperatureFridge: { x: 5.23, y: 2.73, w: 13.55, h: 18.55 },
  temperatureFreezer: { x: 4.72, y: 2.73, w: 17.75, h: 18.55 },
  temperatureHot: { x: 2.73, y: 2.83, w: 18.55, h: 18.95 },
  temperatureOther: { x: 3.73, y: 4.22, w: 16.55, h: 15.55 },
} as const satisfies Record<string, HubGlyphInk>;

export type HubGlyphFitId = keyof typeof HUB_GLYPH_INK;

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function hubGlyphFitScale(ink: HubGlyphInk): number {
  return HUB_GLYPH_INK_TARGET / Math.max(ink.w, ink.h);
}

export function hubGlyphFitTransform(ink: HubGlyphInk): string {
  const scale = hubGlyphFitScale(ink);
  const cx = ink.x + ink.w / 2;
  const cy = ink.y + ink.h / 2;
  return `translate(12 12) scale(${round4(scale)}) translate(${round4(-cx)} ${round4(-cy)})`;
}
