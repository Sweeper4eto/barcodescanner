import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import {
  cropFirstProductBand,
  findHorizontalRuleYs,
  firstProductBandBounds,
} from "../src/lib/document-first-row-band";

function grayPage(width: number, height: number, ruleYs: number[]): Uint8Array {
  const data = new Uint8Array(width * height);
  data.fill(230);
  for (const ruleY of ruleYs) {
    for (let y = ruleY; y < ruleY + 2; y += 1) {
      for (let x = 0; x < width; x += 1) data[y * width + x] = 40;
    }
  }
  return data;
}

describe("first product band", () => {
  it("finds the table header and the next product separator", () => {
    const width = 200;
    const height = 280;
    const gray = grayPage(width, height, [90, 128, 160]);
    const rules = findHorizontalRuleYs(gray, width, height);
    assert.deepEqual(rules, [91, 129, 161]);
    assert.deepEqual(firstProductBandBounds(rules, height, gray, width), {
      top: 85,
      bottom: 135,
    });
  });

  it("keeps the first product when it sits above the first line", () => {
    const width = 200;
    const height = 280;
    const gray = grayPage(width, height, [120, 160]);
    for (let y = 96; y < 114; y += 1) {
      for (let x = 30; x < 170; x += 3) gray[y * width + x] = 40;
    }
    const rules = findHorizontalRuleYs(gray, width, height);
    const bounds = firstProductBandBounds(rules, height, gray, width);
    assert.ok(bounds);
    assert.ok(bounds!.top <= 92, `top=${bounds!.top}`);
    assert.ok(bounds!.bottom >= 120, `bottom=${bounds!.bottom}`);
    assert.ok(bounds!.bottom < 150, `bottom=${bounds!.bottom}`);
  });

  it("returns null when the page has no separator lines", () => {
    const width = 200;
    const height = 280;
    const gray = grayPage(width, height, []);
    assert.equal(findHorizontalRuleYs(gray, width, height).length, 0);
    assert.equal(firstProductBandBounds([], height), null);
  });

  it("crops only the first product band", async () => {
    const width = 240;
    const height = 400;
    const pixels = Buffer.alloc(width * height * 3, 230);
    for (const ruleY of [120, 168, 210]) {
      for (let y = ruleY; y < ruleY + 3; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const i = (y * width + x) * 3;
          pixels[i] = 30;
          pixels[i + 1] = 30;
          pixels[i + 2] = 30;
        }
      }
    }
    const jpeg = await sharp(pixels, {
      raw: { width, height, channels: 3 },
    })
      .jpeg()
      .toBuffer();
    const cropped = await cropFirstProductBand(
      `data:image/jpeg;base64,${jpeg.toString("base64")}`,
    );
    assert.ok(cropped);
    assert.ok(cropped!.top >= 100, `top=${cropped!.top}`);
    assert.ok(cropped!.top <= 125, `top=${cropped!.top}`);
    assert.ok(
      cropped!.top + cropped!.height <= 185,
      `end=${cropped!.top + cropped!.height}`,
    );
    assert.ok(cropped!.height >= 30, `height=${cropped!.height}`);
  });
});
