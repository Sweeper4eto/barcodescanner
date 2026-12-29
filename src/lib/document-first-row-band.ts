/**
 * Crop the first product band using the table's horizontal separator lines.
 * Node / sharp only. Returns null when those lines are missing.
 */

import sharp from "sharp";

const PROBE_WIDTH = 480;
const RULE_DIP = 12;
const MIN_RULE_FRAC = 0.28;
const MIN_RULE_RUN = 0.18;
const MIN_MEAN_DIP = 8;
const HEADER_SKIP_PX = 14;
const MIN_BAND_PX = 16;
const PAD_PX = 6;

export type FirstProductBandCrop = {
  dataUrl: string;
  top: number;
  height: number;
};

function parseImageDataUrl(
  dataUrl: string,
): { mime: string; buffer: Buffer } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(
    dataUrl.trim(),
  );
  if (!match) return null;
  return { mime: match[1]!, buffer: Buffer.from(match[2]!, "base64") };
}

/**
 * Horizontal ruling lines that run across the table. Text baselines are
 * ignored because they do not form a long dark stroke.
 */
export function findHorizontalRuleYs(
  gray: Uint8Array,
  width: number,
  height: number,
): number[] {
  if (width < 20 || height < 20) return [];
  const x0 = Math.floor(width * 0.12);
  const x1 = Math.floor(width * 0.88);
  const span = Math.max(1, x1 - x0);
  const rules: number[] = [];

  for (let y = 3; y < height - 3; y += 1) {
    let marked = 0;
    let run = 0;
    let best = 0;
    let dipSum = 0;
    for (let x = x0; x < x1; x += 1) {
      const value = gray[y * width + x] ?? 255;
      const above = gray[(y - 3) * width + x] ?? 255;
      const below = gray[(y + 3) * width + x] ?? 255;
      const dip = (above + below) / 2 - value;
      dipSum += dip;
      if (dip >= RULE_DIP) {
        marked += 1;
        run += 1;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    const frac = marked / span;
    const meanDip = dipSum / span;
    if (
      frac < MIN_RULE_FRAC ||
      best < span * MIN_RULE_RUN ||
      meanDip < MIN_MEAN_DIP
    ) {
      continue;
    }
    const prev = rules[rules.length - 1];
    if (prev != null && y - prev <= 3) {
      rules[rules.length - 1] = y;
      continue;
    }
    rules.push(y);
  }
  return rules;
}

function rowInk(
  gray: Uint8Array,
  width: number,
  y: number,
): number {
  const x0 = Math.floor(width * 0.12);
  const x1 = Math.floor(width * 0.88);
  let ink = 0;
  for (let x = x0; x < x1; x += 1) {
    if ((gray[y * width + x] ?? 255) < 170) ink += 1;
  }
  return ink;
}

/**
 * If product text sits directly above the first ruling line, that line closes
 * the first product. A blank gap above the line means the line is the table
 * start and the first product is below it.
 */
export function firstProductTopAboveRule(
  gray: Uint8Array,
  width: number,
  height: number,
  ruleY: number,
): number | null {
  if (ruleY < 8 || width < 20 || height < 40) return null;
  const span = Math.max(1, Math.floor(width * 0.76));
  const blankCut = Math.max(2, Math.round(span * 0.04));
  const maxLook = Math.max(28, Math.round(height * 0.12));
  const skip = Math.max(HEADER_SKIP_PX, Math.round(height * 0.018));
  const minText = Math.max(8, Math.round(height * 0.012));
  let sawText = false;
  let blankRun = 0;
  let textTop = ruleY;
  let textBottom = ruleY;
  const yMin = Math.max(0, ruleY - maxLook);
  // Skip the ruling itself and a header bar sitting on that line.
  for (let y = ruleY - skip; y >= yMin; y -= 1) {
    const blank = rowInk(gray, width, y) < blankCut;
    if (blank) {
      blankRun += 1;
      if (!sawText && blankRun >= 3) return null;
      if (sawText && blankRun >= 4) break;
      continue;
    }
    if (!sawText) textBottom = y;
    sawText = true;
    blankRun = 0;
    textTop = y;
  }
  if (!sawText || textBottom - textTop + 1 < minText) return null;
  return textTop;
}

/**
 * First product band. The first line is the table start only when nothing
 * belonging to a product sits above it. Otherwise the first product is above
 * that line and the line is its bottom separator.
 */
export function firstProductBandBounds(
  rules: number[],
  height: number,
  gray?: Uint8Array,
  width?: number,
): { top: number; bottom: number } | null {
  if (rules.length < 1 || height < 40) return null;
  const headerSkip = Math.max(HEADER_SKIP_PX, Math.round(height * 0.018));
  const minBand = Math.max(MIN_BAND_PX, Math.round(height * 0.02));
  const firstRule = rules[0]!;

  if (gray && width) {
    const aboveTop = firstProductTopAboveRule(gray, width, height, firstRule);
    if (aboveTop != null) {
      const top = Math.max(0, aboveTop - PAD_PX);
      const bottom = Math.min(height - 1, firstRule + PAD_PX);
      if (bottom - top < minBand) return null;
      return { top, bottom };
    }
  }

  if (rules.length < 2) return null;
  const separatorY = rules.find((y) => y >= firstRule + headerSkip + minBand);
  if (separatorY == null) return null;
  const top = Math.max(0, firstRule - PAD_PX);
  const bottom = Math.min(height - 1, separatorY + PAD_PX);
  if (bottom - top < minBand) return null;
  return { top, bottom };
}

export async function cropFirstProductBand(
  dataUrl: string,
): Promise<FirstProductBandCrop | null> {
  const parsed = parseImageDataUrl(dataUrl);
  if (!parsed) return null;

  const image = sharp(parsed.buffer, { failOn: "none" }).rotate();
  const meta = await image.metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  if (width < 40 || height < 80) return null;

  const probe = await sharp(parsed.buffer, { failOn: "none" })
    .rotate()
    .greyscale()
    .resize({ width: PROBE_WIDTH, withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const rules = findHorizontalRuleYs(
    probe.data,
    probe.info.width,
    probe.info.height,
  );
  const bounds = firstProductBandBounds(
    rules,
    probe.info.height,
    probe.data,
    probe.info.width,
  );
  if (!bounds) return null;

  const scale = height / probe.info.height;
  const top = Math.max(0, Math.round(bounds.top * scale));
  const bottom = Math.min(height, Math.round(bounds.bottom * scale));
  const bandHeight = bottom - top;
  if (bandHeight < 12) return null;

  const cropped = await sharp(parsed.buffer, { failOn: "none" })
    .rotate()
    .extract({ left: 0, top, width, height: bandHeight })
    .jpeg({ quality: 92 })
    .toBuffer();

  return {
    dataUrl: `data:image/jpeg;base64,${cropped.toString("base64")}`,
    top,
    height: bandHeight,
  };
}
