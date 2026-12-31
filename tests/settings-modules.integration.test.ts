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
let modulesGet: (request: Request) => Promise<Response>;
let modulesPatch: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/settings/modules", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: modulesGet, PATCH: modulesPatch } = await import(
    "../src/app/api/settings/modules/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("settings modules GET/PATCH per store for owner", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "mod_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("mod_owner", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const get = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${store.id}`,
  });
  assert.equal(get.response.status, 200);
  assert.equal(get.data.checklists, true);
  assert.equal(get.data.temperature, true);
  assert.equal(get.data.analytics, true);
  assert.equal(get.data.healthBooks, false);
  assert.equal(get.data.checklistsAccount, true);
  assert.equal(get.data.temperatureAccount, true);
  assert.equal(get.data.analyticsAccount, true);
  assert.equal(get.data.healthBooksAccount, false);
  assert.equal(get.data.healthBooksAny, false);
  assert.equal(get.data.ddd, false);
  assert.equal(get.data.dddAccount, false);
  assert.equal(get.data.moduleStores[0].ddd, true);
  assert.equal(get.data.moduleStores.length, 1);
  assert.equal(get.data.moduleStores[0].checklists, true);
  assert.equal(get.data.moduleStores[0].healthBooks, true);
  assert.equal(get.data.incoming, false);
  assert.equal(get.data.scheduleAccess, "private");
  assert.equal(get.data.scheduleSeeAllStores, false);
  assert.equal(get.data.scheduleDefaultOpenMin, 7 * 60);
  assert.equal(get.data.scheduleDefaultCloseMin, 22 * 60);
  assert.equal(get.data.scheduleHoursCustom, false);
  assert.ok(Array.isArray(get.data.scheduleHoursStores));

  const patch = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      scheduleAccess: "public",
      scheduleSeeAllStores: true,
      scheduleDefaultOpenMin: 8 * 60,
      scheduleDefaultCloseMin: 20 * 60,
      checklists: false,
      temperature: false,
      analytics: false,
    }),
  });
  assert.equal(patch.response.status, 200);
  assert.equal(patch.data.scheduleAccess, "public");
  assert.equal(patch.data.scheduleSeeAllStores, true);
  assert.equal(patch.data.scheduleDefaultOpenMin, 8 * 60);
  assert.equal(patch.data.scheduleDefaultCloseMin, 20 * 60);
  assert.equal(patch.data.scheduleOpenMin, 8 * 60);
  assert.equal(patch.data.scheduleCloseMin, 20 * 60);
  assert.equal(patch.data.checklists, false);
  assert.equal(patch.data.temperature, false);
  assert.equal(patch.data.analytics, false);
  assert.equal(patch.data.incoming, false);

  const custom = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      scheduleHoursStoreId: store.id,
      scheduleStoreOpenMin: 9 * 60,
      scheduleStoreCloseMin: 18 * 60,
    }),
  });
  assert.equal(custom.response.status, 200);
  assert.equal(custom.data.scheduleHoursCustom, true);
  assert.equal(custom.data.scheduleOpenMin, 9 * 60);
  assert.equal(custom.data.scheduleCloseMin, 18 * 60);
  assert.equal(custom.data.scheduleDefaultOpenMin, 8 * 60);

  const row = await db.store.findUnique({
    where: { id: store.id },
    select: {
      scheduleAccess: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      scheduleOpenMin: true,
      scheduleCloseMin: true,
    },
  });
  assert.equal(row?.scheduleAccess, "public");
  assert.equal(row?.moduleChecklists, false);
  assert.equal(row?.moduleTemperature, false);
  assert.equal(row?.moduleAnalytics, false);
  assert.equal(row?.scheduleOpenMin, 9 * 60);
  assert.equal(row?.scheduleCloseMin, 18 * 60);

  const scheduleLogs = await db.auditLog.findMany({
    where: { event: "schedule_settings_updated" },
    orderBy: { occurredAt: "asc" },
  });
  assert.equal(scheduleLogs.length, 2);
  assert.match(scheduleLogs[0]!.details, /access private → public/);
  assert.match(scheduleLogs[0]!.details, /see all stores no → yes/);
  assert.match(scheduleLogs[0]!.details, /default hours 07:00-22:00 → 08:00-20:00/);
  assert.match(scheduleLogs[1]!.details, /hours Store A default → 09:00-18:00/);

  const checklistsOnly = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, checklists: true }),
  });
  assert.equal(checklistsOnly.response.status, 200);
  const afterChecklists = await db.auditLog.count({
    where: { event: "schedule_settings_updated" },
  });
  assert.equal(afterChecklists, 2);
});

test("owner can turn a module off for one location and back on", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await seedUserWithAccess(db, client.id, storeA.id, "mod_owner2");
  await db.userStore.create({
    data: { userId: owner.id, storeId: storeB.id },
  });
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("mod_owner2", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const get = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${storeA.id}`,
  });
  assert.equal(get.response.status, 200);
  assert.equal(get.data.moduleStores.length, 2);
  assert.ok(get.data.moduleStores.every((row: { checklists: boolean }) => row.checklists));

  const offB = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      moduleStoreId: storeB.id,
      checklists: false,
      temperature: false,
      analytics: false,
    }),
  });
  assert.equal(offB.response.status, 200);
  assert.equal(offB.data.checklists, true);
  assert.equal(offB.data.checklistsAccount, true);
  const storeBRow = offB.data.moduleStores.find(
    (row: { id: string }) => row.id === storeB.id,
  );
  assert.equal(storeBRow.checklists, false);
  assert.equal(storeBRow.temperature, false);
  assert.equal(storeBRow.analytics, false);

  const getB = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${storeB.id}`,
  });
  assert.equal(getB.data.checklists, false);
  assert.equal(getB.data.temperature, false);
  assert.equal(getB.data.analytics, false);

  const { GET: checklistsGet } = await import("../src/app/api/checklists/route");
  const blocked = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${storeB.id}`,
  });
  assert.equal(blocked.response.status, 404);

  const allowed = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${storeA.id}`,
  });
  assert.equal(allowed.response.status, 200);

  const onB = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      moduleStoreId: storeB.id,
      checklists: true,
    }),
  });
  assert.equal(onB.response.status, 200);
  const getBOn = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${storeB.id}`,
  });
  assert.equal(getBOn.data.checklists, true);

  const accountOff = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      checklistsAccount: false,
    }),
  });
  assert.equal(accountOff.response.status, 200);
  assert.equal(accountOff.data.checklistsAccount, false);
  assert.equal(accountOff.data.checklists, false);
  const stillOnA = await db.store.findUnique({
    where: { id: storeA.id },
    select: { moduleChecklists: true },
  });
  assert.equal(stillOnA?.moduleChecklists, true);

  const accountOn = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      checklistsAccount: true,
    }),
  });
  assert.equal(accountOn.response.status, 200);
  assert.equal(accountOn.data.checklistsAccount, true);
  assert.equal(accountOn.data.checklists, true);
});

test("owner All toggle turns every location off and back on", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await seedUserWithAccess(db, client.id, storeA.id, "mod_owner3");
  await db.userStore.create({
    data: { userId: owner.id, storeId: storeB.id },
  });
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("mod_owner3", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const allOff = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, checklistsAll: false }),
  });
  assert.equal(allOff.response.status, 200);
  assert.equal(allOff.data.checklistsAccount, true);
  assert.ok(
    allOff.data.moduleStores.every(
      (row: { checklists: boolean }) => row.checklists === false,
    ),
  );

  const oneOn = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      moduleStoreId: storeA.id,
      checklists: true,
    }),
  });
  assert.equal(oneOn.response.status, 200);
  const storeARow = oneOn.data.moduleStores.find(
    (row: { id: string }) => row.id === storeA.id,
  );
  const storeBRow = oneOn.data.moduleStores.find(
    (row: { id: string }) => row.id === storeB.id,
  );
  assert.equal(storeARow.checklists, true);
  assert.equal(storeBRow.checklists, false);

  const lastOn = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      moduleStoreId: storeB.id,
      checklists: true,
    }),
  });
  assert.equal(lastOn.response.status, 200);
  assert.ok(
    lastOn.data.moduleStores.every(
      (row: { checklists: boolean }) => row.checklists === true,
    ),
  );

  const allOffAgain = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, checklistsAll: false }),
  });
  assert.equal(allOffAgain.response.status, 200);
  assert.ok(
    allOffAgain.data.moduleStores.every(
      (row: { checklists: boolean }) => row.checklists === false,
    ),
  );

  const allOn = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, checklistsAll: true }),
  });
  assert.equal(allOn.response.status, 200);
  assert.ok(
    allOn.data.moduleStores.every(
      (row: { checklists: boolean }) => row.checklists === true,
    ),
  );
});

test("owner can turn health books on for all locations and one location off", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await seedUserWithAccess(db, client.id, storeA.id, "mod_owner_hb");
  await db.userStore.create({
    data: { userId: owner.id, storeId: storeB.id },
  });
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("mod_owner_hb", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const before = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${storeA.id}`,
  });
  assert.equal(before.response.status, 200);
  assert.equal(before.data.healthBooksAccount, false);
  assert.equal(before.data.healthBooksAny, false);
  assert.equal(before.data.moduleStores.length, 2);
  assert.ok(
    before.data.moduleStores.every(
      (row: { healthBooks: boolean }) => row.healthBooks === true,
    ),
  );

  const on = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, healthBooksAccount: true }),
  });
  assert.equal(on.response.status, 200);
  assert.equal(on.data.healthBooksAccount, true);
  assert.equal(on.data.healthBooks, true);
  assert.equal(on.data.healthBooksAny, true);
  assert.ok(
    on.data.moduleStores.every(
      (row: { healthBooks: boolean }) => row.healthBooks === true,
    ),
  );

  const offB = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      moduleStoreId: storeB.id,
      healthBooks: false,
    }),
  });
  assert.equal(offB.response.status, 200);
  assert.equal(offB.data.healthBooksAccount, true);
  assert.equal(offB.data.healthBooksAny, true);
  const storeBRow = offB.data.moduleStores.find(
    (row: { id: string }) => row.id === storeB.id,
  );
  assert.equal(storeBRow.healthBooks, false);

  const allOff = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, healthBooksAll: false }),
  });
  assert.equal(allOff.response.status, 200);
  assert.equal(allOff.data.healthBooksAny, false);
  assert.ok(
    allOff.data.moduleStores.every(
      (row: { healthBooks: boolean }) => row.healthBooks === false,
    ),
  );

  const allOn = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: storeA.id, healthBooksAll: true }),
  });
  assert.equal(allOn.response.status, 200);
  assert.equal(allOn.data.healthBooksAny, true);
  assert.ok(
    allOn.data.moduleStores.every(
      (row: { healthBooks: boolean }) => row.healthBooks === true,
    ),
  );
});

test("incoming control stays off until the owner agrees to store receipt copies", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "mod_owner_in",
  );
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("mod_owner_in", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const before = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${store.id}`,
  });
  assert.equal(before.response.status, 200);
  assert.equal(before.data.incoming, false);

  const noConsent = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, incomingAccount: true }),
  });
  assert.equal(noConsent.response.status, 400);
  const stillOff = await db.client.findUnique({
    where: { id: client.id },
    select: { moduleIncoming: true, incomingConsentAt: true },
  });
  assert.equal(stillOff?.moduleIncoming, false);
  assert.equal(stillOff?.incomingConsentAt, null);

  const agreed = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      incomingAccount: true,
      incomingConsent: true,
    }),
  });
  assert.equal(agreed.response.status, 200);
  assert.equal(agreed.data.incoming, true);
  const stored = await db.client.findUnique({
    where: { id: client.id },
    select: { moduleIncoming: true, incomingConsentAt: true },
  });
  assert.equal(stored?.moduleIncoming, true);
  assert.ok(stored?.incomingConsentAt);

  const off = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, incomingAccount: false }),
  });
  assert.equal(off.response.status, 200);
  assert.equal(off.data.incoming, false);
});

test("store manager cannot turn incoming control on", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "mod_manager_in",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  const login = await loginUser("mod_manager_in", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const patch = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      incomingAccount: true,
      incomingConsent: true,
    }),
  });
  assert.equal(patch.response.status, 403);
});

test("store manager cannot change account module masters", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "mod_manager",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  const login = await loginUser("mod_manager", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const patch = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, checklistsAccount: false }),
  });
  assert.equal(patch.response.status, 403);

  const location = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      moduleStoreId: store.id,
      checklists: false,
    }),
  });
  assert.equal(location.response.status, 200);
  assert.equal(location.data.checklists, false);
  assert.equal(location.data.checklistsAccount, true);
});

test("settings modules PATCH forbidden for staff", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const member = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "mod_member",
  );
  await db.user.update({
    where: { id: member.id },
    data: { clientRole: "MEMBER" },
  });
  const login = await loginUser("mod_member", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const get = await jsonRequest(modulesGet, {
    url: `http://localhost/api/settings/modules?storeId=${store.id}`,
  });
  assert.equal(get.response.status, 200);

  const patch = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, checklists: false }),
  });
  assert.equal(patch.response.status, 403);
});
