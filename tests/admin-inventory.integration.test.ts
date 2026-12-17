import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import { clearMockCookie, setMockSession } from "./helpers/mock-cookies";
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
let adminInventoryGet: (request: Request) => Promise<Response>;
let adminInventoryPatch: (request: Request) => Promise<Response>;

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

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: adminInventoryGet, PATCH: adminInventoryPatch } = await import(
    "../src/app/api/admin/inventory/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("PATCH /api/admin/inventory updates entry for any account store", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0];
  const user = await seedUserWithAccess(db, client.id, store.id);

  const product = await db.product.create({
    data: { barcode: "admin-edit-1", name: "Admin Milk" },
  });
  const expiry = new Date();
  expiry.setUTCDate(expiry.getUTCDate() + 8);
  expiry.setUTCHours(0, 0, 0, 0);
  const entry = await db.inventoryEntry.create({
    data: {
      storeId: store.id,
      productId: product.id,
      barcode: product.barcode,
      quantity: 2,
      expiryDate: expiry,
      addedByUserId: user.id,
    },
  });

  const adminLogin = await loginUser("admin", "admin123");
  assert.equal(adminLogin.ok, true);
  if (!adminLogin.ok) return;
  await setMockSession(adminLogin.token);

  const list = await jsonRequest(adminInventoryGet, {
    url: `http://localhost/api/admin/inventory?storeId=${store.id}&withinDays=all`,
  });
  assert.equal(list.response.status, 200);
  assert.equal(list.data.entries.length, 1);

  const newExpiry = new Date(expiry);
  newExpiry.setUTCDate(newExpiry.getUTCDate() + 2);

  const patched = await jsonRequest(adminInventoryPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: entry.id,
      storeId: store.id,
      quantity: 7,
      name: "Admin Milk Edited",
      articul: "A-100",
      expiryDate: newExpiry.toISOString(),
    }),
  });
  assert.equal(patched.response.status, 200);
  assert.equal(patched.data.entry.quantity, 7);
  assert.equal(patched.data.entry.articul, "A-100");
  assert.equal(patched.data.entry.product.name, "Admin Milk Edited");
  assert.equal(
    new Date(patched.data.entry.expiryDate).toISOString().slice(0, 10),
    newExpiry.toISOString().slice(0, 10),
  );

  const stored = await db.inventoryEntry.findUniqueOrThrow({
    where: { id: entry.id },
    include: { product: true },
  });
  assert.equal(stored.quantity, 7);
  assert.equal(stored.articul, "A-100");
  assert.equal(stored.product.name, "Admin Milk Edited");
});

test("PATCH /api/admin/inventory rejects non-admin sessions", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0];
  const user = await seedUserWithAccess(db, client.id, store.id);

  const product = await db.product.create({
    data: { barcode: "admin-edit-2", name: "Juice" },
  });
  const expiry = new Date();
  expiry.setUTCDate(expiry.getUTCDate() + 5);
  expiry.setUTCHours(0, 0, 0, 0);
  const entry = await db.inventoryEntry.create({
    data: {
      storeId: store.id,
      productId: product.id,
      barcode: product.barcode,
      quantity: 1,
      expiryDate: expiry,
      addedByUserId: user.id,
    },
  });

  const login = await loginUser(user.username, "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const patched = await jsonRequest(adminInventoryPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: entry.id,
      storeId: store.id,
      quantity: 3,
    }),
  });
  assert.equal(patched.response.status, 403);
});

test("PATCH /api/admin/inventory can soft-remove an entry", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0];
  const user = await seedUserWithAccess(db, client.id, store.id);

  const product = await db.product.create({
    data: { barcode: "admin-edit-3", name: "Yogurt" },
  });
  const expiry = new Date();
  expiry.setUTCDate(expiry.getUTCDate() + 4);
  expiry.setUTCHours(0, 0, 0, 0);
  const entry = await db.inventoryEntry.create({
    data: {
      storeId: store.id,
      productId: product.id,
      barcode: product.barcode,
      quantity: 3,
      expiryDate: expiry,
      addedByUserId: user.id,
    },
  });

  const adminLogin = await loginUser("admin", "admin123");
  assert.equal(adminLogin.ok, true);
  if (!adminLogin.ok) return;
  await setMockSession(adminLogin.token);

  const removed = await jsonRequest(adminInventoryPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: entry.id,
      storeId: store.id,
      writeOffQuantity: 1,
    }),
  });
  assert.equal(removed.response.status, 200);
  assert.equal(removed.data.ok, true);
  assert.equal(removed.data.writeOffQuantity, 1);

  const stored = await db.inventoryEntry.findUniqueOrThrow({
    where: { id: entry.id },
  });
  assert.ok(stored.removedAt);
  assert.equal(stored.writeOffQuantity, 1);
});
