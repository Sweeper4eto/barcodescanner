import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import { clearMockCookie, setMockSession } from "./helpers/mock-cookies";
import {
  migrateTestDb,
  resetTestDb,
  seedAdmin,
  seedClientWithStore,
  seedUserWithAccess,
  setupTestEnv,
} from "./helpers/db";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let chatPost: (request: Request) => Promise<Response>;
let inventoryPost: (request: Request) => Promise<Response>;
let inventoryPatch: (request: Request) => Promise<Response>;
let resolveAssistantAccess: typeof import("../src/lib/assistant-access").resolveAssistantAccess;
let loadAssistantOverview: typeof import("../src/lib/assistant-data").loadAssistantOverview;
let readAssistantSection: typeof import("../src/lib/assistant-data").readAssistantSection;
let assistantCalendarToday: typeof import("../src/lib/assistant-data").assistantCalendarToday;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/assistant/chat", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function loginAs(username: string) {
  const login = await loginUser(username, "password123");
  assert.equal(login.ok, true);
  if (!login.ok) throw new Error("login failed");
  await setMockSession(login.token);
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ POST: chatPost } = await import("../src/app/api/assistant/chat/route"));
  ({ POST: inventoryPost, PATCH: inventoryPatch } = await import(
    "../src/app/api/inventory/route"
  ));
  ({ resolveAssistantAccess } = await import("../src/lib/assistant-access"));
  ({ loadAssistantOverview, readAssistantSection, assistantCalendarToday } =
    await import("../src/lib/assistant-data"));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("assistant chat requires a session", async () => {
  const { response } = await jsonRequest(chatPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: "x", message: "hello" }),
  });
  assert.equal(response.status, 401);
});

test("owner assistant can read expiry and explain a screen", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "asst_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const product = await db.product.create({
    data: {
      barcode: "3800111122223",
      name: "Assistant Milk",
      nameFolded: "assistant milk",
    },
  });
  await loginAs("asst_owner");
  const created = await jsonRequest(inventoryPost, {
    url: "http://localhost/api/inventory",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      productId: product.id,
      barcode: product.barcode,
      quantity: 4,
      expiryDate: new Date(Date.now() + 3 * 86400000).toISOString(),
    }),
  });
  assert.equal(created.response.status, 201);

  const fact = await jsonRequest(chatPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      message: "What expires soon?",
    }),
  });
  assert.equal(fact.response.status, 200);
  assert.match(String(fact.data.reply), /Assistant Milk/);

  const how = await jsonRequest(chatPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      message: "How do I mark a temperature?",
    }),
  });
  assert.equal(how.response.status, 200);
  assert.match(String(how.data.reply), /Temp/i);

  const access = await resolveAssistantAccess(store.id);
  const overview = await loadAssistantOverview(access);
  assert.equal(overview.today, assistantCalendarToday());
  assert.equal(overview.timeZone, "Europe/Sofia");
  assert.equal(overview.expiry?.soon[0]?.name, "Assistant Milk");
  assert.equal(typeof overview.expiry?.soon[0]?.daysLeft, "number");
  assert.equal(overview.support.phone, "+359 887 628 654");
  assert.equal(access.sections.includes("notifications"), true);
  assert.equal(access.sections.includes("settings"), true);
  assert.equal(typeof overview.notifications?.earlyDays, "number");
  assert.equal(typeof overview.settings?.checklists, "boolean");

  const alerts = await jsonRequest(chatPost, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "expire365-locale=bg",
    },
    body: JSON.stringify({
      storeId: store.id,
      message: "колко дни преди срока са известията",
    }),
  });
  assert.equal(alerts.response.status, 200);
  assert.match(String(alerts.data.reply), /Известия/);
  assert.match(
    String(alerts.data.reply),
    new RegExp(`${overview.notifications?.earlyDays} дни`),
  );
});

test("staff can read alerts and cannot read settings", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const staff = await seedUserWithAccess(db, client.id, store.id, "asst_alerts");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });
  await loginAs("asst_alerts");
  const access = await resolveAssistantAccess(store.id);
  assert.equal(access.sections.includes("notifications"), true);
  assert.equal(access.sections.includes("support"), true);
  assert.equal(access.sections.includes("settings"), false);
  assert.equal(access.sections.includes("billing"), false);
  const notifications = (await readAssistantSection(access, {
    section: "notifications",
  })) as { earlyDays?: number; screenBg?: string };
  assert.equal(typeof notifications.earlyDays, "number");
  assert.equal(notifications.screenBg, "Известия");
  const settings = await readAssistantSection(access, { section: "settings" });
  assert.deepEqual(settings, { error: "not_allowed", section: "settings" });
});

test("owner assistant answers support phone and top write-off from Statistics", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "asst_waste");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const milk = await db.product.create({
    data: {
      barcode: "3800111122299",
      name: "Waste Milk",
      nameFolded: "waste milk",
    },
  });
  const bread = await db.product.create({
    data: {
      barcode: "3800111122288",
      name: "Waste Bread",
      nameFolded: "waste bread",
    },
  });
  await loginAs("asst_waste");
  const milkCreated = await jsonRequest(inventoryPost, {
    url: "http://localhost/api/inventory",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      productId: milk.id,
      barcode: milk.barcode,
      quantity: 6,
      expiryDate: new Date(Date.now() + 2 * 86400000).toISOString(),
    }),
  });
  const breadCreated = await jsonRequest(inventoryPost, {
    url: "http://localhost/api/inventory",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      productId: bread.id,
      barcode: bread.barcode,
      quantity: 2,
      expiryDate: new Date(Date.now() + 4 * 86400000).toISOString(),
    }),
  });
  assert.equal(milkCreated.response.status, 201);
  assert.equal(breadCreated.response.status, 201);

  const milkRemoved = await jsonRequest(inventoryPatch, {
    url: "http://localhost/api/inventory",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: milkCreated.data.entry.id,
      storeId: store.id,
      writeOffQuantity: 6,
    }),
  });
  const breadRemoved = await jsonRequest(inventoryPatch, {
    url: "http://localhost/api/inventory",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: breadCreated.data.entry.id,
      storeId: store.id,
      writeOffQuantity: 2,
    }),
  });
  assert.equal(milkRemoved.response.status, 200);
  assert.equal(breadRemoved.response.status, 200);

  const access = await resolveAssistantAccess(store.id);
  const overview = await loadAssistantOverview(access);
  assert.equal(overview.writeOffs?.top[0]?.name, "Waste Milk");
  assert.equal(overview.writeOffs?.top[0]?.writeOffQty, 6);
  assert.equal(overview.writeOffs?.screenBg, "Статистика");

  const phone = await jsonRequest(chatPost, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "expire365-locale=bg",
    },
    body: JSON.stringify({
      storeId: store.id,
      message: "дай ми телефона на поддръжката",
    }),
  });
  assert.equal(phone.response.status, 200);
  assert.match(String(phone.data.reply), /\+359 887 628 654/);
  assert.doesNotMatch(String(phone.data.reply), /няма телефон|не разполага/i);

  const waste = await jsonRequest(chatPost, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: "expire365-locale=bg",
    },
    body: JSON.stringify({
      storeId: store.id,
      message: "кое бракуваме най-много",
    }),
  });
  assert.equal(waste.response.status, 200);
  assert.match(String(waste.data.reply), /Waste Milk/);
  assert.match(String(waste.data.reply), /Статистика/);
  assert.doesNotMatch(String(waste.data.reply), /секцията бракувани|главното меню/i);
});

test("staff cannot read another store and regulatory cannot use the assistant", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const other = await db.store.create({
    data: { name: "Other", clientId: client.id, monthlyFee: 20 },
  });
  const staff = await seedUserWithAccess(db, client.id, store.id, "asst_staff");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });
  await loginAs("asst_staff");
  const denied = await jsonRequest(chatPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: other.id, message: "hello" }),
  });
  assert.equal(denied.response.status, 403);

  const inspector = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "asst_reg",
  );
  await db.user.update({
    where: { id: inspector.id },
    data: { clientRole: "REGULATORY" },
  });
  await loginAs("asst_reg");
  const deniedInspector = await jsonRequest(chatPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      message: "What can you read?",
    }),
  });
  assert.equal(deniedInspector.response.status, 403);
});

test("assistant is unavailable without the free Gemini key", async () => {
  const prevMock = process.env.ASSISTANT_MOCK;
  const prevFree = process.env.GEMINI_API_KEY;
  const prevPaid = process.env.GEMINI_API_KEY_PAID;
  process.env.ASSISTANT_MOCK = "0";
  delete process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY_PAID = "paid-only-key";
  try {
    const client = await seedClientWithStore(db);
    const store = client.stores[0]!;
    await seedUserWithAccess(db, client.id, store.id, "asst_free");
    await db.user.update({
      where: { username: "asst_free" },
      data: { clientRole: "OWNER" },
    });
    await loginAs("asst_free");
    const { response, data } = await jsonRequest(chatPost, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: store.id, message: "hello" }),
    });
    assert.equal(response.status, 503);
    assert.match(String(data.error), /Expired Mustard is not available at the moment/i);

    const bg = await jsonRequest(chatPost, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: "expire365-locale=bg",
      },
      body: JSON.stringify({ storeId: store.id, message: "здравей" }),
    });
    assert.equal(bg.response.status, 503);
    assert.match(String(bg.data.error), /Изтекла горчица не е налична в момента/);
  } finally {
    if (prevMock === undefined) delete process.env.ASSISTANT_MOCK;
    else process.env.ASSISTANT_MOCK = prevMock;
    if (prevFree === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevFree;
    if (prevPaid === undefined) delete process.env.GEMINI_API_KEY_PAID;
    else process.env.GEMINI_API_KEY_PAID = prevPaid;
    process.env.ASSISTANT_MOCK = "1";
  }
});
