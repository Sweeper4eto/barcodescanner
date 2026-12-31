import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay, loginViaForm } from "./helpers/auth";
import {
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

test.describe("Team disable", () => {
  test("owner can disable a teammate, block login, then enable them again", async ({
    page,
    baseURL,
  }) => {
    const owner = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, owner);

    const username = uniqueUsername("dis");
    await createTeamUserViaPage(page, {
      username,
      storeIds: [owner.storeId],
      clientRole: "MEMBER",
    });

    await page.goto("/app/team");
    await expect(page.getByRole("heading", { name: "Team" })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: new RegExp(username) }).click();
    await expect(page.getByRole("button", { name: "Disable user" })).toBeVisible();
    await page.getByRole("button", { name: "Disable user" }).click();
    await expect(page.getByRole("heading", { name: "Disable user?" })).toBeVisible();
    await page.getByRole("button", { name: "Disable", exact: true }).click();
    await expect(page.getByText("User disabled")).toBeVisible();
    await expect(page.getByText("Inactive")).toBeVisible();
    await assertNoNextJsOverlay(page);

    await logoutViaPage(page);
    await loginViaForm(page, username, DEFAULT_PASSWORD);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText("Invalid username or password")).toBeVisible();

    const blocked = await page.evaluate(async (creds) => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds),
      });
      const body = await response.json();
      return { status: response.status, error: body.error as string };
    }, { username, password: DEFAULT_PASSWORD });
    expect(blocked.status).toBe(401);
    expect(blocked.error).toContain("disabled");

    await loginWithStore(page, owner);
    await page.goto("/app/team");
    await page.getByRole("button", { name: new RegExp(username) }).click();
    await expect(page.getByRole("button", { name: "Enable user" })).toBeVisible();
    await page.getByRole("button", { name: "Enable user" }).click();
    await expect(page.getByRole("heading", { name: "Enable user?" })).toBeVisible();
    await page.getByRole("button", { name: "Enable", exact: true }).click();
    await expect(page.getByText("User enabled")).toBeVisible();
    await expect(page.getByText("Inactive")).toHaveCount(0);

    await logoutViaPage(page);
    await loginWithStore(page, {
      username,
      password: DEFAULT_PASSWORD,
      storeId: owner.storeId,
    });
    await completeRequiredPasswordChange(page);
    await page.goto("/app");
    await expect(page.getByRole("button", { name: "Expiry" })).toBeVisible({
      timeout: 15_000,
    });
    await assertNoNextJsOverlay(page);
  });
});
