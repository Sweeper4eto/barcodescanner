import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
import { loginWithStore, provisionBusinessOwner } from "./helpers/provision";

test.describe("Task types", () => {
  test("owner can create a typed task and filter the list", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await loginWithStore(page, user);

    await page.goto(`/app/checklists?storeId=${user.storeId}`);
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Filter by period" })).toContainText(
      "All",
    );
    await expect(page.getByRole("button", { name: "Filter by type" })).toContainText(
      "All types",
    );
    await page.getByRole("button", { name: "Filter by type" }).click();
    await expect(page.getByRole("option", { name: "Personal hygiene" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Store hygiene" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Training" })).toBeVisible();
    await page.getByRole("option", { name: "All types" }).click();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await page.getByRole("textbox", { name: "Task", exact: true }).fill("Wash hands");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Type", exact: true }).click();
    await page.getByRole("option", { name: "Personal hygiene" }).click();
    await page.getByRole("button", { name: "Save" }).click();

    const card = page.getByRole("button", { name: "Open task" });
    await expect(card.getByText("Wash hands")).toBeVisible();
    await expect(card.getByText("Personal hygiene")).toBeVisible();
    const tile = card.locator("[data-checklist-kind='personal_hygiene']");
    await expect(tile).toBeVisible();
    await expect(tile).toHaveClass(/text-cyan-300/);

    await page.getByRole("button", { name: "Filter by type" }).click();
    await page.getByRole("option", { name: "General" }).click();
    await expect(page.getByText("No matches.")).toBeVisible();

    await page.getByRole("button", { name: "Filter by type" }).click();
    await page.getByRole("option", { name: "Personal hygiene" }).click();
    await expect(card.getByText("Wash hands")).toBeVisible();
    await expect(card.getByText("Personal hygiene")).toBeVisible();
    await assertNoNextJsOverlay(page);
  });

  test("owner can save a template and create another task from it", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await loginWithStore(page, user);

    await page.goto(`/app/checklists?storeId=${user.storeId}`);
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Template" })).toBeVisible();
    await page.getByRole("textbox", { name: "Task", exact: true }).fill("Wash hands");
    await page.getByRole("button", { name: "Type", exact: true }).click();
    await page.getByRole("option", { name: "Personal hygiene" }).click();
    await page.getByRole("checkbox", { name: "Save as template" }).check();
    await page.getByRole("button", { name: "Save" }).click();

    const firstCard = page.getByRole("button", { name: "Open task" }).first();
    await expect(firstCard.getByText("Wash hands")).toBeVisible();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await page.getByRole("button", { name: "Template" }).click();
    await page.getByRole("option", { name: "Wash hands" }).click();
    await expect(page.getByRole("textbox", { name: "Task", exact: true })).toHaveValue(
      "Wash hands",
    );
    await expect(page.getByRole("button", { name: "Type", exact: true })).toContainText(
      "Personal hygiene",
    );
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("button", { name: "Open task" })).toHaveCount(2);
    await expect(page.getByText("Wash hands")).toHaveCount(2);
    await assertNoNextJsOverlay(page);
  });

  test("owner can create a once training task with a trainer", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await loginWithStore(page, user);

    await page.goto(`/app/checklists?storeId=${user.storeId}`);
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
    await page.getByRole("button", { name: "Filter by period" }).click();
    await expect(page.getByRole("option", { name: "On a date" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Once" })).toBeVisible();
    await page.getByRole("option", { name: "All" }).click();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await page.getByRole("textbox", { name: "Task", exact: true }).fill("Safety briefing");
    await page.getByRole("button", { name: "Type", exact: true }).click();
    await page.getByRole("option", { name: "Training" }).click();
    await expect(page.getByRole("textbox", { name: "Trainer" })).toBeVisible();
    await page.getByRole("textbox", { name: "Trainer" }).fill("External coach");
    await page.getByRole("button", { name: "Repeat" }).click();
    await page.getByRole("option", { name: "On a date" }).click();
    const today = new Date().toLocaleDateString("en-CA", {
      timeZone: "Europe/Sofia",
    });
    await page.locator('input[type="date"]').fill(today);
    await page.getByRole("button", { name: "Save" }).click();

    const card = page.getByRole("button", { name: "Open task" });
    await expect(card.getByText("Safety briefing")).toBeVisible();
    await expect(card.getByText("Training")).toBeVisible();
    await expect(card.getByText("Trainer: External coach")).toBeVisible();

    await page.getByRole("button", { name: "Filter by period" }).click();
    await page.getByRole("option", { name: "Daily" }).click();
    await expect(page.getByText("No matches.")).toBeVisible();
    await page.getByRole("button", { name: "Filter by period" }).click();
    await page.getByRole("option", { name: "On a date" }).click();
    await expect(card.getByText("Safety briefing")).toBeVisible();
    await assertNoNextJsOverlay(page);
  });

  test("owner can create a once task with no date", async ({ page, baseURL }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await loginWithStore(page, user);

    await page.goto(`/app/checklists?storeId=${user.storeId}`);
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await page.getByRole("textbox", { name: "Task", exact: true }).fill("Read the rules");
    await page.getByRole("button", { name: "Repeat" }).click();
    await expect(page.getByRole("option", { name: "On a date" })).toBeVisible();
    await page.getByRole("option", { name: "Once" }).click();
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    await expect(page.getByText("Complete once, on any day.")).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();

    const card = page.getByRole("button", { name: "Open task" });
    await expect(card.getByText("Read the rules")).toBeVisible();
    await expect(card.getByText("Once")).toBeVisible();
    await page.getByRole("button", { name: "Filter by period" }).click();
    await page.getByRole("option", { name: "On a date" }).click();
    await expect(page.getByText("No matches.")).toBeVisible();
    await page.getByRole("button", { name: "Filter by period" }).click();
    await page.getByRole("option", { name: "Once" }).click();
    await expect(card.getByText("Read the rules")).toBeVisible();
    await assertNoNextJsOverlay(page);
  });
});
