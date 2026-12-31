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
let teamGet: (request: Request) => Promise<Response>;
let teamPatch: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api", init),
  );
  const data = await response.json();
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
  ({ GET: teamGet, PATCH: teamPatch } = await import(
    "../src/app/api/team/users/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

async function seedOwnerAndMember() {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "disable_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const member = await seedUserWithAccess(db, client.id, store.id, "disable_member");
  await db.user.update({
    where: { id: member.id },
    data: { clientRole: "MEMBER" },
  });
  return { client, store, owner, member };
}

test("PATCH /api/team/users disables a member so they stay listed but cannot log in", async () => {
  const { member } = await seedOwnerAndMember();
  await loginAs("disable_owner");

  const disabled = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: member.id, active: false }),
  });
  assert.equal(disabled.response.status, 200, JSON.stringify(disabled.data));
  assert.equal(disabled.data.user.active, false);

  const listed = await jsonRequest(teamGet, { url: "http://localhost/api/team/users" });
  assert.equal(listed.response.status, 200);
  const row = (listed.data.users as { id: string; active: boolean }[]).find(
    (user) => user.id === member.id,
  );
  assert.ok(row);
  assert.equal(row.active, false);

  const loginDisabled = await loginUser("disable_member", "password123");
  assert.equal(loginDisabled.ok, false);
  if (!loginDisabled.ok) {
    assert.equal(loginDisabled.errorKey, "auth.accountDeactivated");
  }

  const enabled = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: member.id, active: true }),
  });
  assert.equal(enabled.response.status, 200, JSON.stringify(enabled.data));
  assert.equal(enabled.data.user.active, true);

  const loginEnabled = await loginUser("disable_member", "password123");
  assert.equal(loginEnabled.ok, true);
});

test("PATCH /api/team/users cannot disable the current user or the last owner", async () => {
  const { owner } = await seedOwnerAndMember();
  await loginAs("disable_owner");

  const self = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: owner.id, active: false }),
  });
  assert.equal(self.response.status, 400);
  assert.match(String(self.data.error), /cannot deactivate your own account/i);

  const stillActive = await db.user.findUniqueOrThrow({ where: { id: owner.id } });
  assert.equal(stillActive.active, true);
});

test("PATCH /api/team/users cannot disable the last remaining owner", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "solo_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const coOwner = await seedUserWithAccess(db, client.id, store.id, "other_owner");
  await db.user.update({
    where: { id: coOwner.id },
    data: { clientRole: "OWNER" },
  });

  await loginAs("solo_owner");
  const disabled = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: coOwner.id, active: false }),
  });
  assert.equal(disabled.response.status, 200, JSON.stringify(disabled.data));

  const last = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: owner.id, active: false }),
  });
  assert.equal(last.response.status, 400);
  const remaining = await db.user.findUniqueOrThrow({ where: { id: owner.id } });
  assert.equal(remaining.active, true);
});

test("store manager cannot disable a regulatory user", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const manager = await seedUserWithAccess(db, client.id, store.id, "store_mgr");
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  const inspector = await seedUserWithAccess(db, client.id, store.id, "insp_user");
  await db.user.update({
    where: { id: inspector.id },
    data: { clientRole: "REGULATORY" },
  });

  await loginAs("store_mgr");
  const disabled = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: inspector.id, active: false }),
  });
  assert.equal(disabled.response.status, 403);
  const stillActive = await db.user.findUniqueOrThrow({
    where: { id: inspector.id },
  });
  assert.equal(stillActive.active, true);
});

test("staff cannot disable a teammate", async () => {
  const { member } = await seedOwnerAndMember();
  const other = await seedUserWithAccess(
    db,
    member.clientId!,
    (await db.userStore.findFirstOrThrow({ where: { userId: member.id } })).storeId,
    "other_staff",
  );
  await db.user.update({
    where: { id: other.id },
    data: { clientRole: "MEMBER" },
  });
  await loginAs("disable_member");

  const disabled = await jsonRequest(teamPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId: other.id, active: false }),
  });
  assert.equal(disabled.response.status, 403);
});
