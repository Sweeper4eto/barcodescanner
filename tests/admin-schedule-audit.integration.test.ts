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
  setupTestEnv,
} from "./helpers/db";

setupTestEnv();
migrateTestDb();

let db: PrismaClient;
let loginUser: typeof import("../src/lib/auth").loginUser;
let clientsPatch: (request: Request) => Promise<Response>;

test.before(async () => {
  ({ db } = await import("../src/lib/db"));
  ({ loginUser } = await import("../src/lib/auth"));
  ({ PATCH: clientsPatch } = await import("../src/app/api/admin/clients/route"));
});

test.beforeEach(async () => {
  clearMockCookie();
  await resetTestDb(db);
  await seedAdmin(db);
});

test("admin scheduleEnabled change is written to the audit log", async () => {
  const client = await seedClientWithStore(db);
  await db.client.update({
    where: { id: client.id },
    data: { scheduleEnabled: true },
  });
  const login = await loginUser("admin", "admin123");
  assert.equal(login.ok, true);
  if (!login.ok) return;
  await setMockSession(login.token);

  const response = await clientsPatch(
    new Request("http://localhost/api/admin/clients", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: client.id, scheduleEnabled: false }),
    }),
  );
  assert.equal(response.status, 200);

  const updated = await db.auditLog.findFirst({
    where: { event: "client_updated" },
  });
  assert.ok(updated);
  assert.match(updated!.details, /schedule yes → no/);

  const schedule = await db.auditLog.findFirst({
    where: { event: "schedule_settings_updated" },
  });
  assert.ok(schedule);
  assert.match(schedule!.details, /enabled yes → no/);
});
