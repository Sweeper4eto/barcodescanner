import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  clearMockCookie,
  setMockSession,
} from "./helpers/mock-cookies";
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
let modulesPatch: (request: Request) => Promise<Response>;
let settingsGet: (request: Request) => Promise<Response>;
let settingsPatch: (request: Request) => Promise<Response>;
let listPeopleForNotify: typeof import("../src/lib/health-book-notify").listHealthBookPeopleForNotify;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/push/notification-settings", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function enableHealthBooks(storeId: string) {
  const patch = await jsonRequest(modulesPatch, {
    url: "http://localhost/api/settings/modules",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId, healthBooksAccount: true }),
  });
  assert.equal(patch.response.status, 200);
}

const expiryPayload = {
  earlyEnabled: true,
  earlyDays: 14,
  urgentEnabled: true,
  urgentDays: 3,
  schedule: "daily" as const,
  time1: "09:00",
  time2: "18:00",
  minIntervalHours: 24,
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  timezone: "Europe/Sofia",
  storeIds: null,
};

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ PATCH: modulesPatch } = await import(
    "../src/app/api/settings/modules/route"
  ));
  ({ GET: settingsGet, PATCH: settingsPatch } = await import(
    "../src/app/api/push/notification-settings/route"
  ));
  ({ listHealthBookPeopleForNotify: listPeopleForNotify } = await import(
    "../src/lib/health-book-notify"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("health book reminder settings stay hidden until the module is on", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_n_owner0");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("hb_n_owner0", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const hidden = await jsonRequest(settingsGet);
  assert.equal(hidden.response.status, 200);
  assert.equal(hidden.data.settings.healthBooksAvailable, false);

  await enableHealthBooks(store.id);
  const shown = await jsonRequest(settingsGet);
  assert.equal(shown.data.settings.healthBooksAvailable, true);
  assert.equal(shown.data.settings.healthBookDays, 14);
});

test("staff never see health book reminder settings", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_n_owner1");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const staff = await seedUserWithAccess(db, client.id, store.id, "hb_n_staff1");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });

  const ownerLogin = await loginUser("hb_n_owner1", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableHealthBooks(store.id);

  const staffLogin = await loginUser("hb_n_staff1", "password123");
  assert.ok(staffLogin.ok);
  await setMockSession(staffLogin.token);
  const staffGet = await jsonRequest(settingsGet);
  assert.equal(staffGet.data.settings.healthBooksAvailable, false);

  const staffPatch = await jsonRequest(settingsPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...expiryPayload,
      healthBookEnabled: true,
      healthBookDays: 30,
      healthBookTime: "10:00",
    }),
  });
  assert.equal(staffPatch.response.status, 200);
  const staffRow = await db.user.findUniqueOrThrow({ where: { id: staff.id } });
  assert.equal(staffRow.healthBookNotifyDays, 14);
});

test("owner can save health book reminder days", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_n_owner2");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("hb_n_owner2", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  await enableHealthBooks(store.id);

  const saved = await jsonRequest(settingsPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...expiryPayload,
      healthBookEnabled: true,
      healthBookDays: 21,
      healthBookTime: "08:00",
    }),
  });
  assert.equal(saved.response.status, 200);
  assert.equal(saved.data.settings.healthBookDays, 21);
  assert.equal(saved.data.settings.healthBookTime, "08:00");
});

test("manager sees health book reminder settings when their store has the module", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_n_owner_mgr");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "hb_n_mgr_ui",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });

  const ownerLogin = await loginUser("hb_n_owner_mgr", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableHealthBooks(store.id);

  const managerLogin = await loginUser("hb_n_mgr_ui", "password123");
  assert.ok(managerLogin.ok);
  await setMockSession(managerLogin.token);
  const managerGet = await jsonRequest(settingsGet);
  assert.equal(managerGet.response.status, 200);
  assert.equal(managerGet.data.settings.healthBooksAvailable, true);
});

test("manager notify list only includes people from managed stores", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await seedUserWithAccess(db, client.id, storeA.id, "hb_n_owner3");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  await db.userStore.create({
    data: { userId: owner.id, storeId: storeB.id },
  });
  const manager = await seedUserWithAccess(
    db,
    client.id,
    storeA.id,
    "hb_n_mgr3",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });

  const ownerLogin = await loginUser("hb_n_owner3", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableHealthBooks(storeA.id);
  const enableB = await jsonRequest(modulesPatch, {
    url: "http://localhost/api/settings/modules",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeB.id, healthBooks: true }),
  });
  assert.equal(enableB.response.status, 200);

  await db.healthBookPerson.create({
    data: {
      clientId: client.id,
      firstName: "Store A Person",
      expiresOn: "2027-01-10",
      storeLinks: { create: { storeId: storeA.id } },
    },
  });
  await db.healthBookPerson.create({
    data: {
      clientId: client.id,
      firstName: "Store B Person",
      expiresOn: "2027-01-11",
      storeLinks: { create: { storeId: storeB.id } },
    },
  });

  const ownerPeople = await listPeopleForNotify({
    userId: owner.id,
    clientId: client.id,
    clientRole: "OWNER",
    now: new Date("2026-12-26T10:00:00Z"),
  });
  assert.deepEqual(
    ownerPeople.map((person) => person.name).sort(),
    ["Store A Person", "Store B Person"],
  );

  const managerPeople = await listPeopleForNotify({
    userId: manager.id,
    clientId: client.id,
    clientRole: "STORE_MANAGER",
    now: new Date("2026-12-26T10:00:00Z"),
  });
  assert.deepEqual(
    managerPeople.map((person) => person.name),
    ["Store A Person"],
  );
});
