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
