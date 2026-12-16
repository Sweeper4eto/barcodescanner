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
import { temperatureCalendarYmd } from "../src/lib/temperature";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let temperaturePost: (request: Request) => Promise<Response>;
let temperatureGet: (request: Request) => Promise<Response>;
let temperaturePatch: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let temperatureComplete: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/temperature", init),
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
    new Request(
      init.url ?? `http://localhost/api/temperature/${id}`,
      init,
    ),
    { params: Promise.resolve({ id }) },
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: temperatureGet, POST: temperaturePost } = await import(
    "../src/app/api/temperature/route"
  ));
  ({ PATCH: temperaturePatch } = await import(
    "../src/app/api/temperature/[id]/route"
  ));
  ({ POST: temperatureComplete } = await import(
    "../src/app/api/temperature/[id]/complete/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

async function seedOwnerStore() {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "temp_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const login = await loginUser("temp_owner", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  return { client, store, owner };
}

test("POST creates temperature point with kind and display name", async () => {
  const { store } = await seedOwnerStore();

  const created = await jsonRequest(temperaturePost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Dairy fridge",
      kind: "fridge",
      minCelsius: 0,
      maxCelsius: 4,
    }),
  });

  assert.equal(created.response.status, 201);
  assert.equal(created.data.point.title, "Dairy fridge");
  assert.equal(created.data.point.kind, "fridge");

  const row = await db.temperaturePoint.findUnique({
    where: { id: created.data.point.id },
  });
  assert.equal(row?.title, "Dairy fridge");
  assert.equal(row?.kind, "fridge");
});

test("POST creates hot display and other kinds", async () => {
  const { store } = await seedOwnerStore();

  const hot = await jsonRequest(temperaturePost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Топла витрина месо",
      kind: "hot_display",
      minCelsius: 60,
      maxCelsius: 75,
    }),
  });
  assert.equal(hot.response.status, 201);
  assert.equal(hot.data.point.kind, "hot_display");

  const other = await jsonRequest(temperaturePost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Склад",
      kind: "other",
      minCelsius: null,
      maxCelsius: null,
    }),
  });
  assert.equal(other.response.status, 201);
  assert.equal(other.data.point.kind, "other");
  assert.equal(other.data.point.minCelsius, null);
  assert.equal(other.data.point.maxCelsius, null);
});

test("POST rejects create without kind", async () => {
  const { store } = await seedOwnerStore();

  const created = await jsonRequest(temperaturePost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      title: "Nameless",
      minCelsius: 0,
      maxCelsius: 4,
    }),
  });

  assert.equal(created.response.status, 400);
});

test("complete with celsius stores day reading as reported result", async () => {
  const { store, owner } = await seedOwnerStore();
  const point = await db.temperaturePoint.create({
    data: {
      storeId: store.id,
      title: "Freezer back",
      kind: "freezer",
      minCelsius: -25,
      maxCelsius: -18,
      createdByUserId: owner.id,
    },
  });
  const logDate = temperatureCalendarYmd();

  const done = await jsonRequestWithId(temperatureComplete, point.id, {
    method: "POST",
    url: `http://localhost/api/temperature/${point.id}/complete`,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      completed: true,
      logDate,
      celsius: 3.4,
      comment: "ok",
    }),
  });

  assert.equal(done.response.status, 200);
  assert.equal(done.data.point.completed, true);
  assert.equal(done.data.point.celsius, 3.4);

  const reading = await db.temperatureReading.findUnique({
    where: { pointId_logDate: { pointId: point.id, logDate } },
  });
  assert.ok(reading);
  assert.equal(reading?.celsius, 3.4);
  assert.equal(reading?.completedByUserId, owner.id);

  const list = await jsonRequest(temperatureGet, {
    url: `http://localhost/api/temperature?storeId=${store.id}&date=${logDate}`,
  });
  assert.equal(list.response.status, 200);
  const listed = list.data.points.find(
    (row: { id: string }) => row.id === point.id,
  );
  assert.equal(listed?.completed, true);
  assert.equal(listed?.celsius, 3.4);
});

test("staff can complete reading but cannot rename point", async () => {
  const { client, store, owner } = await seedOwnerStore();
  const point = await db.temperaturePoint.create({
    data: {
      storeId: store.id,
      title: "Display A",
      kind: "chilled_display",
      minCelsius: 0,
      maxCelsius: 4,
      createdByUserId: owner.id,
    },
  });

  const staff = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "temp_staff",
  );
  const login = await loginUser("temp_staff", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const logDate = temperatureCalendarYmd();
  const done = await jsonRequestWithId(temperatureComplete, point.id, {
    method: "POST",
    url: `http://localhost/api/temperature/${point.id}/complete`,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      completed: true,
      logDate,
      celsius: -19,
    }),
  });
  assert.equal(done.response.status, 200);
  assert.equal(done.data.point.celsius, -19);

  const rename = await jsonRequestWithId(temperaturePatch, point.id, {
    method: "PATCH",
    url: `http://localhost/api/temperature/${point.id}?date=${logDate}`,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Hacked name",
      kind: "fridge",
      comment: "staff note",
    }),
  });
  // Staff may only patch comment/photo; title and kind must stay unchanged.
  assert.equal(rename.response.status, 200, JSON.stringify(rename.data));
  assert.equal(rename.data.point.title, "Display A");
  assert.equal(rename.data.point.kind, "chilled_display");

  const row = await db.temperaturePoint.findUnique({ where: { id: point.id } });
  assert.equal(row?.title, "Display A");
  assert.equal(row?.kind, "chilled_display");
});

test("owner can rename point and change kind", async () => {
  const { store, owner } = await seedOwnerStore();
  const point = await db.temperaturePoint.create({
    data: {
      storeId: store.id,
      title: "Old name",
      kind: "fridge",
      minCelsius: 0,
      maxCelsius: 4,
      createdByUserId: owner.id,
    },
  });

  const patched = await jsonRequestWithId(temperaturePatch, point.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Meat freezer",
      kind: "freezer",
      minCelsius: -25,
      maxCelsius: -18,
    }),
  });

  assert.equal(patched.response.status, 200);
  assert.equal(patched.data.point.title, "Meat freezer");
  assert.equal(patched.data.point.kind, "freezer");
});
