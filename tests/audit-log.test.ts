import test from "node:test";
import assert from "node:assert/strict";
import {
  auditAuthLoginFailed,
  auditInventoryAdded,
  auditScheduleDayStatus,
  auditScheduleParticipantUpdated,
  auditScheduleSettingsUpdated,
  auditIncomingRemoved,
  auditScheduleShiftsUpdated,
} from "../src/lib/audit-details";
import {
  INCOMING_EVENTS,
  OWNER_ACTIVITY_EVENTS,
  SCHEDULE_EVENTS,
  auditDetailsHasPositiveWriteOff,
  auditStoreDetailsNeedle,
  buildAuditExpiryFilterSql,
  buildAuditFreeTextFilterSql,
  buildAuditLogWhere,
  buildAuditSqlFilters,
  buildAuditStoreWhere,
  parseAuditExpiryYmd,
} from "../src/lib/audit-log";

test("auditStoreDetailsNeedle matches audit detail format", () => {
  assert.equal(auditStoreDetailsNeedle("1030"), 'store "1030"');
  assert.equal(auditStoreDetailsNeedle("  Main  "), 'store "Main"');
});

test("buildAuditStoreWhere uses storeId equality only (no details LIKE)", () => {
  assert.deepEqual(buildAuditStoreWhere("store_1"), { storeId: "store_1" });
  assert.equal(buildAuditStoreWhere(null), null);
  assert.equal(buildAuditStoreWhere("  "), null);
});

test("buildAuditLogWhere filters by username storeId and ip", () => {
  const where = buildAuditLogWhere({
    username: "dayana",
    storeId: "store_1030",
    ip: "149.62",
  });

  assert.deepEqual(where, {
    AND: [
      { username: { equals: "dayana" } },
      { storeId: "store_1030" },
      { ipAddress: { contains: "149.62" } },
    ],
  });
});

test("buildAuditLogWhere matches store by storeId only", () => {
  const where = buildAuditLogWhere({
    storeId: "store_city7",
  });

  assert.deepEqual(where, {
    AND: [{ storeId: "store_city7" }],
  });
});

test("buildAuditLogWhere filters inventory added and removed", () => {
  const added = buildAuditLogWhere({ filter: "inventory_added" });
  assert.deepEqual(added, {
    AND: [{ event: { in: ["inventory_added", "inventory_merged"] } }],
  });

  const removed = buildAuditLogWhere({ filter: "inventory_removed" });
  assert.deepEqual(removed, {
    AND: [{ event: { in: ["inventory_removed"] } }],
  });
});

test("buildAuditLogWhere filters write-offs via details", () => {
  const where = buildAuditLogWhere({ filter: "inventory_write_off" });
  assert.ok(where.AND);
  const clauses = where.AND as Array<Record<string, unknown>>;
  assert.deepEqual(clauses[0], { event: { in: ["inventory_removed"] } });
  const detailsOr = clauses[1] as { OR: Array<{ details: { contains: string } }> };
  assert.equal(detailsOr.OR.length, 9);
  assert.equal(detailsOr.OR[0]?.details.contains, "write-off 1");
  assert.equal(detailsOr.OR[8]?.details.contains, "write-off 9");
});

test("auditDetailsHasPositiveWriteOff", () => {
  assert.equal(auditDetailsHasPositiveWriteOff('qty 2; write-off 0; store "A"'), false);
  assert.equal(auditDetailsHasPositiveWriteOff('qty 2; write-off 2; store "A"'), true);
  assert.equal(auditDetailsHasPositiveWriteOff('qty 2; write-off 10; store "A"'), true);
  assert.equal(auditDetailsHasPositiveWriteOff('qty 2; store "A"'), false);
});

test("buildAuditLogWhere filters by client via user relation", () => {
  const where = buildAuditLogWhere({
    clientId: "client_1",
  });

  assert.deepEqual(where, {
    AND: [{ user: { clientId: "client_1" } }],
  });
});

test("buildAuditLogWhere filters business accounts by homeUser false", () => {
  const where = buildAuditLogWhere({
    accountKind: "business",
  });

  assert.deepEqual(where, {
    AND: [{ user: { client: { homeUser: false } } }],
  });
});

test("buildAuditLogWhere filters household accounts by homeUser true", () => {
  const where = buildAuditLogWhere({
    accountKind: "household",
  });

  assert.deepEqual(where, {
    AND: [{ user: { client: { homeUser: true } } }],
  });
});

test("buildAuditLogWhere prefers clientId over accountKind", () => {
  const where = buildAuditLogWhere({
    accountKind: "household",
    clientId: "client_1",
  });

  assert.deepEqual(where, {
    AND: [{ user: { clientId: "client_1" } }],
  });
});

test("buildAuditLogWhere combines client and username", () => {
  const where = buildAuditLogWhere({
    clientId: "client_1",
    username: "emanuela",
  });

  assert.deepEqual(where, {
    AND: [
      { user: { clientId: "client_1" } },
      { username: { equals: "emanuela" } },
    ],
  });
});

test("buildAuditLogWhere applies event group; free text q is handled in queryAuditLog", () => {
  const where = buildAuditLogWhere({
    filter: "inventory",
    q: "  Coca  ",
  });
  assert.deepEqual(where, {
    AND: [
      {
        event: {
          in: [
            "inventory_added",
            "inventory_merged",
            "inventory_removed",
            "inventory_updated",
            "inventory_price_reduced",
            "inventory_price_restored",
            "buy_list_added",
            "buy_list_merged",
            "buy_list_removed",
            "buy_list_updated",
            "checklist_created",
            "checklist_updated",
            "checklist_removed",
            "checklist_completed",
            "checklist_uncompleted",
            "temperature_created",
            "temperature_updated",
            "temperature_removed",
            "temperature_completed",
            "temperature_uncompleted",
            "health_book_created",
            "health_book_updated",
            "health_book_removed",
            "ddd_created",
            "ddd_updated",
            "ddd_passed",
            "ddd_removed",
            "activity_reverted",
          ],
        },
      },
    ],
  });
});

test("buildAuditFreeTextFilterSql keeps store and account filters in SQL", () => {
  assert.throws(() => buildAuditFreeTextFilterSql({ q: "   " }), /non-empty/);
  const sql = buildAuditFreeTextFilterSql({
    q: "Влава",
    storeId: "store_1244",
    accountKind: "business",
    clientId: "client_gabriele",
    username: "dkl1",
  });
  // Prisma.Sql embeds values separately; strings hold the SQL skeleton.
  const skeleton = sql.strings.join("?");
  assert.match(skeleton, /a\.userId IN \(SELECT id FROM User WHERE clientId =/);
  assert.match(skeleton, /a\.storeId\s*=/);
  assert.match(skeleton, /a\.username\s*=/);
  assert.match(skeleton, /a\.searchFolded\s+LIKE/);
  assert.doesNotMatch(skeleton, /REPLACE/);
  assert.ok(
    skeleton.indexOf("a.userId IN") < skeleton.search(/LIKE/),
    "account filter should come before free-text LIKE",
  );
});

test("buildAuditSqlFilters scopes business accounts through userId", () => {
  const sql = buildAuditSqlFilters({
    q: "мляко",
    accountKind: "business",
  });
  const skeleton = sql.strings.join("?");
  assert.match(skeleton, /c\.homeUser = 0/);
  assert.match(skeleton, /a\.userId IN/);
  assert.doesNotMatch(skeleton, /u\.clientId\s*=/);
});

test("parseAuditExpiryYmd accepts YYYY-MM-DD only", () => {
  assert.equal(parseAuditExpiryYmd("2027-01-15"), "2027-01-15");
  assert.equal(parseAuditExpiryYmd(" 2027-01-15 "), "2027-01-15");
  assert.equal(parseAuditExpiryYmd("15.01.2027"), null);
  assert.equal(parseAuditExpiryYmd(""), null);
  assert.equal(parseAuditExpiryYmd(undefined), null);
});

test("buildAuditExpiryFilterSql matches expires YYYY-MM-DD range", () => {
  assert.equal(buildAuditExpiryFilterSql(), null);
  assert.equal(buildAuditExpiryFilterSql("bad", "also-bad"), null);
  const sql = buildAuditExpiryFilterSql("2027-01-01", "2027-01-31");
  assert.ok(sql);
  const skeleton = sql.strings.join("?");
  assert.match(skeleton, /instr\(a\.details,\s*'expires '\)/);
  assert.match(skeleton, /substr\(a\.details/);
  assert.match(skeleton, /GLOB/);
});

test("buildAuditSqlFilters includes expiry without free text", () => {
  const sql = buildAuditSqlFilters({
    expiresFrom: "2027-02-01",
    expiresTo: "2027-02-28",
    storeId: "store_1",
  });
  const skeleton = sql.strings.join("?");
  assert.match(skeleton, /instr\(a\.details,\s*'expires '\)/);
  assert.match(skeleton, /a\.storeId\s*=/);
  assert.doesNotMatch(skeleton, /LIKE/);
});

test("inventory audit details with articul/lot are free-text searchable fragments", () => {
  const details = auditInventoryAdded({
    productName: "Мляко",
    barcode: "123",
    quantity: 2,
    storeName: "Сити 1",
    expiryDate: new Date("2027-01-15T00:00:00.000Z"),
    articul: "A-9",
    lot: "L77",
  });
  assert.match(details, /articul A-9/);
  assert.match(details, /lot L77/);
});

test("buildAuditLogWhere intersects filter with owner activity allowlist", () => {
  const where = buildAuditLogWhere({
    filter: "auth",
    clientId: "client_1",
    eventsAllowlist: OWNER_ACTIVITY_EVENTS,
  });

  assert.ok(where.AND);
  const and = where.AND as Array<Record<string, unknown>>;
  const eventClause = and.find((clause) => "event" in clause) as {
    event: { in: string[] };
  };
  assert.ok(eventClause);
  assert.ok(eventClause.event.in.includes("login"));
  assert.ok(!eventClause.event.in.includes("payment_recorded"));
  assert.ok(OWNER_ACTIVITY_EVENTS.includes("login"));
  assert.ok(!OWNER_ACTIVITY_EVENTS.includes("payment_recorded"));
  assert.ok(!OWNER_ACTIVITY_EVENTS.includes("login_failed"));
});

test("auditAuthLoginFailed keeps typed casing and never invents secrets", () => {
  assert.equal(
    auditAuthLoginFailed({ reason: "invalid credentials", typedUsername: "Irina" }),
    'invalid credentials · typed "Irina"',
  );
  assert.equal(
    auditAuthLoginFailed({ reason: "locked", typedUsername: "irina" }),
    "locked",
  );
});

test("auth filter includes login_failed", () => {
  const where = buildAuditLogWhere({ filter: "auth" });
  assert.ok(where.AND);
  const and = where.AND as Array<Record<string, unknown>>;
  const eventClause = and.find((clause) => "event" in clause) as {
    event: { in: string[] };
  };
  assert.ok(eventClause.event.in.includes("login_failed"));
});

test("incoming filter lists incoming events and owners can see them", () => {
  const where = buildAuditLogWhere({ filter: "incoming" });
  assert.deepEqual(where, {
    AND: [{ event: { in: INCOMING_EVENTS } }],
  });
  for (const event of INCOMING_EVENTS) {
    assert.ok(OWNER_ACTIVITY_EVENTS.includes(event));
  }
  assert.match(
    auditIncomingRemoved({
      supplierName: "Dairy Ltd",
      documentNumber: "SR-9",
      journalYmd: "2026-12-20",
      storeName: "Store A",
    }),
    /removed incoming "Dairy Ltd"/,
  );
});

test("schedule filter lists schedule events and owners can see them", () => {
  const where = buildAuditLogWhere({ filter: "schedule" });
  assert.deepEqual(where, {
    AND: [{ event: { in: SCHEDULE_EVENTS } }],
  });
  for (const event of SCHEDULE_EVENTS) {
    assert.ok(OWNER_ACTIVITY_EVENTS.includes(event));
  }
});

test("schedule audit details include date and store", () => {
  assert.match(
    auditScheduleShiftsUpdated({
      storeName: "Store A",
      dayYmd: "2026-12-18",
      shifts: [{ label: "sched_member", start: "10:00", end: "16:00" }],
    }),
    /schedule shifts · date 2026-12-18 · sched_member 10:00-16:00 · store "Store A"/,
  );
  assert.match(
    auditScheduleShiftsUpdated({
      storeName: "Store A",
      dayYmd: "2026-12-18",
      shifts: [],
    }),
    /cleared/,
  );
  assert.match(
    auditScheduleParticipantUpdated({
      storeName: "Store A",
      dayYmd: "2026-12-18",
      username: "sched_member",
      included: false,
    }),
    /schedule participant off · user "sched_member"/,
  );
  assert.match(
    auditScheduleDayStatus({
      storeName: "Store A",
      dayYmd: "2026-12-18",
      finalized: true,
    }),
    /schedule day finalized/,
  );
  assert.match(
    auditScheduleSettingsUpdated({
      storeName: "Store A",
      changes: ["access private → public"],
    }),
    /schedule settings · store "Store A" · changes: access private → public/,
  );
});
