import { test, expect } from "@playwright/test";
import {
  loginWithStore,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  useLocale,
} from "./helpers/provision";

type GlyphMeasure = {
  label: string;
  maxInkPctTile: number;
};

async function measureVisibleHubGlyphs(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const tiles = [...document.querySelectorAll(".home-hub-tile")].filter(
      (tile) => {
        const box = tile.getBoundingClientRect();
        return (
          tile.querySelector(".home-hub-glyph") &&
          box.width > 20 &&
          box.left >= -4 &&
          box.right <= vw + 4
        );
      },
    );
    return tiles.map((tile) => {
      const svg = tile.querySelector(".home-hub-glyph") as SVGSVGElement;
      const labelEl = tile.querySelector(".home-hub-label");
      const tileBox = tile.getBoundingClientRect();
      const svgBox = svg.getBoundingClientRect();
      const ink = svg.getBBox();
      const strokePad = 1.55 / 2;
      const maxInk = Math.max(ink.width, ink.height) + strokePad * 2;
      return {
        label: (labelEl?.textContent || "").trim(),
        maxInkPctTile:
          Math.round(((maxInk / 24) * svgBox.width * 1000) / tileBox.width) / 10,
      };
    });
  }) as Promise<GlyphMeasure[]>;
}

test("homepage hub glyph drawings occupy the same longest-side percent", async ({
  page,
  baseURL,
}) => {
  const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
  await useLocale(page, "en", baseURL!);
  await skipPwaInstallPrompt(page);
  await loginWithStore(page, user);
  await expect(page.locator(".home-hub-tile").first()).toBeVisible();

  const page1 = await measureVisibleHubGlyphs(page);
  const page2Button = page.getByRole("button", { name: "Page 2" });
  if (await page2Button.count()) {
    await page2Button.click();
  }
  const page2 = await measureVisibleHubGlyphs(page);
  const rows = [...page1, ...page2];
  expect(rows.length).toBeGreaterThan(3);

  const values = rows.map((row) => row.maxInkPctTile);
  const min = Math.min(...values);
  const max = Math.max(...values);
  expect(max - min, JSON.stringify(rows)).toBeLessThanOrEqual(1.6);
});

test("English Health books hub label stays on one line", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 844 });
  const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
  await useLocale(page, "en", baseURL!);
  await skipPwaInstallPrompt(page);
  await loginWithStore(page, user);
  await page.goto("/app/settings");
  await page.getByRole("switch", { name: "Health books" }).click();
  await expect(page.getByRole("switch", { name: "Health books" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page.goto("/app");
  await expect(page.locator(".home-hub-tile").first()).toBeVisible();

  const page2Button = page.getByRole("button", { name: "Page 2" });
  if (await page2Button.count()) {
    await page2Button.click();
  }

  const health = page.locator(".home-hub-label", { hasText: "Health books" });
  await expect(health).toBeVisible();
  const metrics = await health.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      height: el.getBoundingClientRect().height,
      lineHeight: parseFloat(style.lineHeight),
      whiteSpace: style.whiteSpace,
    };
  });
  expect(metrics.whiteSpace).toBe("nowrap");
  expect(metrics.height).toBeLessThan(metrics.lineHeight * 1.4);
});
