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
let checklistsGet: (request: Request) => Promise<Response>;
let checklistsPost: (request: Request) => Promise<Response>;
let checklistPatch: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let favouritesPut: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/checklists", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function loginAs(
  dbClient: PrismaClient,
  clientId: string,
  storeId: string,
  username: string,
  role: "OWNER" | "MEMBER",
) {
  const user = await seedUserWithAccess(dbClient, clientId, storeId, username);
  await dbClient.user.update({
    where: { id: user.id },
    data: { clientRole: role },
  });
  const login = await loginUser(username, "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  return user;
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: checklistsGet, POST: checklistsPost } = await import(
    "../src/app/api/checklists/route"
  ));
  ({ PATCH: checklistPatch } = await import(
    "../src/app/api/checklists/[id]/route"
  ));
  ({ PUT: favouritesPut } = await import(
    "../src/app/api/checklists/favourites/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("owner can save a task as a template and reuse it for another person", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await loginAs(db, client.id, store.id, "tmpl_owner", "OWNER");
  const staff = await seedUserWithAccess(db, client.id, store.id, "tmpl_staff");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Wash hands",
      kind: "personal_hygiene",
      note: "Before shift",
      recurrence: "daily",
      saveAsFavourite: true,
      assigneeUserId: owner.id,
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.inFavourites, true);
  assert.equal(created.data.favourite.title, "Wash hands");
  assert.equal(created.data.favourite.kind, "personal_hygiene");

  const listed = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.data.favourites.length, 1);
  assert.equal(listed.data.favourites[0].title, "Wash hands");

  const reused = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Wash hands",
      kind: "personal_hygiene",
      note: "Before shift",
      recurrence: "daily",
      saveAsFavourite: false,
      assigneeUserId: staff.id,
    }),
  });
  assert.equal(reused.response.status, 201);
  assert.notEqual(reused.data.task.id, created.data.task.id);
  assert.equal(reused.data.task.assigneeUserId, staff.id);
  assert.equal(reused.data.task.inFavourites, true);
  assert.equal(reused.data.favourite, null);

  const pulled = await jsonRequest(favouritesPut, {
    method: "PUT",
    url: "http://localhost/api/checklists/favourites",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      favouriteId: created.data.favourite.id,
      assigneeUserId: staff.id,
    }),
  });
  assert.equal(pulled.response.status, 201);
  assert.equal(pulled.data.created, true);
  assert.notEqual(pulled.data.task.id, created.data.task.id);
  assert.equal(pulled.data.task.title, "Wash hands");
  assert.equal(pulled.data.task.assigneeUserId, staff.id);

  const after = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(
    after.data.tasks.filter((task: { title: string }) => task.title === "Wash hands")
      .length,
    3,
  );
});

test("owner can save an existing task as a template on edit", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(db, client.id, store.id, "tmpl_edit", "OWNER");

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Clean floor",
      kind: "store_hygiene",
      recurrence: "weekly",
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.inFavourites, false);

  const patched = await checklistPatch(
    new Request(`http://localhost/api/checklists/${created.data.task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Clean floor",
        kind: "store_hygiene",
        recurrence: "weekly",
        saveAsFavourite: true,
      }),
    }),
    { params: Promise.resolve({ id: created.data.task.id }) },
  );
  const patchedData = await patched.json();
  assert.equal(patched.status, 200);
  assert.equal(patchedData.task.inFavourites, true);
  assert.equal(patchedData.favourite.title, "Clean floor");
  assert.equal(patchedData.favourite.kind, "store_hygiene");

  const listed = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(listed.data.favourites[0].title, "Clean floor");
});

test("staff cannot create a task from a template", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(db, client.id, store.id, "tmpl_own2", "OWNER");

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Safety briefing",
      kind: "training",
      trainer: "External coach",
      recurrence: "once",
      dueDate: "2026-12-30",
      saveAsFavourite: true,
    }),
  });
  assert.equal(created.response.status, 201);

  await loginAs(db, client.id, store.id, "tmpl_mem2", "MEMBER");
  const pulled = await jsonRequest(favouritesPut, {
    method: "PUT",
    url: "http://localhost/api/checklists/favourites",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      favouriteId: created.data.favourite.id,
    }),
  });
  assert.equal(pulled.response.status, 403);
});
