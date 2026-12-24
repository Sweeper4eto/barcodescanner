import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  migrateTestDb,
  resetTestDb,
  seedClientWithStore,
  seedUserWithAccess,
  setupTestEnv,
} from "./helpers/db";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let queryAuditLog: typeof import("../src/lib/audit-log").queryAuditLog;

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ queryAuditLog } = await import("../src/lib/audit-log"));
});



test("audit free-text search returns empty without throwing when nothing matches", async () => {
  await resetTestDb(db);
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const user = await seedUserWithAccess(db, client.id, store.id, "audit_search_u");

  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "inventory_added",
      details: 'product "Мляко" · store "Store A"',
      storeId: store.id,
    },
  });

  const result = await queryAuditLog({
    q: "Влава",
    accountKind: "business",
    storeId: store.id,
    page: 1,
    pageSize: 20,
  });

  assert.equal(result.total, 0);
  assert.equal(result.entries.length, 0);
  assert.equal(result.totalPages, 1);
});

test("audit free-text search finds Cyrillic details with store filter", async () => {
  await resetTestDb(db);
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const user = await seedUserWithAccess(db, client.id, store.id, "audit_search_bg");

  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "inventory_added",
      details: 'product "Влава хляб" · store "Store A"',
      storeId: store.id,
    },
  });
  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "inventory_added",
      details: 'product "Other" · store "Store A"',
      storeId: store.id,
    },
  });

  const result = await queryAuditLog({
    q: "влава",
    accountKind: "business",
    storeId: store.id,
    page: 1,
    pageSize: 20,
  });

  assert.equal(result.total, 1);
  assert.equal(result.entries.length, 1);
  assert.match(result.entries[0]!.details, /Влава/);

  const stored = await db.auditLog.findFirst({
    where: { userId: user.id, details: { contains: "Влава" } },
    select: { searchFolded: true },
  });
  assert.match(stored?.searchFolded ?? "", /влава хляб/);
});

test("audit free-text search with clientId stays inside that account", async () => {
  await resetTestDb(db);
  const clientA = await seedClientWithStore(db);
  const storeA = clientA.stores[0]!;
  const userA = await seedUserWithAccess(db, clientA.id, storeA.id, "audit_acc_a");

  const clientB = await db.client.create({
    data: {
      name: "Other Client",
      monthlyFeePerStore: 20,
      stores: { create: { name: "Store B", monthlyFee: 20 } },
    },
    include: { stores: true },
  });
  const storeB = clientB.stores[0]!;
  const userB = await seedUserWithAccess(db, clientB.id, storeB.id, "audit_acc_b");

  await db.auditLog.create({
    data: {
      userId: userA.id,
      username: userA.username,
      event: "inventory_added",
      details: 'product "Прясно мляко" · store "Store A"',
      storeId: storeA.id,
    },
  });
  await db.auditLog.create({
    data: {
      userId: userB.id,
      username: userB.username,
      event: "inventory_added",
      details: 'product "Прясно мляко" · store "Store B"',
      storeId: storeB.id,
    },
  });

  const result = await queryAuditLog({
    q: "мляко",
    accountKind: "business",
    clientId: clientA.id,
    page: 1,
    pageSize: 20,
  });

  assert.equal(result.total, 1);
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0]!.username, userA.username);
  assert.match(result.entries[0]!.details, /Прясно мляко/);
});

test("audit expiry date filters match expires YYYY-MM-DD in details", async () => {
  await resetTestDb(db);
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const user = await seedUserWithAccess(db, client.id, store.id, "audit_expiry_f");

  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "inventory_added",
      details: 'product "Milk" · qty 2 · store "A" · expires 2027-03-10',
      storeId: store.id,
    },
  });
  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "inventory_added",
      details: 'product "Bread" · qty 1 · store "A" · expires 2027-04-01',
      storeId: store.id,
    },
  });
  await db.auditLog.create({
    data: {
      userId: user.id,
      username: user.username,
      event: "login",
      details: "ok",
      storeId: store.id,
    },
  });

  const inRange = await queryAuditLog({
    accountKind: "business",
    storeId: store.id,
    expiresFrom: "2027-03-01",
    expiresTo: "2027-03-31",
    page: 1,
    pageSize: 20,
  });
  assert.equal(inRange.total, 1);
  assert.match(inRange.entries[0]!.details, /expires 2027-03-10/);

  const exact = await queryAuditLog({
    accountKind: "business",
    storeId: store.id,
    expiresFrom: "2027-04-01",
    expiresTo: "2027-04-01",
    page: 1,
    pageSize: 20,
  });
  assert.equal(exact.total, 1);
  assert.match(exact.entries[0]!.details, /Bread/);
});
