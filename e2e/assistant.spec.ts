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

test.describe("AI assistant", () => {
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
    await expect(page.getByRole("button", { name: "AI assistant" })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 844 });
    const assistantTile = page.getByRole("button", { name: "AI assistant" });
    const assistantLabel = assistantTile.locator(".home-hub-label");
    await expect(assistantLabel).toHaveText("AI assistant");
    const assistantMetrics = await assistantLabel.evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        height: el.getBoundingClientRect().height,
        lineHeight: parseFloat(style.lineHeight),
        whiteSpace: style.whiteSpace,
      };
    });
    expect(assistantMetrics.whiteSpace).toBe("nowrap");
    expect(assistantMetrics.height).toBeLessThan(assistantMetrics.lineHeight * 1.4);
    await assistantTile.click();
    await expect(page).toHaveURL(/\/app\/assistant/, { timeout: 15_000 });
    await assertNoNextJsOverlay(page);

    const composer = page.getByTestId("assistant-composer");
    const question = page.getByPlaceholder("Ask a question");
    await question.fill(
      "Line one of a longer question\nLine two of a longer question\nLine three of a longer question\nLine four of a longer question",
    );
    await expect(page.getByRole("button", { name: "Send" })).toBeInViewport();
    const composerBox = await composer.boundingBox();
    const questionBox = await question.boundingBox();
    expect(composerBox).toBeTruthy();
    expect(questionBox).toBeTruthy();
    expect(questionBox!.height).toBeGreaterThan(80);
    expect(composerBox!.y + composerBox!.height).toBeLessThanOrEqual(844);
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      845,
    );

    await question.fill("What expires soon?");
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
    await expect(page.getByRole("button", { name: "AI assistant" })).toHaveCount(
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
