import test from "node:test";
import assert from "node:assert/strict";
import { t, monthName, apiT } from "../src/i18n";

test("t resolves nested keys with interpolation", () => {
  assert.equal(t("app.greeting", { username: "alice" }), "Hello,\nalice");
  assert.equal(t("admin.storesCount", { stores: 2, users: 3 }), "2 locations · 3 users");
});

test("t resolves Bulgarian strings", () => {
  assert.equal(t("app.greeting", { username: "иван" }, "bg"), "Здравей,\nиван");
  assert.equal(t("auth.login", undefined, "bg"), "Вход");
});

test("document bulk date copy names the action and confirms the result", () => {
  assert.equal(t("addDocument.bulkSetDate"), "Shared expiry");
  assert.equal(t("addDocument.bulkSetDate", undefined, "bg"), "Общ срок");
  assert.equal(t("addDocument.bulkSetDateConfirm"), "Set on all");
  assert.equal(
    t("addDocument.bulkSetDateConfirm", undefined, "bg"),
    "Сложи на всички",
  );
  assert.equal(
    t("addDocument.bulkSetDateDone", { date: "10/01/2027", count: 2 }),
    "Date 10/01/2027 was set on 2 items.",
  );
  assert.equal(
    t("addDocument.bulkSetDateDone", { date: "10.01.2027", count: 2 }, "bg"),
    "Датата 10.01.2027 е сложена на 2 стоки.",
  );
  assert.equal(
    t("addDocument.bulkSetDateDoneOne", { date: "10.01.2027" }, "bg"),
    "Датата 10.01.2027 е сложена на стоката.",
  );
});

test("team disable copy is available in English and Bulgarian", () => {
  assert.equal(t("team.disableUser"), "Disable user");
  assert.equal(t("team.enableUser"), "Enable user");
  assert.equal(t("team.disableUser", undefined, "bg"), "Деактивирай потребител");
  assert.equal(t("team.enableUser", undefined, "bg"), "Активирай потребител");
  assert.equal(
    t("team.confirmDisableMessage", { username: "mira" }),
    "mira will stay on the team, but they cannot log in until you enable them again.",
  );
});

test("t falls back to key for unknown paths", () => {
  assert.equal(t("missing.key" as "common.appName"), "missing.key");
});

test("monthName returns English month names", () => {
  assert.equal(monthName(1), "January");
  assert.equal(monthName(12), "December");
});

test("monthName returns Bulgarian month names", () => {
  assert.equal(monthName(1, "bg"), "януари");
  assert.equal(monthName(12, "bg"), "декември");
});

test("apiT uses Accept-Language when locale is registered", () => {
  const request = new Request("http://localhost", {
    headers: { "accept-language": "en-US,en;q=0.9" },
  });
  assert.equal(apiT(request, "auth.login"), "Log in");
});

test("apiT uses locale cookie for mobile client", () => {
  const request = new Request("http://localhost", {
    headers: { cookie: "expire365-locale=bg" },
  });
  assert.equal(apiT(request, "auth.login"), "Вход");
});

test("apiT still reads a saved magazin-locale cookie", () => {
  const request = new Request("http://localhost", {
    headers: { cookie: "magazin-locale=bg" },
  });
  assert.equal(apiT(request, "auth.login"), "Вход");
});
