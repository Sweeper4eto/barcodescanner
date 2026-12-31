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

const TINY_JPEG =
  "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let modulesPatch: (request: Request) => Promise<Response>;
let dddGet: (request: Request) => Promise<Response>;
let dddPost: (request: Request) => Promise<Response>;
let dddPatch: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let dddDelete: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/ddd", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function jsonRequestWithId(
  handler: (
    request: Request,
    context: { params: Promise<{ id: string }> },
  ) => Promise<Response>,
  id: string,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? `http://localhost/api/ddd/${id}`, init),
    { params: Promise.resolve({ id }) },
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function enableDdd(storeId: string) {
  const patch = await jsonRequest(modulesPatch, {
    url: "http://localhost/api/settings/modules",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId, dddAccount: true }),
  });
  assert.equal(patch.response.status, 200);
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ PATCH: modulesPatch } = await import(
    "../src/app/api/settings/modules/route"
  ));
  ({ GET: dddGet, POST: dddPost } = await import("../src/app/api/ddd/route"));
  ({ PATCH: dddPatch, DELETE: dddDelete } = await import(
    "../src/app/api/ddd/[id]/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("DDD stays hidden until the account master is on", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "ddd_owner0");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner One" },
  });
  const login = await loginUser("ddd_owner0", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const blocked = await jsonRequest(dddGet, {
    url: `http://localhost/api/ddd?storeId=${store.id}`,
  });
  assert.equal(blocked.response.status, 404);
});

test("staff cannot open DDD", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "ddd_owner1");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const staff = await seedUserWithAccess(db, client.id, store.id, "ddd_staff1");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });
  const ownerLogin = await loginUser("ddd_owner1", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableDdd(store.id);

  const staffLogin = await loginUser("ddd_staff1", "password123");
  assert.ok(staffLogin.ok);
  await setMockSession(staffLogin.token);
  const blocked = await jsonRequest(dddGet, {
    url: `http://localhost/api/ddd?storeId=${store.id}`,
  });
  assert.equal(blocked.response.status, 403);
});

test("add creates one upcoming visit, mark passed needs photos, list sorts newest first", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "ddd_owner2");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("ddd_owner2", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  await enableDdd(store.id);

  const empty = await jsonRequest(dddGet, {
    url: `http://localhost/api/ddd?storeId=${store.id}`,
  });
  assert.equal(empty.response.status, 200);
  assert.equal((empty.data.visits as unknown[]).length, 0);

  const first = await jsonRequest(dddPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id }),
  });
  assert.equal(first.response.status, 200);
  assert.equal(first.data.created, true);
  assert.equal(first.data.visit.status, "upcoming");
  const firstId = first.data.visit.id as string;

  const again = await jsonRequest(dddPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id }),
  });
  assert.equal(again.response.status, 200);
  assert.equal(again.data.created, false);
  assert.equal(again.data.visit.id, firstId);

  const incomplete = await jsonRequestWithId(dddPatch, firstId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      treatedOn: "2026-12-20",
      description: "Kitchen",
      markPassed: true,
    }),
  });
  assert.equal(incomplete.response.status, 400);

  const saved = await jsonRequestWithId(dddPatch, firstId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      treatedOn: "2026-12-20",
      description: "Kitchen",
      photoDataUrls: [TINY_JPEG, TINY_JPEG],
    }),
  });
  assert.equal(saved.response.status, 200);
  assert.equal(saved.data.visit.photos.length, 2);
  assert.equal(saved.data.visit.status, "upcoming");

  const passed = await jsonRequestWithId(dddPatch, firstId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      treatedOn: "2026-12-20",
      description: "Kitchen",
      photoPaths: saved.data.visit.photos.map(
        (photo: { imagePath: string }) => photo.imagePath,
      ),
      markPassed: true,
    }),
  });
  assert.equal(passed.response.status, 200);
  assert.equal(passed.data.visit.status, "passed");

  const next = await jsonRequest(dddPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id }),
  });
  assert.equal(next.response.status, 200);
  assert.equal(next.data.created, true);
  const nextId = next.data.visit.id as string;

  const olderPassed = await jsonRequestWithId(dddPatch, nextId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      treatedOn: "2026-11-01",
      description: "Storage",
      photoDataUrls: [TINY_JPEG],
      markPassed: true,
    }),
  });
  assert.equal(olderPassed.response.status, 200);

  const upcoming = await jsonRequest(dddPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id }),
  });
  assert.equal(upcoming.data.visit.status, "upcoming");

  const listed = await jsonRequest(dddGet, {
    url: `http://localhost/api/ddd?storeId=${store.id}`,
  });
  const visits = listed.data.visits as Array<{
    id: string;
    status: string;
    treatedOn: string | null;
  }>;
  assert.equal(visits.length, 3);
  assert.equal(visits[0]?.status, "upcoming");
  assert.equal(visits[1]?.treatedOn, "2026-12-20");
  assert.equal(visits[2]?.treatedOn, "2026-11-01");

  const removed = await jsonRequestWithId(dddDelete, visits[2]!.id, {
    method: "DELETE",
    url: `http://localhost/api/ddd/${visits[2]!.id}?storeId=${store.id}`,
  });
  assert.equal(removed.response.status, 200);
});
