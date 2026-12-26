import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  loginWithStore,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  useLocale,
} from "./helpers/provision";

test.describe("Scroll more fade", () => {
  test("hub screens fade while more content remains, expiry footer screens do not", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto("/app/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.getByTestId("scroll-more-fade")).toBeVisible();

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect(page.getByTestId("scroll-more-fade")).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 520 });
    await page.goto("/app/add-product");
    await expect(
      page.getByRole("heading", { name: "New product" }),
    ).toBeVisible({ timeout: 15000 });
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const doc = document.documentElement;
          return (
            Math.max(doc.scrollHeight, document.body.scrollHeight) -
            window.scrollY -
            window.innerHeight
          );
        }),
      )
      .toBeGreaterThan(8);
    await expect(page.getByTestId("scroll-more-fade")).toHaveCount(0);
    await assertNoNextJsOverlay(page);
  });
});
