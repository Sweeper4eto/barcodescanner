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
let checklistComplete: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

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

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: checklistsGet, POST: checklistsPost } = await import(
    "../src/app/api/checklists/route"
  ));
  ({ PATCH: checklistPatch } = await import(
    "../src/app/api/checklists/[id]/route"
  ));
  ({ POST: checklistComplete } = await import(
    "../src/app/api/checklists/[id]/complete/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("owner can create and change a task kind", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "kind_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("kind_owner", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Лична хигиена",
      kind: "personal_hygiene",
      recurrence: "daily",
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.kind, "personal_hygiene");

  const patched = await checklistPatch(
    new Request(`http://localhost/api/checklists/${created.data.task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "training" }),
    }),
    { params: Promise.resolve({ id: created.data.task.id }) },
  );
  const patchedData = await patched.json();
  assert.equal(patched.status, 200);
  assert.equal(patchedData.task.kind, "training");

  const listed = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.data.tasks[0].kind, "training");
});

test("task kind defaults to general", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "kind_default");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("kind_default", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Отвори магазина",
      recurrence: "daily",
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.kind, "general");
});

test("training task stores trainer and once date", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "kind_train");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("kind_train", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Инструктаж",
      kind: "training",
      trainer: "  Фирма Обучение  ",
      recurrence: "once",
      dueDate: "2026-12-30",
      saveAsFavourite: true,
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.kind, "training");
  assert.equal(created.data.task.trainer, "Фирма Обучение");
  assert.equal(created.data.task.recurrence, "once");
  assert.equal(created.data.task.dueDate, "2026-12-30");
  assert.equal(created.data.favourite.trainer, "Фирма Обучение");

  const patched = await checklistPatch(
    new Request(`http://localhost/api/checklists/${created.data.task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "training",
        trainer: "Иван Петров",
        recurrence: "once",
        dueDate: "2026-12-30",
      }),
    }),
    { params: Promise.resolve({ id: created.data.task.id }) },
  );
  const patchedData = await patched.json();
  assert.equal(patched.status, 200);
  assert.equal(patchedData.task.trainer, "Иван Петров");

  const cleared = await checklistPatch(
    new Request(`http://localhost/api/checklists/${created.data.task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "general" }),
    }),
    { params: Promise.resolve({ id: created.data.task.id }) },
  );
  const clearedData = await cleared.json();
  assert.equal(cleared.status, 200);
  assert.equal(clearedData.task.kind, "general");
  assert.equal(clearedData.task.trainer, null);
});

test("non-training task ignores trainer", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "kind_notrain");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("kind_notrain", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Wash hands",
      kind: "personal_hygiene",
      trainer: "Should not save",
      recurrence: "daily",
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.trainer, null);
});

test("anytime task needs no date and stays done after completion", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "kind_any");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("kind_any", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const missingDate = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "На дата без дата",
      recurrence: "once",
    }),
  });
  assert.equal(missingDate.response.status, 400);

  const created = await jsonRequest(checklistsPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Първи инструктаж",
      kind: "training",
      trainer: "Иван",
      recurrence: "anytime",
    }),
  });
  assert.equal(created.response.status, 201);
  assert.equal(created.data.task.recurrence, "anytime");
  assert.equal(created.data.task.dueDate, null);
  assert.equal(created.data.task.dueToday, true);

  const listed = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(listed.data.tasks[0].recurrence, "anytime");
  assert.equal(listed.data.tasks[0].completedToday, false);

  const done = await checklistComplete(
    new Request(
      `http://localhost/api/checklists/${created.data.task.id}/complete`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: true }),
      },
    ),
    { params: Promise.resolve({ id: created.data.task.id }) },
  );
  const doneData = await done.json();
  assert.equal(done.status, 200);
  assert.equal(doneData.task.completedToday, true);
  assert.ok(doneData.task.completedOn);

  const after = await jsonRequest(checklistsGet, {
    url: `http://localhost/api/checklists?storeId=${store.id}`,
  });
  assert.equal(after.data.tasks[0].completedToday, true);
  assert.equal(after.data.tasks[0].completedOn, doneData.task.completedOn);
});
