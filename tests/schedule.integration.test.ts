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
import { mondayOfWeek, SCHEDULE_CLOSE_MIN, SCHEDULE_OPEN_MIN } from "../src/lib/schedule";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let scheduleGet: (request: Request) => Promise<Response>;
let schedulePatch: (request: Request) => Promise<Response>;
let schedulePut: ((request: Request) => Promise<Response>) | undefined;
let scheduleAccessGet: (request: Request) => Promise<Response>;
let scheduleAccessPatch: (request: Request) => Promise<Response>;
let scheduleBoardStoresGet: (request: Request) => Promise<Response>;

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

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  const scheduleRoute = await import("../src/app/api/schedule/route");
  scheduleGet = scheduleRoute.GET;
  schedulePatch = scheduleRoute.PATCH;
  schedulePut = scheduleRoute.PUT;
  ({ GET: scheduleAccessGet, PATCH: scheduleAccessPatch } = await import(
    "../src/app/api/team/schedule-access/route"
  ));
  ({ GET: scheduleBoardStoresGet } = await import(
    "../src/app/api/schedule/board-stores/route"
  ));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

async function seedScheduleTeam(access: "private" | "public" | "disabled" = "public") {
  const client = await seedClientWithStore(db);
  await db.client.update({
    where: { id: client.id },
    data: { scheduleAccess: access, scheduleEnabled: true },
  });
  const store = client.stores[0]!;
  await db.store.update({
    where: { id: store.id },
    data: { scheduleAccess: access },
  });
  const owner = await seedUserWithAccess(db, client.id, store.id, "sched_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const member = await seedUserWithAccess(db, client.id, store.id, "sched_member");
  await db.user.update({
    where: { id: member.id },
    data: { clientRole: "MEMBER" },
  });
  return { client, store, owner, member, weekStart: mondayOfWeek() };
}

test("schedule PUT desired-hours endpoint is removed", () => {
  assert.equal(typeof schedulePut, "undefined");
});

test("GET /api/schedule returns week without preferences for owners", async () => {
  const { store, weekStart } = await seedScheduleTeam("private");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response, data } = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${store.id}&weekStart=${weekStart}`,
  });
  assert.equal(response.status, 200);
  assert.equal(data.week.storeId, store.id);
  assert.equal(data.week.weekStart, weekStart);
  assert.equal(data.me.isOwner, true);
  assert.ok(Array.isArray(data.days));
  assert.equal(data.days.length, 7);
  assert.ok(Array.isArray(data.shifts));
  assert.equal(Object.hasOwn(data, "preferences"), false);
});

test("GET /api/schedule blocks members when access is private", async () => {
  const { store, weekStart } = await seedScheduleTeam("private");
  const login = await loginUser("sched_member", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response } = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${store.id}&weekStart=${weekStart}`,
  });
  assert.equal(response.status, 403);
});

test("see-all lets members view every non-disabled account location", async () => {
  const { client, store, member, weekStart } = await seedScheduleTeam("public");
  const privateStore = await db.store.create({
    data: {
      name: "Store Private",
      clientId: client.id,
      monthlyFee: 20,
      scheduleAccess: "private",
    },
  });
  await db.userStore.create({
    data: { userId: member.id, storeId: privateStore.id },
  });
  await db.client.update({
    where: { id: client.id },
    data: { scheduleSeeAllStores: true },
  });

  const login = await loginUser("sched_member", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const board = await jsonRequest(scheduleBoardStoresGet, {
    url: `http://localhost/api/schedule/board-stores?storeId=${store.id}`,
  });
  assert.equal(board.response.status, 200);
  assert.deepEqual(
    (board.data.stores as Array<{ id: string }>).map((row) => row.id).sort(),
    [store.id, privateStore.id].sort(),
  );
  assert.ok(
    (board.data.stores as Array<{ canEdit: boolean }>).every(
      (row) => row.canEdit === false,
    ),
  );

  const privateWeek = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${privateStore.id}&weekStart=${weekStart}`,
  });
  assert.equal(privateWeek.response.status, 200);
  assert.equal(privateWeek.data.week.storeId, privateStore.id);
  assert.equal(privateWeek.data.me.isOwner, false);

  const disabledStore = await db.store.create({
    data: {
      name: "Store Off",
      clientId: client.id,
      monthlyFee: 20,
      scheduleAccess: "disabled",
    },
  });
  const boardAfterOff = await jsonRequest(scheduleBoardStoresGet, {
    url: `http://localhost/api/schedule/board-stores?storeId=${store.id}`,
  });
  assert.equal(
    (boardAfterOff.data.stores as Array<{ id: string }>).some(
      (row) => row.id === disabledStore.id,
    ),
    false,
  );
  const disabledWeek = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${disabledStore.id}&weekStart=${weekStart}`,
  });
  assert.equal(disabledWeek.response.status, 403);
});

test("GET /api/schedule allows members when access is public", async () => {
  const { store, weekStart } = await seedScheduleTeam("public");
  const login = await loginUser("sched_member", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response, data } = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${store.id}&weekStart=${weekStart}`,
  });
  assert.equal(response.status, 200);
  assert.equal(data.me.isOwner, false);
  assert.equal(Object.hasOwn(data, "preferences"), false);
});

test("PATCH runAuto is no longer accepted", async () => {
  const { store, weekStart } = await seedScheduleTeam("public");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response } = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex: 0,
      action: "runAuto",
    }),
  });
  assert.equal(response.status, 400);
});

test("PATCH setParticipant excludes member and clears their shift", async () => {
  const { store, member, weekStart } = await seedScheduleTeam("public");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const dayIndex = 2;
  await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setShifts",
      shifts: [
        {
          userId: member.id,
          dayIndex,
          startMin: 10 * 60,
          endMin: 16 * 60,
        },
      ],
    }),
  });

  const excluded = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setParticipant",
      userId: member.id,
      scheduleParticipant: false,
    }),
  });
  assert.equal(excluded.response.status, 200);
  const day = excluded.data.days.find((d: { dayIndex: number }) => d.dayIndex === dayIndex);
  assert.ok(day.excludedUserIds.includes(member.id));
  assert.equal(
    excluded.data.shifts.some(
      (s: { userId: string; dayIndex: number }) =>
        s.userId === member.id && s.dayIndex === dayIndex,
    ),
    false,
  );
});

test("PATCH setShifts stays editable and auto-finalizes", async () => {
  const { store, weekStart, owner, member } = await seedScheduleTeam("public");
  const ownerLogin = await loginUser("sched_owner", "password123");
  assert.equal(ownerLogin.ok, true);
  if (!ownerLogin.ok) return;
  await setMockSession(ownerLogin.token);

  const dayIndex = 1;
  const saved = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setShifts",
      shifts: [
        {
          userId: member.id,
          dayIndex,
          startMin: 10 * 60,
          endMin: 16 * 60,
        },
      ],
    }),
  });
  assert.equal(saved.response.status, 200);
  assert.equal(
    saved.data.days.find((d: { dayIndex: number }) => d.dayIndex === dayIndex)
      ?.status,
    "FINALIZED",
  );
  assert.equal(
    saved.data.shifts.some(
      (s: { userId: string; dayIndex: number }) =>
        s.userId === member.id && s.dayIndex === dayIndex,
    ),
    true,
  );

  const again = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setShifts",
      shifts: [
        {
          userId: owner.id,
          dayIndex,
          startMin: 8 * 60,
          endMin: 14 * 60,
        },
      ],
    }),
  });
  assert.equal(again.response.status, 200);
  assert.equal(
    again.data.days.find((d: { dayIndex: number }) => d.dayIndex === dayIndex)
      ?.status,
    "FINALIZED",
  );
});

test("members cannot PATCH schedule", async () => {
  const { store, weekStart, member } = await seedScheduleTeam("public");
  const login = await loginUser("sched_member", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response } = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex: 0,
      action: "setShifts",
      shifts: [
        {
          userId: member.id,
          dayIndex: 0,
          startMin: SCHEDULE_OPEN_MIN,
          endMin: SCHEDULE_OPEN_MIN + 120,
        },
      ],
    }),
  });
  assert.equal(response.status, 403);
});

test("PATCH setShifts rejects userIds outside the store client", async () => {
  const { store, member, weekStart } = await seedScheduleTeam("public");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response } = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex: 0,
      action: "setShifts",
      shifts: [
        {
          userId: member.id,
          dayIndex: 0,
          startMin: SCHEDULE_OPEN_MIN,
          endMin: SCHEDULE_OPEN_MIN + 120,
        },
        {
          userId: "foreign-user-id-not-in-client",
          dayIndex: 0,
          startMin: SCHEDULE_OPEN_MIN + 120,
          endMin: SCHEDULE_CLOSE_MIN,
        },
      ],
    }),
  });
  assert.equal(response.status, 403);
});

test("store manager schedules only managed store with assigned staff", async () => {
  const { client, store, weekStart } = await seedScheduleTeam("public");
  const otherStore = await db.store.create({
    data: {
      clientId: client.id,
      name: "Other Store",
      scheduleAccess: "public",
      active: true,
    },
  });
  const manager = await seedUserWithAccess(
    db,
    client.id,
    store.id,
    "sched_manager",
  );
  await db.user.update({
    where: { id: manager.id },
    data: { clientRole: "STORE_MANAGER" },
  });
  const onlyOther = await seedUserWithAccess(
    db,
    client.id,
    otherStore.id,
    "sched_other_only",
  );
  await db.user.update({
    where: { id: onlyOther.id },
    data: { clientRole: "MEMBER" },
  });

  const login = await loginUser("sched_manager", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const week = await jsonRequest(scheduleGet, {
    url: `http://localhost/api/schedule?storeId=${store.id}&weekStart=${weekStart}`,
  });
  assert.equal(week.response.status, 200);
  assert.equal(week.data.me.isOwner, true);
  const staffIds = (week.data.staff as { id: string }[]).map((s) => s.id);
  assert.ok(staffIds.includes(manager.id));
  assert.equal(staffIds.includes(onlyOther.id), false);

  const forbiddenStore = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: otherStore.id,
      weekStart,
      dayIndex: 0,
      action: "setShifts",
      shifts: [
        {
          userId: onlyOther.id,
          dayIndex: 0,
          startMin: SCHEDULE_OPEN_MIN,
          endMin: SCHEDULE_OPEN_MIN + 120,
        },
      ],
    }),
  });
  assert.equal(forbiddenStore.response.status, 403);

  const unassigned = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex: 0,
      action: "setShifts",
      shifts: [
        {
          userId: onlyOther.id,
          dayIndex: 0,
          startMin: SCHEDULE_OPEN_MIN,
          endMin: SCHEDULE_OPEN_MIN + 120,
        },
      ],
    }),
  });
  assert.equal(unassigned.response.status, 403);

  const ok = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex: 1,
      action: "setShifts",
      shifts: [
        {
          userId: manager.id,
          dayIndex: 1,
          startMin: SCHEDULE_OPEN_MIN,
          endMin: SCHEDULE_OPEN_MIN + 180,
        },
      ],
    }),
  });
  assert.equal(ok.response.status, 200, JSON.stringify(ok.data));
});

test("team schedule-access can switch public/private/disabled", async () => {
  const { client } = await seedScheduleTeam("private");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const current = await jsonRequest(scheduleAccessGet, {
    url: "http://localhost/api/team/schedule-access",
  });
  assert.equal(current.response.status, 200);
  assert.equal(current.data.scheduleAccess, "private");

  const toPublic = await jsonRequest(scheduleAccessPatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scheduleAccess: "public" }),
  });
  assert.equal(toPublic.response.status, 200);
  assert.equal(toPublic.data.scheduleAccess, "public");

  const stored = await db.client.findUnique({ where: { id: client.id } });
  assert.equal(stored?.scheduleAccess, "public");

  const accessLogs = await db.auditLog.findMany({
    where: { event: "schedule_settings_updated" },
  });
  assert.equal(accessLogs.length, 1);
  assert.match(accessLogs[0]!.details, /access private → public/);
});

test("schedule PATCH writes audit rows for shifts, participant, finalize and reopen", async () => {
  const { store, member, weekStart } = await seedScheduleTeam("public");
  const login = await loginUser("sched_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const dayIndex = 1;
  const saved = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setShifts",
      shifts: [
        {
          userId: member.id,
          dayIndex,
          startMin: 10 * 60,
          endMin: 16 * 60,
        },
      ],
    }),
  });
  assert.equal(saved.response.status, 200);

  const excluded = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "setParticipant",
      userId: member.id,
      scheduleParticipant: false,
    }),
  });
  assert.equal(excluded.response.status, 200);

  const reopened = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "reopen",
    }),
  });
  assert.equal(reopened.response.status, 200);

  const finalized = await jsonRequest(schedulePatch, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      storeId: store.id,
      weekStart,
      dayIndex,
      action: "finalize",
    }),
  });
  assert.equal(finalized.response.status, 200);

  const rows = await db.auditLog.findMany({
    where: { storeId: store.id },
    orderBy: { occurredAt: "asc" },
  });
  const events = rows.map((row) => row.event);
  assert.deepEqual(events, [
    "schedule_shifts_updated",
    "schedule_participant_updated",
    "schedule_day_reopened",
    "schedule_day_finalized",
  ]);
  assert.match(rows[0]!.details, /sched_member 10:00-16:00/);
  assert.match(rows[1]!.details, /schedule participant off/);
  assert.equal(rows.every((row) => row.username === "sched_owner"), true);
});
