import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  loginWithStore,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  useLocale,
} from "./helpers/provision";

test.describe("Incoming control consent", () => {
  test("owner must agree before Incoming control turns on", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await page.goto("/app/settings");
    const incoming = page.getByRole("switch", { name: "Incoming control" });
    await expect(incoming).toBeVisible();
    await expect(incoming).toHaveAttribute("aria-checked", "false");
    await expect(incoming).toBeEnabled();

    await incoming.click();
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Copies of goods receipts will be stored on our server. You need to agree to turn Incoming control on.",
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "I agree" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Refuse" })).toBeVisible();
    await expect(incoming).toHaveAttribute("aria-checked", "false");

    await page.getByRole("button", { name: "Refuse" }).click();
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toHaveCount(0);
    await expect(incoming).toHaveAttribute("aria-checked", "false");

    await incoming.click();
    await page.getByRole("button", { name: "I agree" }).click();
    await expect(incoming).toHaveAttribute("aria-checked", "true");
    await expect(page.locator('[data-active-module="incoming"]')).toBeVisible();

    await incoming.click();
    await expect(incoming).toHaveAttribute("aria-checked", "false");
    await expect(page.locator('[data-active-module="incoming"]')).toHaveCount(0);
    await incoming.click();
    await expect(
      page.getByRole("button", { name: "I agree" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Refuse" }).click();
    await expect(incoming).toHaveAttribute("aria-checked", "false");
    await assertNoNextJsOverlay(page);
  });
});
