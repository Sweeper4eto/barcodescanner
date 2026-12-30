import { test, expect, type Page } from "@playwright/test";
import assert from "node:assert/strict";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  createTeamUserViaPage,
  DEFAULT_PASSWORD,
  futureExpiryIso,
  loginWithStore,
  logoutViaPage,
  openExpiryShowingAll,
  provisionBusinessOwner,
  scanKnownProductToExpiry,
  skipPwaInstallPrompt,
  uniqueBarcode,
  uniqueUsername,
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
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await page.getByRole("button", { name: "Document type" }).click();
    await expect(page.getByRole("listbox", { name: "Document type" })).toBeVisible();
    await page.getByRole("option", { name: "Goods receipt" }).click();
    await page.getByLabel("Comment").fill("Crate dented");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByLabel("Comment")).toHaveCount(0);
    await journalTicket.click();
    await expect(page.getByLabel("Comment")).toHaveValue("Crate dented");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await page.getByRole("button", { name: "Cancel" }).click();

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
    const productDocCard = page
      .locator("article")
      .filter({ hasText: /Added by/ });
    await expect(productDocCard).toBeVisible();
    await expect(productDocCard.locator("img, span").first()).toBeVisible();
    await expect(productDocCard.getByText(/\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\.\d{1,2}\.\d{4}/)).toBeVisible();
    await page.getByRole("button", { name: /Added by/ }).click();
    await expect(page.getByText(/^Added by /)).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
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
    await page.getByRole("button", { name: "Cancel" }).click();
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

  test("week stays centered and selected document photos download", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);
    await enableIncoming(page);

    const added = await page.evaluate(async (storeId) => {
      const tinyJpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQECAwQF";
      const listed = await fetch(
        `/api/incoming?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const listData = (await listed.json().catch(() => ({}))) as {
        todayYmd?: string;
      };
      const date = listData.todayYmd;
      if (!date) return { ok: false, ids: [] as string[] };
      const ids: string[] = [];
      for (const label of ["First receipt", "Second receipt"]) {
        const response = await fetch("/api/incoming", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeId,
            date,
            pages: [{ dataUrl: tinyJpeg, label }],
          }),
        });
        const data = (await response.json().catch(() => ({}))) as {
          documents?: Array<{ id: string }>;
        };
        if (!response.ok || !data.documents?.[0]?.id) {
          return { ok: false, ids };
        }
        ids.push(data.documents[0].id);
      }
      return { ok: true, ids };
    }, user.storeId);
    assert.equal(added.ok, true);
    assert.equal(added.ids.length, 2);

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Added by/ })).toHaveCount(2, {
      timeout: 15_000,
    });

    const calendar = page.getByRole("button", { name: "Pick a day" });
    const disk = page.getByRole("button", {
      name: "Select documents to download",
    });
    const prev = page.getByRole("button", { name: "Previous week" });
    const next = page.getByRole("button", { name: "Next week" });
    const calendarBox = await calendar.boundingBox();
    const diskBox = await disk.boundingBox();
    const nextBox = await next.boundingBox();
    const prevBox = await prev.boundingBox();
    assert(calendarBox && diskBox && nextBox && prevBox);
    assert.ok(calendarBox.y + calendarBox.height <= nextBox.y + 2);
    assert.ok(diskBox.y + diskBox.height <= nextBox.y + 2);
    assert.ok(calendarBox.x < diskBox.x);
    const weekLabel = page.locator("p").filter({ hasText: / – / }).first();
    const weekBox = await weekLabel.boundingBox();
    assert(weekBox);
    const mid = (prevBox.x + prevBox.width + nextBox.x) / 2;
    assert.ok(Math.abs(weekBox.x + weekBox.width / 2 - mid) < 24);

    await disk.click();
    await expect(page.getByRole("heading", { name: "Selected: 0" })).toBeVisible();
    await page.getByRole("button", { name: /Added by/ }).nth(0).click();
    await page.getByRole("button", { name: /Added by/ }).nth(1).click();
    await expect(page.getByRole("heading", { name: "Selected: 2" })).toBeVisible();
    const zipDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download document photo" }).click();
    const zip = await zipDownload;
    assert.match(zip.suggestedFilename(), /\.zip$/i);
    await expect(
      page.getByText("Document photo saved. Open Downloads to find it."),
    ).toBeVisible();

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();

    const ticket = page.getByRole("button", { name: /Added by/ }).first();
    const ticketBox = await ticket.boundingBox();
    assert(ticketBox);
    await page.mouse.move(ticketBox.x + 12, ticketBox.y + 12);
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
    await expect(page.getByRole("heading", { name: "Selected: 1" })).toBeVisible();
    const photoDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download document photo" }).click();
    const photo = await photoDownload;
    assert.match(photo.suggestedFilename(), /\.(jpe?g|png|webp)$/i);
    await assertNoNextJsOverlay(page);
  });

  test("staff can add incoming documents but cannot delete them", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);
    await enableIncoming(page);

    const staffUsername = uniqueUsername("in");
    await createTeamUserViaPage(page, {
      username: staffUsername,
      storeIds: [user.storeId],
      clientRole: "MEMBER",
    });
    await logoutViaPage(page);
    await loginWithStore(page, {
      username: staffUsername,
      password: DEFAULT_PASSWORD,
      storeId: user.storeId,
    });
    await expect(
      page.getByRole("heading", { name: "Choose a new password" }),
    ).toBeVisible();
    await page.getByLabel("New password").fill("password1234");
    await page.getByLabel("Confirm password").fill("password1234");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page).toHaveURL(/\/app/);

    await page.goto(`/app/incoming?storeId=${user.storeId}`);
    await expect(
      page.getByRole("heading", { name: "Incoming control" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Add document" })).toBeVisible();
    await expect(page.getByRole("status", { name: "Loading..." })).toHaveCount(
      0,
      { timeout: 15_000 },
    );

    const added = await page.evaluate(async (storeId) => {
      const tinyJpeg =
        "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQECAwQF";
      const listed = await fetch(
        `/api/incoming?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      const listData = (await listed.json().catch(() => ({}))) as {
        todayYmd?: string;
      };
      const date = listData.todayYmd;
      if (!date) {
        return { ok: false, status: listed.status, id: null };
      }
      const response = await fetch("/api/incoming", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          date,
          pages: [{ dataUrl: tinyJpeg, label: "Staff receipt" }],
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        documents?: Array<{ id: string }>;
      };
      return {
        ok: response.ok,
        status: response.status,
        id: data.documents?.[0]?.id ?? null,
      };
    }, user.storeId);
    assert.equal(added.ok, true, `staff add failed (${added.status})`);
    assert.ok(added.id);

    await page.reload();
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /Added by/ }).click();
    await expect(page.getByText(/^Added by /)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);

    const forbidden = await page.evaluate(
      async ({ storeId, documentId }) => {
        const response = await fetch(
          `/api/incoming/${encodeURIComponent(documentId)}?storeId=${encodeURIComponent(storeId)}`,
          { method: "DELETE", credentials: "same-origin" },
        );
        return response.status;
      },
      { storeId: user.storeId, documentId: added.id },
    );
    assert.equal(forbidden, 403);

    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("button", { name: /Added by/ })).toBeVisible();

    const staffTicket = page.getByRole("button", { name: /Added by/ });
    const staffBox = await staffTicket.boundingBox();
    assert(staffBox);
    await page.mouse.move(staffBox.x + 12, staffBox.y + 12);
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
    await expect(page.getByRole("heading", { name: "Selected: 1" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
    const staffDownload = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download document photo" }).click();
    const staffFile = await staffDownload;
    assert.match(staffFile.suggestedFilename(), /\.(jpe?g|png|webp)$/i);
    await assertNoNextJsOverlay(page);
  });
});
