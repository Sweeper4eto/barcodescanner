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
import {
  addDaysYmd,
  formatYmd,
  mondayOfWeek,
  monthStartYmd,
} from "../src/lib/schedule";
import {
  nextMonthStartYmd,
  previousYearMonths,
} from "../src/lib/schedule-month-hours-summary";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let hoursGet: (request: Request) => Promise<Response>;

async function jsonRequest(
  handler: (request: Request) => Promise<Response>,
  init: RequestInit & { url?: string } = {},
) {
  const response = await handler(
    new Request(init.url ?? "http://localhost/api/team/users/hours", init),
  );
  const data = await response.json().catch(() => null);
  return { response, data };
}

function dayIndexFor(weekStart: string, ymd: string): number {
  const start = new Date(`${weekStart}T00:00:00`);
  const day = new Date(`${ymd}T00:00:00`);
  return Math.round((day.getTime() - start.getTime()) / 86_400_000);
}

async function addShift(input: {
  storeId: string;
  userId: string;
  ymd: string;
  startMin: number;
  endMin: number;
}) {
  const weekStart = mondayOfWeek(new Date(`${input.ymd}T00:00:00`));
  const week = await db.storeScheduleWeek.upsert({
    where: { storeId_weekStart: { storeId: input.storeId, weekStart } },
    create: { storeId: input.storeId, weekStart, mode: "manual", status: "DRAFT" },
    update: {},
  });
  await db.scheduleShift.create({
    data: {
      weekId: week.id,
      userId: input.userId,
      dayIndex: dayIndexFor(weekStart, input.ymd),
      startMin: input.startMin,
      endMin: input.endMin,
    },
  });
}

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ GET: hoursGet } = await import("../src/app/api/team/users/hours/route"));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("GET /api/team/users/hours returns worked, projected and 12-month history", async () => {
  const client = await seedClientWithStore(db);
  const store = client.stores[0]!;
  const owner = await seedUserWithAccess(db, client.id, store.id, "hours_owner");
  await db.user.update({
    where: { id: owner.id },
    data: { clientRole: "OWNER" },
  });
  const member = await seedUserWithAccess(db, client.id, store.id, "hours_member");

  const today = new Date();
  const todayYmd = formatYmd(today);
  const monthStart = monthStartYmd(today);
  const yesterdayYmd = addDaysYmd(todayYmd, -1);
  const monthEndYmd = addDaysYmd(nextMonthStartYmd(monthStart), -1);

  await addShift({
    storeId: store.id,
    userId: member.id,
    ymd: yesterdayYmd,
    startMin: 8 * 60,
    endMin: 12 * 60,
  });
  if (monthEndYmd > todayYmd) {
    await addShift({
      storeId: store.id,
      userId: member.id,
      ymd: monthEndYmd,
      startMin: 9 * 60,
      endMin: 12 * 60,
    });
  }

  const login = await loginUser("hours_owner", "password123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const { response, data } = await jsonRequest(hoursGet, {
    url: `http://localhost/api/team/users/hours?userId=${member.id}`,
  });
  assert.equal(response.status, 200);
  assert.equal(data.userId, member.id);
  assert.equal(Array.isArray(data.history), true);
  assert.equal(data.history.length, 12);
  assert.deepEqual(
    data.history.map((row: { month: string }) => row.month),
    previousYearMonths(todayYmd),
  );

  if (yesterdayYmd >= monthStart) {
    assert.equal(data.hoursThisMonthMin, 4 * 60);
  } else {
    assert.equal(data.hoursThisMonthMin, 0);
    assert.equal(data.history[0].hoursWorkedMin, 4 * 60);
  }

  const projectedFromMonth = yesterdayYmd >= monthStart ? 4 * 60 : 0;
  const projectedFuture = monthEndYmd > todayYmd ? 3 * 60 : 0;
  assert.equal(
    data.hoursProjectedThisMonthMin,
    projectedFromMonth + projectedFuture,
  );
  assert.ok(data.hoursProjectedThisMonthMin >= data.hoursThisMonthMin);
});
