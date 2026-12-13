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

  const patch = await jsonRequest(modulesPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      scheduleAccess: "public",
      checklists: false,
      temperature: false,
      analytics: false,
    }),
  });
  assert.equal(patch.response.status, 200);
  assert.equal(patch.data.scheduleAccess, "public");
  assert.equal(patch.data.checklists, false);
  assert.equal(patch.data.temperature, false);
  assert.equal(patch.data.analytics, false);
  assert.equal(patch.data.incoming, false);

  const row = await db.store.findUnique({
    where: { id: store.id },
    select: {
      scheduleAccess: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
    },
  });
  assert.equal(row?.scheduleAccess, "public");
  assert.equal(row?.moduleChecklists, false);
  assert.equal(row?.moduleTemperature, false);
  assert.equal(row?.moduleAnalytics, false);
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
