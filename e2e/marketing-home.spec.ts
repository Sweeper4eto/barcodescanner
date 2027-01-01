import { test, expect } from "@playwright/test";

test.describe("Marketing homepage", () => {
  test("lists HACCP records and newer store modules", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("home-haccp")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /HACCP records for inspections|НАССР записи за проверки/,
      }),
    ).toBeVisible();
    await expect(page.getByText(/Temperature log|Температурен дневник/)).toBeVisible();
    await expect(page.getByText(/Health books|Здравни книжки/)).toBeVisible();
    await expect(page.getByText(/Incoming control|Входящ контрол/)).toBeVisible();
    await expect(page.getByText(/Inspector pack|Пакет за инспектор/)).toBeVisible();
    await expect(page.getByText(/AI assistant|AI асистент/)).toBeVisible();
    await expect(page.getByText(/Shift schedule|График/)).toBeVisible();
    await expect(
      page.getByText(/Does it keep HACCP records\?|Води ли НАССР записи\?/),
    ).toBeVisible();
  });
});
