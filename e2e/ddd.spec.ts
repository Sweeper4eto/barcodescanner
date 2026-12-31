import { test, expect } from "@playwright/test";
import {
  loginWithStore,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  useLocale,
} from "./helpers/provision";
import { documentPhotoJpeg } from "./helpers/document-photo";

test.describe("DDD", () => {
  test("owner turns DDD on, adds the next visit, uploads protocols, and marks it passed", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await expect(page.getByRole("button", { name: "DDD" })).toHaveCount(0);

    await page.goto("/app/settings");
    await expect(page.getByRole("switch", { name: "DDD" })).toBeVisible();
    await page.getByRole("switch", { name: "DDD" }).click();
    await expect(page.getByRole("switch", { name: "DDD" })).toHaveAttribute(
      "aria-checked",
      "true",
    );

    await page.goto("/app");
    await page.getByRole("button", { name: "Page 2" }).click();
    await expect(page.getByRole("button", { name: "DDD" })).toBeVisible();
    await page.getByRole("button", { name: "DDD" }).click();
    await expect(page).toHaveURL(/\/app\/ddd/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "DDD", exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByText("No DDD visits yet. Use Add to add the next treatment."),
    ).toBeVisible();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "Next DDD" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Mark as passed" }),
    ).toBeDisabled();

    const dateField = page.getByLabel("Selected Date");
    await dateField.click();
    for (const digit of "20122026") {
      await dateField.press(digit);
    }
    await page.getByLabel("Description").fill("Kitchen treatment");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();

    await page.getByRole("button", { name: "Add photo" }).click();
    await page.getByRole("button", { name: "Upload" }).click();
    const jpeg = await documentPhotoJpeg();
    await page.locator('input[type="file"][multiple]').setInputFiles([
      {
        name: "protocol-a.jpg",
        mimeType: "image/jpeg",
        buffer: jpeg,
      },
      {
        name: "protocol-b.jpg",
        mimeType: "image/jpeg",
        buffer: jpeg,
      },
    ]);
    await expect(page.getByRole("button", { name: "Remove photo" })).toHaveCount(
      2,
      { timeout: 15_000 },
    );
    await expect(
      page.getByRole("button", { name: "Mark as passed" }),
    ).toBeEnabled();

    await page.getByRole("button", { name: "Mark as passed" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "DDD", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Kitchen treatment")).toBeVisible();
    await expect(page.locator('[data-ddd-icon="passed"]')).toBeVisible();
    await expect(page.getByText("Passed")).toBeVisible();
    await expect(page.getByText("2 photos")).toBeVisible();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "Next DDD" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.locator('[data-ddd-icon="upcoming"]')).toBeVisible();
    await expect(page.locator('[data-ddd-icon="passed"]')).toBeVisible();
    const icons = page.locator("[data-ddd-icon]");
    await expect(icons.nth(0)).toHaveAttribute("data-ddd-icon", "upcoming");
    await expect(icons.nth(1)).toHaveAttribute("data-ddd-icon", "passed");
  });
});
