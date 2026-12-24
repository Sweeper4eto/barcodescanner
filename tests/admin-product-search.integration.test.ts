import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  migrateTestDb,
  resetTestDb,
  setupTestEnv,
} from "./helpers/db";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let searchAdminProducts: typeof import("../src/lib/admin-product-search").searchAdminProducts;

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ searchAdminProducts } = await import("../src/lib/admin-product-search"));
});

test.beforeEach(async () => {
  await resetTestDb(db);
});

test("admin name search is case-insensitive prefix and skips NB rows", async () => {
  await db.product.create({
    data: { barcode: "3800000000011", name: "МЛЯКО Верея" },
  });
  await db.product.create({
    data: { barcode: "3800000000028", name: "мляко краве" },
  });
  await db.product.create({
    data: { barcode: "3800000000035", name: "Прясно мляко" },
  });
  await db.product.create({
    data: { barcode: "NBLOCAL1", name: "Мляко локално" },
  });
  await db.product.create({
    data: { barcode: "3800000000042", name: "Хляб" },
  });

  const found = await searchAdminProducts("Мляко", 1, 20);
  assert.deepEqual(
    found.products.map((row) => row.name).sort(),
    ["мляко краве", "МЛЯКО Верея"].sort(),
  );
  assert.equal(found.hasMore, false);

  const stored = await db.product.findUnique({
    where: { barcode: "3800000000011" },
    select: { nameFolded: true },
  });
  assert.equal(stored?.nameFolded, "мляко верея");

  await db.product.update({
    where: { barcode: "3800000000011" },
    data: { name: "Сирене" },
  });
  const renamed = await searchAdminProducts("Сирене", 1, 20);
  assert.deepEqual(
    renamed.products.map((row) => row.name),
    ["Сирене"],
  );
  const afterRename = await searchAdminProducts("Мляко", 1, 20);
  assert.equal(
    afterRename.products.some((row) => row.barcode === "3800000000011"),
    false,
  );
});

test("admin barcode search still uses prefix match", async () => {
  await db.product.create({
    data: { barcode: "3800123456789", name: "Кисело мляко" },
  });
  await db.product.create({
    data: { barcode: "3800999999999", name: "Друг продукт" },
  });

  const found = await searchAdminProducts("3800123", 1, 20);
  assert.equal(found.products.length, 1);
  assert.equal(found.products[0]?.barcode, "3800123456789");
});

test("admin name search does not match a word in the middle", async () => {
  await db.product.create({
    data: { barcode: "3800000000059", name: "Прясно мляко" },
  });

  const found = await searchAdminProducts("мляко", 1, 20);
  assert.equal(found.products.length, 0);
});
