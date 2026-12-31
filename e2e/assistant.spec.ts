import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  createInventoryViaPage,
  createTeamUserViaPage,
  loginWithStore,
  logoutViaPage,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  uniqueUsername,
  useLocale,
  DEFAULT_PASSWORD,
} from "./helpers/provision";

const CHOSEN_PASSWORD = "password456";

async function completeRequiredPasswordChange(
  page: import("@playwright/test").Page,
) {
  if (!page.url().includes("/change-password")) return;
  await page.getByLabel("New password").fill(CHOSEN_PASSWORD);
  await page.getByLabel("Confirm password").fill(CHOSEN_PASSWORD);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/app/, { timeout: 15_000 });
}

test.describe("Expired Mustard", () => {
  test("owner opens the assistant and gets a store answer", async ({
    page,
    baseURL,
  }) => {
    const owner = await provisionBusinessOwner(baseURL!, { withProduct: true });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, owner);
    await createInventoryViaPage(page, {
      storeId: owner.storeId,
      barcode: owner.barcode,
      productId: owner.productId,
    });

    await page.goto("/app");
    await expect(page.getByRole("button", { name: "Expiry" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("button", { name: "Expired Mustard" })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 844 });
    const mustardLabel = page.locator(".home-hub-tile-label-wrap .home-hub-label");
    await expect(mustardLabel).toHaveText("Expired Mustard");
    const mustardMetrics = await mustardLabel.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        height: el.getBoundingClientRect().height,
        lineHeight: parseFloat(style.lineHeight),
        whiteSpace: style.whiteSpace,
      };
    });
    expect(mustardMetrics.whiteSpace).toBe("normal");
    expect(mustardMetrics.height).toBeGreaterThan(mustardMetrics.lineHeight * 1.4);
    await page.getByRole("button", { name: "Expired Mustard" }).click();
    await expect(page).toHaveURL(/\/app\/assistant/, { timeout: 15_000 });
    await assertNoNextJsOverlay(page);

    await page.getByPlaceholder("Ask a question").fill("What expires soon?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(owner.productName)).toBeVisible({
      timeout: 15_000,
    });

    await page.getByPlaceholder("Ask a question").fill("How do I mark a temperature?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/Temp/i)).toBeVisible({ timeout: 15_000 });
  });

  test("regulatory inspector does not get the assistant", async ({
    page,
    baseURL,
  }) => {
    const owner = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, owner);

    const username = uniqueUsername("ra");
    await createTeamUserViaPage(page, {
      username,
      storeIds: [owner.storeId],
      clientRole: "REGULATORY",
    });

    await logoutViaPage(page);
    await loginWithStore(page, {
      username,
      password: DEFAULT_PASSWORD,
      storeId: owner.storeId,
    });
    await completeRequiredPasswordChange(page);

    await page.goto("/app");
    await expect(page.getByRole("button", { name: "Regulatory" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("button", { name: "Expired Mustard" })).toHaveCount(
      0,
    );

    await page.goto(`/app/assistant?storeId=${owner.storeId}`);
    await expect(page).toHaveURL(/\/app\/?(\?|$)/, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/\/app\/assistant/);

    const chat = await page.evaluate(async (storeId) => {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ storeId, message: "hello" }),
      });
      return response.status;
    }, owner.storeId);
    expect(chat).toBe(403);

    await assertNoNextJsOverlay(page);
  });
});
