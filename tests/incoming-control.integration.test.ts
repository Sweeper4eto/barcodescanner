import test from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@/generated/prisma/client";
import { expiryYmdToIso } from "../src/lib/inventory";
import { incomingCalendarYmd } from "../src/lib/incoming-shared";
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

const tinyJpeg = `data:image/jpeg;base64,${Buffer.from([
  0xff, 0xd8, 0xff, 0xd9, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05,
]).toString("base64")}`;
const expiryYmd = "2027-01-15";

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let modulesPatch: (request: Request) => Promise<Response>;
let importPost: (request: Request) => Promise<Response>;
let incomingGet: (request: Request) => Promise<Response>;
let incomingPost: (request: Request) => Promise<Response>;
let incomingDetailGet: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let incomingPatch: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let incomingDelete: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let incomingBulkDelete: (request: Request) => Promise<Response>;
let forEntryGet: (request: Request) => Promise<Response>;
let inventoryPatch: (request: Request) => Promise<Response>;
let inventoryPost: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api", init),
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
    new Request(init.url ?? `http://localhost/api/incoming/${id}`, init),
    { params: Promise.resolve({ id }) },
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function loginAs(
  clientId: string,
  storeId: string,
  username: string,
  role: "OWNER" | "STORE_MANAGER" | "MEMBER" = "OWNER",
) {
  const user = await seedUserWithAccess(db, clientId, storeId, username);
  await db.user.update({
    where: { id: user.id },
    data: { clientRole: role },
  });
  const login = await loginUser(username, "password123");
  assert.ok(login.ok);
  if (!login.ok) throw new Error("login failed");
  await setMockSession(login.token);
  return user;
}

async function enableIncoming(storeId: string) {
  const patch = await jsonRequest(modulesPatch, {
    url: "http://localhost/api/settings/modules",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId,
      incomingAccount: true,
      incomingConsent: true,
    }),
  });
  assert.equal(patch.response.status, 200);
}

function pagePayload(
  label: string,
  items: Array<{ name: string; barcode: string; quantity?: number }>,
) {
  return {
    label,
    dataUrl: tinyJpeg,
    items: items.map((item) => ({
      name: item.name,
      barcode: item.barcode,
      expiryYmd,
      quantity: item.quantity ?? 1,
    })),
  };
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ PATCH: modulesPatch } = await import(
    "../src/app/api/settings/modules/route"
  ));
  ({ POST: importPost } = await import("../src/app/api/documents/import/route"));
  ({ GET: incomingGet, POST: incomingPost } = await import(
    "../src/app/api/incoming/route"
  ));
  ({ GET: incomingDetailGet, PATCH: incomingPatch, DELETE: incomingDelete } =
    await import("../src/app/api/incoming/[id]/route"));
  ({ DELETE: incomingBulkDelete } = await import(
    "../src/app/api/incoming/route"
  ));
  ({ GET: forEntryGet } = await import("../src/app/api/incoming/for-entry/route"));
  ({ PATCH: inventoryPatch, POST: inventoryPost } = await import(
    "../src/app/api/inventory/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("incoming import requires pages and maps each page to its products", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_owner");
  await enableIncoming(store.id);

  const missingPages = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      items: [
        {
          name: "Milk",
          barcode: "111",
          expiryYmd,
          quantity: 1,
        },
      ],
    }),
  });
  assert.equal(missingPages.response.status, 400);

  const imported = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        pagePayload("Page 1", [{ name: "Milk", barcode: "5901111111111" }]),
        pagePayload("Page 2", [{ name: "Bread", barcode: "5902222222222" }]),
      ],
    }),
  });
  assert.equal(imported.response.status, 200);
  assert.equal(imported.data.created, 2);

  const docs = await db.incomingDocument.findMany({
    where: { storeId: store.id },
    include: { entries: true },
    orderBy: { fileLabel: "asc" },
  });
  assert.equal(docs.length, 2);
  assert.equal(docs[0]?.fileLabel, "Page 1");
  assert.equal(docs[0]?.entries.length, 1);
  assert.equal(docs[0]?.entries[0]?.productName, "Milk");
  assert.equal(docs[1]?.fileLabel, "Page 2");
  assert.equal(docs[1]?.entries[0]?.productName, "Bread");
  assert.equal(docs[0]?.supplierName, "Демо Доставчик ООД");
  assert.equal(docs[0]?.headerOcrStatus, "done");
});

test("incoming stays off: import without pages still works and stores nothing", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_off");

  const imported = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      items: [
        {
          name: "Yogurt",
          barcode: "5903333333333",
          expiryYmd,
          quantity: 2,
        },
      ],
    }),
  });
  assert.equal(imported.response.status, 200);
  assert.equal(await db.incomingDocument.count(), 0);
});

test("a merged expiry row lists every incoming document, including later imports", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_merge");
  await enableIncoming(store.id);

  const first = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [pagePayload("First", [{ name: "Milk", barcode: "5904444444444" }])],
    }),
  });
  assert.equal(first.response.status, 200);

  const second = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        pagePayload("Second", [
          { name: "Milk", barcode: "5904444444444", quantity: 3 },
        ]),
      ],
    }),
  });
  assert.equal(second.response.status, 200);
  assert.equal(second.data.merged, 1);

  const entry = await db.inventoryEntry.findFirstOrThrow({
    where: { storeId: store.id },
  });
  const listed = await jsonRequest(forEntryGet, {
    url: `http://localhost/api/incoming/for-entry?storeId=${store.id}&entryId=${entry.id}`,
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.data.documents.length, 2);
  for (const doc of listed.data.documents as Array<{
    uploadedAt?: string;
    journalYmd?: string;
    fileMime?: string;
  }>) {
    assert.equal(typeof doc.uploadedAt, "string");
    assert.ok(doc.uploadedAt);
    assert.match(String(doc.journalYmd), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof doc.fileMime, "string");
  }
});

test("manual add without a document has no incoming links", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_manual");
  await enableIncoming(store.id);

  const created = await jsonRequest(inventoryPost, {
    url: "http://localhost/api/inventory",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      barcode: "5905555555555",
      quantity: 1,
      expiryDate: expiryYmdToIso(expiryYmd),
      name: "Manual milk",
    }),
  });
  assert.equal(created.response.status, 201);
  const listed = await jsonRequest(forEntryGet, {
    url: `http://localhost/api/incoming/for-entry?storeId=${store.id}&entryId=${created.data.entry.id}`,
  });
  assert.equal(listed.data.documents.length, 0);
});

test("removing an expiry row keeps the incoming document", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_keep");
  await enableIncoming(store.id);

  await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [pagePayload("Keep", [{ name: "Cheese", barcode: "5906666666666" }])],
    }),
  });
  const entry = await db.inventoryEntry.findFirstOrThrow({
    where: { storeId: store.id },
  });
  const removed = await jsonRequest(inventoryPatch, {
    url: "http://localhost/api/inventory",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: entry.id,
      storeId: store.id,
      writeOffQuantity: 1,
    }),
  });
  assert.equal(removed.response.status, 200);

  const ymd = incomingCalendarYmd();
  const listed = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${ymd}`,
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.data.documents.length, 1);
  assert.equal(await db.incomingDocument.count({ where: { storeId: store.id } }), 1);
});

test("incoming journal is limited to the selected location", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await loginAs(client.id, storeA.id, "in_loc");
  await db.userStore.create({
    data: { userId: owner.id, storeId: storeB.id },
  });
  await enableIncoming(storeA.id);

  await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: storeA.id,
      pages: [pagePayload("A", [{ name: "Milk", barcode: "5907777777777" }])],
    }),
  });

  const ymd = incomingCalendarYmd();
  const listA = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${storeA.id}&date=${ymd}`,
  });
  const listB = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${storeB.id}&date=${ymd}`,
  });
  assert.equal(listA.data.documents.length, 1);
  assert.equal(listB.data.documents.length, 0);

  const strangerClient = await seedClientWithStore(db);
  await loginAs(
    strangerClient.id,
    strangerClient.stores[0]!.id,
    "in_stranger",
  );
  const forbidden = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${storeA.id}&date=${ymd}`,
  });
  assert.equal(forbidden.response.status, 403);
});

test("date-edit merge moves incoming links onto the surviving row", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_date");
  await enableIncoming(store.id);

  await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        {
          label: "Day A",
          dataUrl: tinyJpeg,
          items: [
            {
              name: "Milk",
              barcode: "5908888888888",
              expiryYmd: "2027-01-10",
              quantity: 1,
            },
          ],
        },
      ],
    }),
  });
  await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        {
          label: "Day B",
          dataUrl: tinyJpeg,
          items: [
            {
              name: "Milk",
              barcode: "5908888888888",
              expiryYmd: "2027-01-20",
              quantity: 2,
            },
          ],
        },
      ],
    }),
  });

  const later = await db.inventoryEntry.findFirstOrThrow({
    where: {
      storeId: store.id,
      expiryDate: new Date(expiryYmdToIso("2027-01-20")),
    },
  });
  const patched = await jsonRequest(inventoryPatch, {
    url: "http://localhost/api/inventory",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      entryId: later.id,
      storeId: store.id,
      expiryDate: expiryYmdToIso("2027-01-10"),
    }),
  });
  assert.equal(patched.response.status, 200);
  assert.equal(patched.data.merged, true);

  const survivor = await db.inventoryEntry.findFirstOrThrow({
    where: {
      storeId: store.id,
      removedAt: null,
      expiryDate: new Date(expiryYmdToIso("2027-01-10")),
    },
  });
  const listed = await jsonRequest(forEntryGet, {
    url: `http://localhost/api/incoming/for-entry?storeId=${store.id}&entryId=${survivor.id}`,
  });
  assert.equal(listed.data.documents.length, 2);
});

test("incoming import keeps PDF and CSV page copies", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_files");
  await enableIncoming(store.id);

  const pdf = Buffer.from("%PDF-1.4 incoming-file");
  const csv = Buffer.from("name,qty\nMilk,1\n");
  const imported = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        {
          label: "PDF page",
          dataUrl: `data:application/pdf;base64,${pdf.toString("base64")}`,
          items: [
            {
              name: "Pdf milk",
              barcode: "5901010101010",
              expiryYmd,
              quantity: 1,
            },
          ],
        },
        {
          label: "CSV page",
          dataUrl: `data:text/csv;base64,${csv.toString("base64")}`,
          items: [
            {
              name: "Csv milk",
              barcode: "5902020202020",
              expiryYmd,
              quantity: 1,
            },
          ],
        },
      ],
    }),
  });
  assert.equal(imported.response.status, 200);

  const docs = await db.incomingDocument.findMany({
    where: { storeId: store.id },
    orderBy: { fileLabel: "asc" },
  });
  assert.equal(docs.length, 2);
  assert.equal(docs[0]?.fileMime, "text/csv");
  assert.match(docs[0]?.filePath ?? "", /\.csv$/);
  assert.equal(docs[1]?.fileMime, "application/pdf");
  assert.match(docs[1]?.filePath ?? "", /\.pdf$/);
});

test("incoming detail can save a comment and extra photo", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_comment");
  await enableIncoming(store.id);

  await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [pagePayload("Note", [{ name: "Milk", barcode: "5909999999999" }])],
    }),
  });
  const doc = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
  });
  const patched = await jsonRequestWithId(incomingPatch, doc.id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      comment: "Broken crate",
      photoDataUrl: tinyJpeg,
    }),
  });
  assert.equal(patched.response.status, 200);
  assert.equal(patched.data.document.comment, "Broken crate");
  assert.equal(patched.data.document.photos.length, 1);

  const detail = await jsonRequestWithId(incomingDetailGet, doc.id, {
    url: `http://localhost/api/incoming/${doc.id}?storeId=${store.id}`,
  });
  assert.equal(detail.response.status, 200);
  assert.ok(detail.data.document.addedByName);
  assert.ok(detail.data.document.uploadedAt);
});

test("manual incoming add stores a document for the chosen day without expiry items", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_add_doc");
  await enableIncoming(store.id);

  const today = incomingCalendarYmd();
  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: "2026-12-20",
      pages: [
        {
          label: "Manual receipt",
          dataUrl: tinyJpeg,
        },
      ],
    }),
  });
  assert.equal(created.response.status, 200);
  assert.equal(created.data.documents.length, 1);
  assert.equal(created.data.documents[0].fileLabel, "Manual receipt");

  const stored = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
    include: { entries: true },
  });
  assert.equal(stored.journalYmd, "2026-12-20");
  assert.equal(stored.entries.length, 0);
  assert.equal(stored.headerOcrStatus, "done");
  assert.equal(stored.supplierName, "Демо Доставчик ООД");
  assert.equal(stored.documentNumber, "SR-1001");
  assert.equal(await db.inventoryEntry.count({ where: { storeId: store.id } }), 0);

  const past = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=2026-12-20`,
  });
  assert.equal(past.response.status, 200);
  assert.equal(past.data.documents.length, 1);

  const todayList = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${today}`,
  });
  assert.equal(todayList.data.documents.length, today === "2026-12-20" ? 1 : 0);

  const detail = await jsonRequestWithId(incomingDetailGet, stored.id, {
    url: `http://localhost/api/incoming/${stored.id}?storeId=${store.id}`,
  });
  assert.equal(detail.response.status, 200);
  assert.equal(detail.data.document.entries.length, 0);
  assert.ok(detail.data.document.addedByName);
});

test("manual incoming add is blocked when the module is off", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_add_off");

  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg }],
    }),
  });
  assert.equal(created.response.status, 403);
  assert.equal(await db.incomingDocument.count(), 0);
});

test("manual incoming add keeps a PDF copy", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_add_pdf");
  await enableIncoming(store.id);

  const pdf = Buffer.from("%PDF-1.4 incoming-manual");
  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [
        {
          label: "scan.pdf",
          dataUrl: `data:application/pdf;base64,${pdf.toString("base64")}`,
        },
      ],
    }),
  });
  assert.equal(created.response.status, 200);
  const stored = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
  });
  assert.equal(stored.fileMime, "application/pdf");
  assert.match(stored.filePath, /\.pdf$/);
  assert.equal(await db.inventoryEntry.count({ where: { storeId: store.id } }), 0);
});

test("incoming search finds documents by supplier or linked product on any day", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_search");
  await enableIncoming(store.id);

  const imported = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        pagePayload("Search page", [
          { name: "Search Yogurt", barcode: "5903333333333" },
        ]),
      ],
    }),
  });
  assert.equal(imported.response.status, 200);

  const stored = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
  });
  await db.incomingDocument.update({
    where: { id: stored.id },
    data: { journalYmd: "2026-12-01" },
  });
  const entry = await db.inventoryEntry.findFirstOrThrow({
    where: { storeId: store.id },
  });
  await db.inventoryEntry.update({
    where: { id: entry.id },
    data: { articul: "YOG-SEARCH", lot: "LOT-77" },
  });

  const todayMiss = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${incomingCalendarYmd()}`,
  });
  assert.equal(todayMiss.data.documents.length, 0);

  const bySupplier = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&q=${encodeURIComponent("Демо Доставчик")}`,
  });
  assert.equal(bySupplier.response.status, 200);
  assert.equal(bySupplier.data.documents.length, 1);

  const byProduct = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&q=${encodeURIComponent("Search Yogurt")}`,
  });
  assert.equal(byProduct.data.documents.length, 1);

  const byArticul = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&q=${encodeURIComponent("YOG-SEARCH")}`,
  });
  assert.equal(byArticul.data.documents.length, 1);

  const byLot = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&q=${encodeURIComponent("LOT-77")}`,
  });
  assert.equal(byLot.data.documents.length, 1);
});

test("incoming delete removes the copy and keeps the expiry item", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_delete");
  await enableIncoming(store.id);

  const imported = await jsonRequest(importPost, {
    url: "http://localhost/api/documents/import",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      pages: [
        pagePayload("Delete page", [
          { name: "Delete Milk", barcode: "5904444444444" },
        ]),
      ],
    }),
  });
  assert.equal(imported.response.status, 200);
  const stored = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
  });

  const deleted = await jsonRequestWithId(incomingDelete, stored.id, {
    url: `http://localhost/api/incoming/${stored.id}?storeId=${store.id}`,
    method: "DELETE",
  });
  assert.equal(deleted.response.status, 200);
  const hidden = await db.incomingDocument.findFirstOrThrow({
    where: { storeId: store.id },
  });
  assert.ok(hidden.removedAt);
  assert.equal(hidden.filePath, stored.filePath);
  const listed = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${incomingCalendarYmd()}`,
  });
  assert.equal(listed.data.documents.length, 0);
  assert.equal(await db.inventoryEntry.count({ where: { storeId: store.id } }), 1);
  const removedAudit = await db.auditLog.findFirst({
    where: { event: "incoming_removed", entityId: stored.id },
  });
  assert.ok(removedAudit);
});

test("incoming bulk delete removes selected documents only", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_bulk_del");
  await enableIncoming(store.id);

  const first = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Keep me" }],
    }),
  });
  const second = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Drop me" }],
    }),
  });
  assert.equal(first.response.status, 200);
  assert.equal(second.response.status, 200);
  const dropId = second.data.documents[0].id as string;

  const deleted = await jsonRequest(incomingBulkDelete, {
    url: "http://localhost/api/incoming",
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, ids: [dropId] }),
  });
  assert.equal(deleted.response.status, 200);
  assert.equal(deleted.data.deleted, 1);
  const left = await db.incomingDocument.findMany({
    where: { storeId: store.id, removedAt: null },
  });
  assert.equal(left.length, 1);
  assert.equal(left[0]?.fileLabel, "Keep me");
  const dropped = await db.incomingDocument.findUnique({ where: { id: dropId } });
  assert.ok(dropped?.removedAt);
});

test("owner can restore a soft-deleted incoming document from activity", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_restore");
  await enableIncoming(store.id);

  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Restore me" }],
    }),
  });
  assert.equal(created.response.status, 200);
  const docId = created.data.documents[0].id as string;
  const added = await db.auditLog.findFirst({
    where: { event: "incoming_added", storeId: store.id },
  });
  assert.ok(added);

  const deleted = await jsonRequestWithId(incomingDelete, docId, {
    url: `http://localhost/api/incoming/${docId}?storeId=${store.id}`,
    method: "DELETE",
  });
  assert.equal(deleted.response.status, 200);

  const { GET: activityGet } = await import(
    "../src/app/api/team/activity-log/route"
  );
  const { POST: activityRevertPost } = await import(
    "../src/app/api/team/activity-log/revert/route"
  );
  const activity = await jsonRequest(activityGet, {
    url: "http://localhost/api/team/activity-log?filter=incoming",
  });
  assert.equal(activity.response.status, 200);
  const events = (activity.data.entries as Array<{ event: string }>).map(
    (row) => row.event,
  );
  assert.ok(events.includes("incoming_added"));
  assert.ok(events.includes("incoming_removed"));
  assert.ok(!events.includes("inventory_added"));

  const removeRow = (
    activity.data.entries as Array<{
      id: string;
      event: string;
      revertible?: boolean;
    }>
  ).find((row) => row.event === "incoming_removed");
  assert.equal(removeRow?.revertible, true);

  const reverted = await jsonRequest(activityRevertPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ auditId: removeRow!.id }),
  });
  assert.equal(reverted.response.status, 200, JSON.stringify(reverted.data));

  const restored = await db.incomingDocument.findUnique({ where: { id: docId } });
  assert.equal(restored?.removedAt, null);
  const listed = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${incomingCalendarYmd()}`,
  });
  assert.equal(listed.data.documents.length, 1);
});

test("staff can add incoming documents but cannot delete them", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_staff_owner");
  await enableIncoming(store.id);

  await loginAs(client.id, store.id, "in_staff_member", "MEMBER");

  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Staff add" }],
    }),
  });
  assert.equal(created.response.status, 200, JSON.stringify(created.data));
  const docId = created.data.documents[0].id as string;

  const listed = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${incomingCalendarYmd()}`,
  });
  assert.equal(listed.response.status, 200);
  assert.equal(listed.data.documents.length, 1);

  const single = await jsonRequestWithId(incomingDelete, docId, {
    url: `http://localhost/api/incoming/${docId}?storeId=${store.id}`,
    method: "DELETE",
  });
  assert.equal(single.response.status, 403);

  const bulk = await jsonRequest(incomingBulkDelete, {
    url: "http://localhost/api/incoming",
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId: store.id, ids: [docId] }),
  });
  assert.equal(bulk.response.status, 403);

  const kept = await db.incomingDocument.findUnique({ where: { id: docId } });
  assert.equal(kept?.removedAt, null);
  const stillListed = await jsonRequest(incomingGet, {
    url: `http://localhost/api/incoming?storeId=${store.id}&date=${incomingCalendarYmd()}`,
  });
  assert.equal(stillListed.data.documents.length, 1);
});

test("store manager can delete an incoming document", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_mgr_owner");
  await enableIncoming(store.id);

  await loginAs(client.id, store.id, "in_mgr", "STORE_MANAGER");
  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Manager delete" }],
    }),
  });
  assert.equal(created.response.status, 200);
  const docId = created.data.documents[0].id as string;

  const deleted = await jsonRequestWithId(incomingDelete, docId, {
    url: `http://localhost/api/incoming/${docId}?storeId=${store.id}`,
    method: "DELETE",
  });
  assert.equal(deleted.response.status, 200);
  const hidden = await db.incomingDocument.findUnique({ where: { id: docId } });
  assert.ok(hidden?.removedAt);
});

test("incoming purge removes soft-deleted copies after three months", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  await loginAs(client.id, store.id, "in_purge");
  await enableIncoming(store.id);

  const created = await jsonRequest(incomingPost, {
    url: "http://localhost/api/incoming",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      date: incomingCalendarYmd(),
      pages: [{ dataUrl: tinyJpeg, label: "Purge me" }],
    }),
  });
  assert.equal(created.response.status, 200);
  const docId = created.data.documents[0].id as string;
  await jsonRequestWithId(incomingDelete, docId, {
    url: `http://localhost/api/incoming/${docId}?storeId=${store.id}`,
    method: "DELETE",
  });

  const { purgeRemovedIncomingDocuments } = await import(
    "../src/lib/incoming-control"
  );
  assert.equal(await purgeRemovedIncomingDocuments(new Date()), 0);
  assert.ok(await db.incomingDocument.findUnique({ where: { id: docId } }));

  const old = new Date();
  old.setMonth(old.getMonth() - 4);
  await db.incomingDocument.update({
    where: { id: docId },
    data: { removedAt: old },
  });
  assert.equal(await purgeRemovedIncomingDocuments(new Date()), 1);
  assert.equal(
    await db.incomingDocument.findUnique({ where: { id: docId } }),
    null,
  );
});
