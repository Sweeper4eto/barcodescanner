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
let teamPost: (request: Request) => Promise<Response>;
let regulatoryGet: (request: Request) => Promise<Response>;
let regulatoryEntryGet: (request: Request) => Promise<Response>;
let inventoryGet: (request: Request) => Promise<Response>;
let meGet: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/regulatory", init),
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
  ({ POST: teamPost } = await import("../src/app/api/team/users/route"));
  ({ GET: regulatoryGet } = await import("../src/app/api/regulatory/route"));
  ({ GET: regulatoryEntryGet } = await import(
    "../src/app/api/regulatory/entry/route"
  ));
  ({ GET: inventoryGet } = await import("../src/app/api/inventory/route"));
  ({ GET: meGet } = await import("../src/app/api/auth/me/route"));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("owner can create a Regulatory user", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "reg_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  await loginAs("reg_owner");

  const created = await jsonRequest(teamPost, {
    url: "http://localhost/api/team/users",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "inspector1",
      password: "password123",
      storeIds: [store.id],
      clientRole: "REGULATORY",
    }),
  });
  assert.equal(created.response.status, 200, JSON.stringify(created.data));
  assert.equal(created.data.user.clientRole, "REGULATORY");
  assert.equal(created.data.user.canRemoveExpiry, false);
});

test("store manager cannot create a Regulatory user", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "reg_manager",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  await loginAs("reg_manager");

  const created = await jsonRequest(teamPost, {
    url: "http://localhost/api/team/users",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: "inspector2",
      password: "password123",
      storeIds: [store.id],
      clientRole: "REGULATORY",
    }),
  });
  assert.equal(created.response.status, 403);
});

test("Regulatory user can load the pack and cannot load inventory", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "reg_owner2");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const inspector = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "reg_insp",
  );
  await db.user.update({
    where: { id: inspector.id },
    data: { clientRole: "REGULATORY", canRemoveExpiry: false },
  });

  const point = await db.temperaturePoint.create({
    data: { storeId: store.id, title: "Fridge 1", kind: "fridge" },
  });
  await db.temperatureReading.create({
    data: {
      pointId: point.id,
      logDate: "2026-12-15",
      celsius: 4.2,
    },
  });

  await loginAs("reg_insp");
  const me = await jsonRequest(meGet, { url: "http://localhost/api/auth/me" });
  assert.equal(me.response.status, 200);
  assert.equal(me.data.user.clientRole, "REGULATORY");
  assert.equal(me.data.user.canRemoveExpiry, false);

  const pack = await jsonRequest(regulatoryGet, {
    url: `http://localhost/api/regulatory?storeId=${store.id}&month=2026-12`,
  });
  assert.equal(pack.response.status, 200, JSON.stringify(pack.data));
  assert.equal(pack.data.month, "2026-12");
  assert.equal(pack.data.temperatures.length, 1);
  assert.equal(pack.data.temperatures[0].title, "Fridge 1");
  assert.equal(pack.data.temperatures[0].celsius, 4.2);

  const inventory = await jsonRequest(inventoryGet, {
    url: `http://localhost/api/inventory?storeId=${store.id}`,
  });
  assert.equal(inventory.response.status, 401);
});

test("staff cannot open the Regulatory pack", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const staff = await seedUserWithAccess(db, client.id, store.id, "reg_staff");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });
  await loginAs("reg_staff");

  const pack = await jsonRequest(regulatoryGet, {
    url: `http://localhost/api/regulatory?storeId=${store.id}&month=2026-12`,
  });
  assert.equal(pack.response.status, 403);
});

test("owner cannot open the Regulatory pack", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "reg_owner3");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  await loginAs("reg_owner3");

  const pack = await jsonRequest(regulatoryGet, {
    url: `http://localhost/api/regulatory?storeId=${store.id}&month=2026-12`,
  });
  assert.equal(pack.response.status, 403);
});

test("store manager cannot open the Regulatory pack", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "reg_manager2",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  await loginAs("reg_manager2");

  const pack = await jsonRequest(regulatoryGet, {
    url: `http://localhost/api/regulatory?storeId=${store.id}&month=2026-12`,
  });
  assert.equal(pack.response.status, 403);
});

test("Regulatory user can load read-only details for every pack kind", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "reg_owner4");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner Four" },
  });
  const inspector = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "reg_insp4",
  );
  await db.user.update({
    where: { id: inspector.id },
    data: { clientRole: "REGULATORY", canRemoveExpiry: false },
  });

  const point = await db.temperaturePoint.create({
    data: {
      storeId: store.id,
      title: "Fridge details",
      kind: "fridge",
      note: "Top shelf probe",
      minCelsius: 0,
      maxCelsius: 5,
      comment: "Door was closed",
    },
  });
  await db.temperatureReading.create({
    data: {
      pointId: point.id,
      logDate: "2026-12-15",
      celsius: 3.1,
      completedByUserId: owner.id,
    },
  });

  const task = await db.checklistTask.create({
    data: {
      storeId: store.id,
      title: "Wipe counters",
      kind: "store_hygiene",
      note: "Use the blue cloth",
      comment: "Done after close",
      recurrence: "daily",
    },
  });
  await db.checklistCompletion.create({
    data: {
      taskId: task.id,
      dueDate: "2026-12-15",
      completedByUserId: owner.id,
    },
  });

  const product = await db.product.create({
    data: { barcode: "reg-writeoff-1", name: "Milk 1L" },
  });
  const writeOff = await db.inventoryEntry.create({
    data: {
      storeId: store.id,
      productId: product.id,
      barcode: product.barcode,
      articul: "MLK-1",
      lot: "L15",
      quantity: 2,
      writeOffQuantity: 2,
      expiryDate: new Date("2026-12-20T00:00:00.000Z"),
      removedAt: new Date("2026-12-16T10:00:00.000Z"),
      addedByUserId: owner.id,
    },
  });

  const incoming = await db.incomingDocument.create({
    data: {
      storeId: store.id,
      addedByUserId: owner.id,
      journalYmd: "2026-12-16",
      filePath: "/uploads/reg-incoming.jpg",
      fileMime: "image/jpeg",
      fileLabel: "invoice.jpg",
      supplierName: "Dairy Co",
      documentNumber: "INV-9",
      comment: "Cold chain ok",
      entries: {
        create: {
          productName: "Milk 1L",
          barcode: product.barcode,
          quantity: 12,
          expiryYmd: "2026-12-28",
        },
      },
    },
  });

  const health = await db.healthBookPerson.create({
    data: {
      clientId: client.id,
      firstName: "Iva",
      lastName: "Petrova",
      expiresOn: "2027-03-01",
      listed: true,
      storeLinks: { create: { storeId: store.id } },
    },
  });

  const visit = await db.dddVisit.create({
    data: {
      storeId: store.id,
      status: "passed",
      treatedOn: "2026-12-10",
      description: "Kitchen treatment",
      passedAt: new Date("2026-12-10T12:00:00.000Z"),
    },
  });

  await loginAs("reg_insp4");

  const temperature = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=temperature&id=${point.id}&date=2026-12-15`,
  });
  assert.equal(temperature.response.status, 200, JSON.stringify(temperature.data));
  assert.equal(temperature.data.kind, "temperature");
  assert.equal(temperature.data.note, "Top shelf probe");
  assert.equal(temperature.data.celsius, 3.1);
  assert.equal(temperature.data.completedBy.username, "reg_owner4");

  const taskDetail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=task&id=${task.id}&date=2026-12-15`,
  });
  assert.equal(taskDetail.response.status, 200, JSON.stringify(taskDetail.data));
  assert.equal(taskDetail.data.note, "Use the blue cloth");
  assert.equal(taskDetail.data.comment, "Done after close");

  const writeOffDetail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=writeOff&id=${writeOff.id}`,
  });
  assert.equal(
    writeOffDetail.response.status,
    200,
    JSON.stringify(writeOffDetail.data),
  );
  assert.equal(writeOffDetail.data.lot, "L15");
  assert.equal(writeOffDetail.data.writeOffQuantity, 2);

  const incomingDetail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=incoming&id=${incoming.id}`,
  });
  assert.equal(
    incomingDetail.response.status,
    200,
    JSON.stringify(incomingDetail.data),
  );
  assert.equal(incomingDetail.data.supplierName, "Dairy Co");
  assert.equal(incomingDetail.data.entries.length, 1);
  assert.equal(incomingDetail.data.entries[0].productName, "Milk 1L");

  const healthDetail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=healthBook&id=${health.id}`,
  });
  assert.equal(healthDetail.response.status, 200, JSON.stringify(healthDetail.data));
  assert.equal(healthDetail.data.name, "Iva Petrova");
  assert.equal(healthDetail.data.expiresOn, "2027-03-01");
  assert.deepEqual(healthDetail.data.locations, [store.name]);

  const dddDetail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=ddd&id=${visit.id}`,
  });
  assert.equal(dddDetail.response.status, 200, JSON.stringify(dddDetail.data));
  assert.equal(dddDetail.data.description, "Kitchen treatment");
  assert.equal(dddDetail.data.status, "passed");

  const missingDate = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=temperature&id=${point.id}`,
  });
  assert.equal(missingDate.response.status, 400);

  const missing = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=ddd&id=missing-visit`,
  });
  assert.equal(missing.response.status, 404);

  const inventory = await jsonRequest(inventoryGet, {
    url: `http://localhost/api/inventory?storeId=${store.id}`,
  });
  assert.equal(inventory.response.status, 401);
});

test("owner cannot load Regulatory entry details", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "reg_owner5");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const visit = await db.dddVisit.create({
    data: { storeId: store.id, status: "upcoming", description: "Next visit" },
  });
  await loginAs("reg_owner5");

  const detail = await jsonRequest(regulatoryEntryGet, {
    url: `http://localhost/api/regulatory/entry?storeId=${store.id}&kind=ddd&id=${visit.id}`,
  });
  assert.equal(detail.response.status, 403);
});
