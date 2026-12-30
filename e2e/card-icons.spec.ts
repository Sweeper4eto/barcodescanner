import { test, expect } from "@playwright/test";
import {
  loginWithStore,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  useLocale,
} from "./helpers/provision";

type IconMeasure = {
  tile: number;
  draw: number;
  drawPct: number;
  inkPct: number;
};

async function measureCardIcons(
  page: import("@playwright/test").Page,
): Promise<IconMeasure[]> {
  return page.evaluate(() => {
    function screenInk(svg: SVGSVGElement) {
      const shapes = [
        ...svg.querySelectorAll(
          "path,rect,circle,line,polyline,polygon,ellipse,text",
        ),
      ];
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const shape of shapes) {
        let box: DOMRect;
        try {
          box = (shape as SVGGraphicsElement).getBBox();
        } catch {
          continue;
        }
        const ctm = (shape as SVGGraphicsElement).getScreenCTM();
        if (!ctm) continue;
        const stroke =
          Number.parseFloat(getComputedStyle(shape).strokeWidth || "0") || 0;
        const stroked =
          stroke > 0 && getComputedStyle(shape).stroke !== "none";
        const pad = stroked ? stroke / 2 : 0;
        const corners = [
          [box.x - pad, box.y - pad],
          [box.x + box.width + pad, box.y - pad],
          [box.x - pad, box.y + box.height + pad],
          [box.x + box.width + pad, box.y + box.height + pad],
        ];
        for (const [x, y] of corners) {
          const pt = new DOMPoint(x, y).matrixTransform(ctm);
          minX = Math.min(minX, pt.x);
          minY = Math.min(minY, pt.y);
          maxX = Math.max(maxX, pt.x);
          maxY = Math.max(maxY, pt.y);
        }
      }
      if (!Number.isFinite(minX)) return 0;
      return Math.max(maxX - minX, maxY - minY);
    }

    const tiles = [...document.querySelectorAll("[data-card-icon]")].filter(
      (el) => {
        const box = el.getBoundingClientRect();
        return box.width > 20 && box.bottom > 0 && box.top < window.innerHeight;
      },
    );
    return tiles.slice(0, 8).map((tile) => {
      const tileBox = tile.getBoundingClientRect();
      const svg = tile.querySelector("svg");
      const drawBox = (svg ?? tile).getBoundingClientRect();
      const ink = svg ? screenInk(svg) : 0;
      return {
        tile: Math.round(tileBox.width * 10) / 10,
        draw: Math.round(drawBox.width * 10) / 10,
        drawPct: Math.round((drawBox.width / tileBox.width) * 1000) / 10,
        inkPct: Math.round((ink / tileBox.width) * 1000) / 10,
      };
    });
  });
}

function expectSharedCardIcons(rows: IconMeasure[]) {
  expect(rows.length).toBeGreaterThan(0);
  for (const row of rows) {
    expect(row.tile).toBeGreaterThan(46);
    expect(row.tile).toBeLessThan(50);
    expect(row.drawPct).toBeGreaterThan(78);
    expect(row.drawPct).toBeLessThan(86);
    expect(row.inkPct).toBeGreaterThan(58);
    expect(row.inkPct).toBeLessThan(70);
  }
  const ink = rows.map((row) => row.inkPct);
  expect(Math.max(...ink) - Math.min(...ink)).toBeLessThanOrEqual(4);
}

test("expiry and settings card icons use the shared 82% drawing", async ({
  page,
  baseURL,
}) => {
  const user = await provisionBusinessOwner(baseURL!);
  await useLocale(page, "en", baseURL!);
  await skipPwaInstallPrompt(page);
  await loginWithStore(page, user);

  await page.goto("/app/expiry");
  await expect(page.locator("[data-card-icon]").first()).toBeVisible({
    timeout: 20_000,
  });
  expectSharedCardIcons(await measureCardIcons(page));

  await page.goto("/app/settings");
  await page.getByRole("switch", { name: "Health books" }).click();
  await expect(
    page.getByRole("switch", { name: "Health books" }),
  ).toHaveAttribute("aria-checked", "true");
  await page.evaluate(() => {
    document
      .querySelector("[data-active-module]")
      ?.scrollIntoView({ block: "center" });
  });
  await expect(page.locator("[data-card-icon]").first()).toBeVisible();
  expectSharedCardIcons(await measureCardIcons(page));
});
