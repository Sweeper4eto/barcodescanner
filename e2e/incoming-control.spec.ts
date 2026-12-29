import { test, expect, type Page } from "@playwright/test";
import assert from "node:assert/strict";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  futureExpiryIso,
  loginWithStore,
  openExpiryShowingAll,
  provisionBusinessOwner,
  scanKnownProductToExpiry,
  skipPwaInstallPrompt,
  uniqueBarcode,
  useLocale,
} from "./helpers/provision";
import { documentPhotoJpeg } from "./helpers/document-photo";

function ymd(days: number) {
  return futureExpiryIso(days).slice(0, 10);
}

async function stubParse(
  page: Page,
  rows: {
    name: string;
    barcode?: string | null;
    expiryYmd?: string | null;
    quantity?: number;
  }[],
) {
  await page.route("**/api/documents/parse", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: rows.map((row) => ({
          name: row.name,
          barcode: row.barcode ?? null,
          articul: null,
          expiryYmd: row.expiryYmd ?? null,
          quantity: row.quantity ?? 1,
          productId: null,
          matchSource: null,
        })),
      }),
    }),
  );
}

async function enableIncoming(page: Page) {
  await page.goto("/app/settings");
  const incoming = page.getByRole("switch", { name: "Incoming control" });
  await incoming.click();
  await page.getByRole("button", { name: "I agree" }).click();
  await expect(incoming).toHaveAttribute("aria-checked", "true");
}

async function importDelivery(page: Page, storeId: string, name: string, barcode: string) {
  await stubParse(page, [
    { name, barcode, quantity: 2, expiryYmd: ymd(12) },
  ]);
  await page.goto(`/app/add-document?storeId=${storeId}`);
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.setInputFiles('input[type="file"][multiple]', {
    name: "delivery.jpg",
    mimeType: "image/jpeg",
    buffer: await documentPhotoJpeg(),
  });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Review items" })).toBeVisible();
  await page.getByRole("button", { name: "Add items" }).click();
  await expect(
    page.getByRole("heading", { name: "Import complete" }),
  ).toBeVisible();
}

test.describe("Incoming control journal", () => {
  test.describe.configure({ timeout: 90_000 });

  test("import keeps the page, lists it by day, and links the expiry item", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    const productName = `In Milk ${Date.now().toString(36).slice(-4)}`;
    const barcode = uniqueBarcode();

    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);
    await enableIncoming(page);

    await page.goto("/app");
    await expect(page.getByRole("heading", { name: /Hello,/ })).toBeVisible();
    await page.getByRole("button", { name: "Page 2" }).click();
    await expect(page.getByRole("button", { name: "Incoming" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Journal" })).toHaveCount(0);

    await importDelivery(page, user.storeId, productName, barcode);

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();
    const journalTicket = page.getByRole("button", { name: /Added by/ });
    await expect(journalTicket).toBeVisible({ timeout: 20_000 });
    const ticketBox = await journalTicket.boundingBox();
    assert(ticketBox);
    await page.mouse.move(ticketBox.x + 12, ticketBox.y + 12);
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
    await expect(page.getByRole("heading", { name: "Selected: 1" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await journalTicket.click();
    await expect(page.getByText(/^Added by /)).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Supplier", exact: true }),
    ).toHaveValue("Демо Доставчик ООД", { timeout: 15_000 });
    await expect(
      page.getByRole("button", { name: "Open document" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Open document" }).click();
    await expect(page.getByRole("button", { name: "Close" }).last()).toBeVisible();
    await page.getByRole("button", { name: "Close" }).last().click();
    await page.getByRole("button", { name: "Document type" }).click();
    await expect(page.getByRole("listbox", { name: "Document type" })).toBeVisible();
    await page.getByRole("option", { name: "Goods receipt" }).click();
    await page.getByLabel("Comment").fill("Crate dented");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Changes saved.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await expect(page.getByLabel("Comment")).toHaveValue("Crate dented");
    await page.getByRole("button", { name: "Close" }).click();

    await openExpiryShowingAll(page, user.storeId);
    await page
      .getByRole("article")
      .filter({ hasText: productName })
      .getByRole("button", { name: "View item details" })
      .click();
    await expect(
      page.getByRole("button", { name: "Incoming control" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Incoming control" }).click();
    await expect(
      page.getByRole("heading", { name: "Incoming documents" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Added by/ }).click();
    await expect(page.getByText(/^Added by /)).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();
    await page
      .locator("div.fixed.inset-0")
      .filter({ has: page.getByRole("heading", { name: "Incoming documents" }) })
      .getByRole("button", { name: "Back" })
      .click();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page
      .getByRole("article")
      .filter({ hasText: productName })
      .getByRole("button", { name: "Remove" })
      .click();
    await page
      .getByRole("dialog", { name: "Remove from expiry?" })
      .getByRole("button", { name: "Remove", exact: true })
      .click();
    await expect(
      page.getByRole("article").filter({ hasText: productName }),
    ).toHaveCount(0);

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible({
      timeout: 20_000,
    });
    await assertNoNextJsOverlay(page);
  });

  test("manual barcode add has no Incoming control button", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!);
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);
    await enableIncoming(page);
    await scanKnownProductToExpiry(
      page,
      user.storeId,
      user.barcode,
      user.productName,
    );
    await openExpiryShowingAll(page, user.storeId);
    await page
      .getByRole("article")
      .filter({ hasText: user.productName })
      .getByRole("button", { name: "View item details" })
      .click();
    await expect(
      page.getByRole("button", { name: "Incoming control" }),
    ).toHaveCount(0);
    await assertNoNextJsOverlay(page);
  });

  test("manual add stores a document for the selected day without an expiry item", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);
    await enableIncoming(page);

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Add document" })).toBeVisible();
    await expect(page.getByRole("status", { name: "Loading..." })).toHaveCount(0, {
      timeout: 15_000,
    });
    await page.getByRole("button", { name: "Previous week" }).click();
    await expect(page.getByText("No documents for this day.")).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole("button", { name: "Add document" }).click();
    await expect(
      page.getByRole("heading", { name: "Add document" }),
    ).toBeVisible();
    await page.locator('input[accept*="image/jpeg"]').setInputFiles({
      name: "manual-receipt.jpg",
      mimeType: "image/jpeg",
      buffer: await documentPhotoJpeg(),
    });
    const next = page.getByRole("button", { name: "Next", exact: true });
    await expect(next).toBeVisible({ timeout: 15_000 });
    await next.click();

    await expect(page.getByText(/^Added by /)).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Products from this page")).toHaveCount(0);
    await expect(
      page.getByRole("textbox", { name: "Supplier", exact: true }),
    ).toHaveValue("Демо Доставчик ООД", { timeout: 15_000 });
    await expect(
      page.getByRole("button", { name: "Open document" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible();

    await page.getByRole("button", { name: "Next week" }).click();
    await expect(page.getByText("No documents for this day.")).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("textbox", { name: "Supplier, document, or product" }).fill(
      "Демо Доставчик",
    );
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /Added by/ }).click();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(
      page.getByRole("dialog", { name: "Delete document?" }),
    ).toBeVisible();
    await page
      .getByRole("dialog", { name: "Delete document?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByText("No matching documents.")).toBeVisible({
      timeout: 15_000,
    });

    await page.goto("/app/team/activity");
    await expect(page.getByRole("heading", { name: "Activity log" })).toBeVisible();
    await page.getByRole("button", { name: "Event type" }).click();
    await page.getByRole("option", { name: "Incoming control" }).click();
    await expect(page.getByText("Incoming document removed")).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("Incoming document added")).toBeVisible();
    await page.getByRole("button", { name: "Revert" }).click();
    await expect(
      page.getByRole("dialog", { name: "Revert this action?" }),
    ).toBeVisible();
    await page
      .getByRole("dialog", { name: "Revert this action?" })
      .getByRole("button", { name: "Revert" })
      .click();
    await expect(page.getByText("Action reverted.")).toBeVisible({
      timeout: 15_000,
    });

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await page.getByRole("textbox", { name: "Supplier, document, or product" }).fill(
      "Демо Доставчик",
    );
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible({
      timeout: 15_000,
    });

    await openExpiryShowingAll(page, user.storeId);
    await expect(page.getByRole("article")).toHaveCount(0);
    await assertNoNextJsOverlay(page);
  });
});
