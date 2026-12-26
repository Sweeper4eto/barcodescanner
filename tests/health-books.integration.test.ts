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
let modulesPatch: (request: Request) => Promise<Response>;
let healthGet: (request: Request) => Promise<Response>;
let healthPost: (request: Request) => Promise<Response>;
let healthPatch: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;
let healthDelete: (
  request: Request,
  context: { params: Promise<{ id: string }> },
) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/health-books", init),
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
    new Request(init.url ?? `http://localhost/api/health-books/${id}`, init),
    { params: Promise.resolve({ id }) },
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

async function enableHealthBooks(storeId: string) {
  const patch = await jsonRequest(modulesPatch, {
    url: "http://localhost/api/settings/modules",
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ storeId, healthBooksAccount: true }),
  });
  assert.equal(patch.response.status, 200);
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ PATCH: modulesPatch } = await import(
    "../src/app/api/settings/modules/route"
  ));
  ({ GET: healthGet, POST: healthPost } = await import(
    "../src/app/api/health-books/route"
  ));
  ({ PATCH: healthPatch, DELETE: healthDelete } = await import(
    "../src/app/api/health-books/[id]/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("health books stay hidden until the account master is on", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_owner0");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner One" },
  });
  const login = await loginUser("hb_owner0", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);

  const blocked = await jsonRequest(healthGet);
  assert.equal(blocked.response.status, 404);
});

test("owner list starts empty, candidates are addable, list sorts by expiry", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_owner1");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner One" },
  });
  const staff = await seedUserWithAccess(db, client.id, store.id, "hb_staff1");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER", displayName: "Staff Two" },
  });
  const login = await loginUser("hb_owner1", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  await enableHealthBooks(store.id);

  const listed = await jsonRequest(healthGet);
  assert.equal(listed.response.status, 200);
  assert.equal((listed.data.people as unknown[]).length, 0);
  const candidateNames = (
    listed.data.candidates as Array<{ name: string; userId: string }>
  ).map((row) => row.name);
  assert.ok(candidateNames.includes("Owner One"));
  assert.ok(candidateNames.includes("Staff Two"));

  const created = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Petya Georgieva",
      expiresOn: "2027-03-01",
      storeIds: [store.id],
    }),
  });
  assert.equal(created.response.status, 200);
  assert.equal(created.data.person.name, "Petya Georgieva");
  const personId = created.data.person.id as string;

  const later = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Ana Ivanova",
      expiresOn: "2027-01-10",
      storeIds: [store.id],
    }),
  });
  assert.equal(later.response.status, 200);

  const addedStaff = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Staff Two",
      userId: staff.id,
      expiresOn: "2027-06-01",
    }),
  });
  assert.equal(addedStaff.response.status, 200);
  assert.equal(addedStaff.data.person.userId, staff.id);

  const sorted = await jsonRequest(healthGet);
  const datedPeople = (
    sorted.data.people as Array<{ name: string; expiresOn: string | null }>
  ).filter((row) => row.expiresOn);
  assert.deepEqual(
    datedPeople.map((row) => row.name),
    ["Ana Ivanova", "Petya Georgieva", "Staff Two"],
  );
  const remainingCandidates = (
    sorted.data.candidates as Array<{ name: string }>
  ).map((row) => row.name);
  assert.equal(remainingCandidates.includes("Staff Two"), false);
  assert.ok(remainingCandidates.includes("Owner One"));

  const edited = await jsonRequestWithId(healthPatch, personId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Petia Georgieva",
      expiresOn: "2027-04-01",
    }),
  });
  assert.equal(edited.response.status, 200);
  assert.equal(edited.data.person.name, "Petia Georgieva");
  assert.equal(edited.data.person.expiresOn, "2027-04-01");

  const removed = await jsonRequestWithId(healthDelete, personId, {
    method: "DELETE",
  });
  assert.equal(removed.response.status, 200);
  const afterDelete = await jsonRequest(healthGet);
  assert.equal(
    (afterDelete.data.people as Array<{ id: string }>).some(
      (row) => row.id === personId,
    ),
    false,
  );

  const staffPersonId = addedStaff.data.person.id as string;
  const removedStaff = await jsonRequestWithId(healthDelete, staffPersonId, {
    method: "DELETE",
  });
  assert.equal(removedStaff.response.status, 200);
  const afterStaffDelete = await jsonRequest(healthGet);
  assert.equal(
    (afterStaffDelete.data.people as Array<{ userId: string | null }>).some(
      (row) => row.userId === staff.id,
    ),
    false,
  );
  assert.ok(
    (afterStaffDelete.data.candidates as Array<{ userId: string }>).some(
      (row) => row.userId === staff.id,
    ),
  );
});

test("store manager sees only people from managed locations", async () => {
  const client = await seedClientWithStore(db);
  const storeA = client.stores[0]!;
  const storeB = await db.store.create({
    data: { clientId: client.id, name: "Store B", monthlyFee: 20 },
  });
  const owner = await seedUserWithAccess(db, client.id, storeA.id, "hb_owner2");
  await db.userStore.create({ data: { userId: owner.id, storeId: storeB.id } });
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner Two" },
  });
  const staffA = await seedUserWithAccess(db, client.id, storeA.id, "hb_staffA");
  await db.user.update({
    where: { id: staffA.id },
    data: { clientRole: "MEMBER", displayName: "Staff A" },
  });
  const staffB = await seedUserWithAccess(db, client.id, storeB.id, "hb_staffB");
  await db.user.update({
    where: { id: staffB.id },
    data: { clientRole: "MEMBER", displayName: "Staff B" },
  });
  const manager = await seedUserWithAccess(
    db,
    client.id,
    storeA.id,
    "hb_manager",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER", displayName: "Manager A" },
  });

  const ownerLogin = await loginUser("hb_owner2", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableHealthBooks(storeA.id);

  const ownerList = await jsonRequest(healthGet);
  assert.equal((ownerList.data.people as unknown[]).length, 0);
  const ownerCandidates = (
    ownerList.data.candidates as Array<{ name: string }>
  ).map((row) => row.name);
  assert.ok(ownerCandidates.includes("Staff A"));
  assert.ok(ownerCandidates.includes("Staff B"));
  assert.ok(ownerCandidates.includes("Manager A"));

  const addA = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Staff A",
      userId: staffA.id,
      expiresOn: "2027-05-01",
    }),
  });
  assert.equal(addA.response.status, 200);
  const addB = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Staff B",
      userId: staffB.id,
      expiresOn: "2027-05-02",
    }),
  });
  assert.equal(addB.response.status, 200);
  const addManager = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Manager A",
      userId: manager.id,
      expiresOn: "2027-05-03",
    }),
  });
  assert.equal(addManager.response.status, 200);
  const addOwner = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Owner Two",
      userId: owner.id,
      expiresOn: "2027-05-04",
    }),
  });
  assert.equal(addOwner.response.status, 200);

  const managerLogin = await loginUser("hb_manager", "password123");
  assert.ok(managerLogin.ok);
  await setMockSession(managerLogin.token);
  const managerList = await jsonRequest(healthGet);
  assert.equal(managerList.response.status, 200);
  const managerNames = (
    managerList.data.people as Array<{ name: string }>
  ).map((row) => row.name);
  assert.ok(managerNames.includes("Staff A"));
  assert.ok(managerNames.includes("Manager A"));
  assert.ok(managerNames.includes("Owner Two"));
  assert.equal(managerNames.includes("Staff B"), false);
  const managerCandidates = (
    managerList.data.candidates as Array<{ name: string }>
  ).map((row) => row.name);
  assert.equal(managerCandidates.includes("Staff B"), false);
});

test("team people use Name, then username, and custom people keep a typed name", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_owner4");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner Four" },
  });
  const named = await seedUserWithAccess(db, client.id, store.id, "hb_named");
  await db.user.update({
    where: { id: named.id },
    data: { clientRole: "MEMBER", displayName: "Named Staff" },
  });
  const unnamed = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "hb_unnamed",
  );
  await db.user.update({
    where: { id: unnamed.id },
    data: { clientRole: "MEMBER", displayName: null },
  });
  const login = await loginUser("hb_owner4", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  await enableHealthBooks(store.id);

  const listed = await jsonRequest(healthGet);
  const candidates = listed.data.candidates as Array<{
    name: string;
    userId: string;
  }>;
  assert.equal(
    candidates.find((row) => row.userId === named.id)?.name,
    "Named Staff",
  );
  assert.equal(
    candidates.find((row) => row.userId === unnamed.id)?.name,
    "hb_unnamed",
  );

  const addedNamed = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Named Staff Book",
      userId: named.id,
      expiresOn: "2027-07-01",
    }),
  });
  assert.equal(addedNamed.response.status, 200);
  assert.equal(addedNamed.data.person.name, "Named Staff Book");

  const addedUnnamed = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      userId: unnamed.id,
      expiresOn: "2027-07-02",
    }),
  });
  assert.equal(addedUnnamed.response.status, 200);
  assert.equal(addedUnnamed.data.person.name, "hb_unnamed");

  const custom = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Petya Georgieva",
      expiresOn: "2027-07-03",
      storeIds: [store.id],
    }),
  });
  assert.equal(custom.response.status, 200);
  assert.equal(custom.data.person.name, "Petya Georgieva");

  await db.user.update({
    where: { id: named.id },
    data: { displayName: "Named Staff Updated" },
  });
  const afterRename = await jsonRequest(healthGet);
  const people = afterRename.data.people as Array<{
    name: string;
    userId: string | null;
  }>;
  assert.equal(
    people.find((row) => row.userId === named.id)?.name,
    "Named Staff Book",
  );
  assert.equal(
    people.find((row) => row.userId === unnamed.id)?.name,
    "hb_unnamed",
  );
  assert.equal(
    people.find((row) => row.userId == null)?.name,
    "Petya Georgieva",
  );

  const namedId = addedNamed.data.person.id as string;
  const editedName = await jsonRequestWithId(healthPatch, namedId, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Named Staff Edited",
      expiresOn: "2027-08-01",
    }),
  });
  assert.equal(editedName.response.status, 200);
  assert.equal(editedName.data.person.name, "Named Staff Edited");
  assert.equal(editedName.data.person.expiresOn, "2027-08-01");
});

test("health books accept a recent past date and reject dates outside the picker window", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_owner5");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER", displayName: "Owner Five" },
  });
  const login = await loginUser("hb_owner5", "password123");
  assert.ok(login.ok);
  await setMockSession(login.token);
  await enableHealthBooks(store.id);

  const past = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Past Book",
      expiresOn: "2026-12-10",
      storeIds: [store.id],
    }),
  });
  assert.equal(past.response.status, 200);
  assert.equal(past.data.person.expiresOn, "2026-12-10");

  const tooOld = await jsonRequest(healthPost, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Too Old",
      expiresOn: "2020-01-01",
      storeIds: [store.id],
    }),
  });
  assert.equal(tooOld.response.status, 400);
});

test("staff cannot open health books", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hb_owner3");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const staff = await seedUserWithAccess(db, client.id, store.id, "hb_staff3");
  await db.user.update({
    where: { id: staff.id },
    data: { clientRole: "MEMBER" },
  });
  const ownerLogin = await loginUser("hb_owner3", "password123");
  assert.ok(ownerLogin.ok);
  await setMockSession(ownerLogin.token);
  await enableHealthBooks(store.id);

  const staffLogin = await loginUser("hb_staff3", "password123");
  assert.ok(staffLogin.ok);
  await setMockSession(staffLogin.token);
  const blocked = await jsonRequest(healthGet);
  assert.equal(blocked.response.status, 403);
});
