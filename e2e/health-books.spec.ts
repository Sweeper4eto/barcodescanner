import { test, expect } from "@playwright/test";
import { assertNoNextJsOverlay } from "./helpers/auth";
import {
  createTeamUserViaPage,
  DEFAULT_PASSWORD,
  loginWithStore,
  logoutViaPage,
  provisionBusinessOwner,
  skipPwaInstallPrompt,
  uniqueUsername,
  useLocale,
} from "./helpers/provision";

test.describe("Health books", () => {
  test("owner turns the module on, sees the icon, and can add a person", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await expect(page.getByRole("button", { name: "Health books" })).toHaveCount(
      0,
    );

    await page.goto("/app/settings");
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toBeVisible();
    await page.getByRole("switch", { name: "Health books" }).click();
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toHaveAttribute("aria-checked", "true");
    await page.goto("/app");
    await page.getByRole("button", { name: "Page 2" }).click();
    await expect(page.getByRole("button", { name: "Health books" })).toBeVisible();

    await page.getByRole("button", { name: "Health books" }).click();
    await expect(
      page.getByRole("heading", { name: "Health books" }),
    ).toBeVisible();
    await expect(
      page.getByText("No health books yet. Use Add to add a team member or an employee without an account."),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(
      page.getByRole("heading", { name: "Add health book" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Person" })).toBeVisible();
    await page.getByRole("button", { name: "Person" }).click();
    await expect(
      page.getByRole("option", { name: "Employee without an account" }),
    ).toBeVisible();
    await page.getByRole("option", { name: "Employee without an account" }).click();
    await expect(page.getByLabel("Last name")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Cancel" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await page.getByLabel("Name").fill("Petya Georgieva");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await expect(page.getByLabel("Selected Date")).toBeVisible();
    await expect(page.getByRole("button", { name: "Month" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Year" })).toBeVisible();
    await expect(page.locator('input[type="date"]')).toHaveCount(0);
    const dateField = page.getByLabel("Selected Date");
    await dateField.click();
    for (const digit of "15062027") {
      await dateField.press(digit);
    }
    const clearBtn = page.getByRole("button", { name: "Clear" });
    await expect(clearBtn).toBeVisible();
    const clearLayout = await page.evaluate(() => {
      const dialog = document.querySelector("[role=dialog] > div");
      const scroller = dialog?.querySelector(".overflow-y-auto");
      const clear = [...document.querySelectorAll("button")].find(
        (button) => button.textContent?.trim() === "Clear",
      );
      if (!(scroller instanceof HTMLElement) || !clear) return null;
      const scrollerBox = scroller.getBoundingClientRect();
      const clearBox = clear.getBoundingClientRect();
      return {
        scrollbarWidth: getComputedStyle(scroller).scrollbarWidth,
        gapToScrollerRight: scrollerBox.right - clearBox.right,
      };
    });
    expect(clearLayout).toEqual({
      scrollbarWidth: "none",
      gapToScrollerRight: expect.any(Number),
    });
    expect(clearLayout!.gapToScrollerRight).toBeGreaterThanOrEqual(4);
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Save" }).click();
    const card = page.getByRole("button", { name: "Petya Georgieva" });
    await expect(card).toBeVisible();
    await expect(card.locator("[data-health-book-icon]")).toBeVisible();
    await expect(card.locator("[data-health-book-icon] svg")).toBeVisible();
    await expect(card.getByText(user.storeName)).toBeVisible();
    await expect(card.getByText("Valid until")).toBeVisible();
    await expect(card.getByText("15/06/2027")).toBeVisible();
    await expect(card.getByText("days")).toBeVisible();
    await card.click();
    await expect(
      page.getByRole("heading", { name: "Edit health book" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    await page.getByLabel("Name").fill("Petya Georgieva Edited");
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(
      page.getByRole("heading", { name: "Add health book" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Person" }).click();
    await page.getByRole("option", { name: user.username }).click();
    await expect(page.getByLabel("Name")).toHaveValue(user.username);
    await page.getByLabel("Name").fill("Team Person Edited");
    await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
    const teamDate = page.getByLabel("Selected Date");
    await teamDate.click();
    for (const digit of "20072027") {
      await teamDate.press(digit);
    }
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(
      page.getByRole("button", { name: "Team Person Edited" }),
    ).toBeVisible();
    await assertNoNextJsOverlay(page);
  });

  test("typing Name keeps the field visible when the keyboard shrinks the screen", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await page.goto("/app/settings");
    await page.getByRole("switch", { name: "Health books" }).click();
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toHaveAttribute("aria-checked", "true");

    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto("/app/health-books");
    await page.getByRole("button", { name: "+ Add" }).click();
    await expect(
      page.getByRole("heading", { name: "Add health book" }),
    ).toBeVisible();

    const nameField = page.getByLabel("Name");
    await nameField.click();
    await nameField.fill("Visible Name");

    await page.evaluate(() => {
      const viewport = window.visualViewport;
      if (!viewport) throw new Error("visualViewport missing");
      Object.defineProperty(viewport, "height", {
        configurable: true,
        get: () => 340,
      });
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        get: () => 0,
      });
      viewport.dispatchEvent(new Event("resize"));
    });

    await expect
      .poll(async () => {
        const box = await nameField.boundingBox();
        if (!box) return false;
        return box.y >= 0 && box.y + box.height <= 340;
      })
      .toBe(true);
    await expect(nameField).toBeFocused();
    await expect(nameField).toHaveValue("Visible Name");
    await assertNoNextJsOverlay(page);
  });

  test("long list fades at the bottom until scrolled to the end", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await page.goto("/app/settings");
    await page.getByRole("switch", { name: "Health books" }).click();
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toHaveAttribute("aria-checked", "true");

    await expect
      .poll(async () => (await page.request.get("/api/health-books")).ok())
      .toBeTruthy();
    const list = await page.request.get("/api/health-books");
    const data = (await list.json()) as {
      stores: Array<{ id: string }>;
    };
    const storeIds = data.stores.map((store) => store.id);
    expect(storeIds.length).toBeGreaterThan(0);
    for (let index = 1; index <= 14; index += 1) {
      await expect
        .poll(async () => {
          const created = await page.request.post("/api/health-books", {
            data: {
              name: `Scroll Person ${String(index).padStart(2, "0")}`,
              expiresOn: "2027-06-15",
              storeIds,
            },
          });
          return created.ok();
        })
        .toBeTruthy();
    }

    await page.setViewportSize({ width: 390, height: 700 });
    const heading = page.getByRole("heading", { name: "Health books" });
    await page.goto("/app/health-books");
    try {
      await expect(heading).toBeVisible({ timeout: 8000 });
    } catch {
      await page.reload();
      await expect(heading).toBeVisible({ timeout: 15000 });
    }
    await expect(page.getByRole("button", { name: "Scroll Person 01" })).toBeVisible();
    await expect(page.getByTestId("scroll-more-fade")).toBeVisible();

    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect(page.getByTestId("scroll-more-fade")).toHaveCount(0);
    await assertNoNextJsOverlay(page);
  });

  test("health book reminder settings show for owners when the module is on", async ({
    page,
    baseURL,
  }) => {
    const user = await provisionBusinessOwner(baseURL!, { withProduct: false });
    await useLocale(page, "en", baseURL!);
    await skipPwaInstallPrompt(page);
    await loginWithStore(page, user);

    await page.goto("/app/settings/notifications");
    await expect(
      page.getByRole("heading", { name: "Expiry alerts", exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("switch", { name: "Health books" })).toHaveCount(
      0,
    );

    await page.goto("/app/settings");
    await page.getByRole("switch", { name: "Health books" }).click();
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toHaveAttribute("aria-checked", "true");

    await page.goto("/app/settings/notifications");
    await expect(
      page.getByRole("switch", { name: "Health books" }),
    ).toBeVisible({ timeout: 15000 });
    await page.getByLabel("days").nth(2).fill("21");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Settings saved.")).toBeVisible();

    const staffUsername = uniqueUsername("st");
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
    await page.goto("/app/settings/notifications");
    await expect(
      page.getByRole("heading", { name: "Expiry alerts", exact: true }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole("switch", { name: "Health books" })).toHaveCount(
      0,
    );
    await assertNoNextJsOverlay(page);
  });
});
