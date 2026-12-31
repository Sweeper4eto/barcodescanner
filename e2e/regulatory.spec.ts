import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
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

test.describe("Regulatory inspector", () => {
  test("owner creates a Regulatory user who only sees the inspector pack", async ({
    page,
    baseURL,
  }) => {
    const owner = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, owner);

    await page.goto("/app");
    await expect(page.getByRole("button", { name: "Regulatory" })).toHaveCount(0);
    const ownerPage2 = page.getByRole("button", { name: "Page 2" });
    if (await ownerPage2.count()) {
      await ownerPage2.click();
      await expect(page.getByRole("button", { name: "Regulatory" })).toHaveCount(
        0,
      );
    }
    await page.goto("/app/regulatory");
    await expect(page).toHaveURL(/\/app\/?$/, { timeout: 15_000 });

    const username = uniqueUsername("rg");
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
    await expect(page.getByRole("button", { name: "Expiry" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Team" })).toHaveCount(0);

    await page.getByRole("button", { name: "Regulatory" }).click();
    await expect(page).toHaveURL(/\/app\/regulatory/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "Regulatory", exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Temperatures")).toBeVisible();

    await page.goto(`/app/expiry?storeId=${owner.storeId}`);
    await expect(page).toHaveURL(/\/app\/?$/, { timeout: 15_000 });

    const inventory = await page.evaluate(async (storeId) => {
      const response = await fetch(
        `/api/inventory?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin" },
      );
      return response.status;
    }, owner.storeId);
    expect(inventory).toBe(401);

    await assertNoNextJsOverlay(page);
  });

  test("inspector can open pack entry details without edit actions", async ({
    page,
    baseURL,
  }) => {
    const owner = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, owner);

    const created = await page.request.post("/api/temperature", {
      data: {
        storeId: owner.storeId,
        title: "Inspector Fridge",
        kind: "fridge",
        note: "Probe on the top shelf",
      },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const createdBody = (await created.json()) as { point?: { id: string } };
    expect(createdBody.point?.id).toBeTruthy();
    const completed = await page.request.post(
      `/api/temperature/${createdBody.point!.id}/complete`,
      {
        data: {
          completed: true,
          celsius: 3.6,
          comment: "Door closed",
        },
      },
    );
    expect(completed.ok(), await completed.text()).toBeTruthy();

    const username = uniqueUsername("rd");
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

    await page.goto("/app/regulatory");
    await expect(
      page.getByRole("heading", { name: "Regulatory", exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await page
      .getByRole("button", { name: "Open details for Inspector Fridge" })
      .click();
    await expect(page.getByRole("heading", { name: "Inspector Fridge" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("Probe on the top shelf")).toBeVisible();
    await expect(page.getByText("3.6 °C", { exact: true })).toBeVisible();
    await expect(page.getByText("Door closed")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mark as checked" })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: "Close" }).click();
    await expect(
      page.getByRole("heading", { name: "Regulatory", exact: true }),
    ).toBeVisible();

    const inventory = await page.evaluate(async (storeId) => {
      const response = await fetch(
        `/api/inventory?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin" },
      );
      return response.status;
    }, owner.storeId);
    expect(inventory).toBe(401);

    await assertNoNextJsOverlay(page);
  });
});
