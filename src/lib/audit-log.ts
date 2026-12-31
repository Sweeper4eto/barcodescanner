import { Prisma } from "@/generated/prisma/client";
import { AUDIT_DETAILS_MAX } from "@/lib/audit-details";
import {
  type AuditMutationMeta,
  listRevertStatus,
  serializeAuditPayload,
} from "@/lib/audit-revert";
import { db } from "@/lib/db";
import {
  normalizeSearchText,
  sqlContainsPattern,
} from "@/lib/search-text";

export type AuditEvent =
  | "login"
  | "login_failed"
  | "logout"
  | "register"
  | "client_created"
  | "client_updated"
  | "client_deleted"
  | "store_created"
  | "store_updated"
  | "store_deleted"
  | "user_updated"
  | "user_deleted"
  | "user_password_set"
  | "user_password_changed"
  | "payment_recorded"
  | "product_created"
  | "product_updated"
  | "product_deleted"
  | "inventory_added"
  | "inventory_merged"
  | "inventory_removed"
  | "inventory_updated"
  | "inventory_price_reduced"
  | "inventory_price_restored"
  | "buy_list_added"
  | "buy_list_merged"
  | "buy_list_removed"
  | "buy_list_updated"
  | "checklist_created"
  | "checklist_updated"
  | "checklist_removed"
  | "checklist_completed"
  | "checklist_uncompleted"
  | "temperature_created"
  | "temperature_updated"
  | "temperature_removed"
  | "temperature_completed"
  | "temperature_uncompleted"
  | "health_book_created"
  | "health_book_updated"
  | "health_book_removed"
  | "ddd_created"
  | "ddd_updated"
  | "ddd_passed"
  | "ddd_removed"
  | "schedule_shifts_updated"
  | "schedule_participant_updated"
  | "schedule_day_finalized"
  | "schedule_day_reopened"
  | "schedule_settings_updated"
  | "incoming_added"
  | "incoming_updated"
  | "incoming_removed"
  | "activity_reverted";

export type AuditFilter =
  | "all"
  | "auth"
  | "inventory"
  | "inventory_added"
  | "inventory_removed"
  | "inventory_write_off"
  | "checklists"
  | "schedule"
  | "incoming"
  | "products"
  | "admin";

export const AUDIT_PAGE_SIZES = [10, 20, 50] as const;

const AUTH_EVENTS: AuditEvent[] = [
  "login",
  "login_failed",
  "logout",
  "register",
  "user_password_changed",
];
const CHECKLIST_EVENTS: AuditEvent[] = [
  "checklist_created",
  "checklist_updated",
  "checklist_removed",
  "checklist_completed",
  "checklist_uncompleted",
];

const TEMPERATURE_EVENTS: AuditEvent[] = [
  "temperature_created",
  "temperature_updated",
  "temperature_removed",
  "temperature_completed",
  "temperature_uncompleted",
];

const HEALTH_BOOK_EVENTS: AuditEvent[] = [
  "health_book_created",
  "health_book_updated",
  "health_book_removed",
];

const DDD_EVENTS: AuditEvent[] = [
  "ddd_created",
  "ddd_updated",
  "ddd_passed",
  "ddd_removed",
];

export const SCHEDULE_EVENTS: AuditEvent[] = [
  "schedule_shifts_updated",
  "schedule_participant_updated",
  "schedule_day_finalized",
  "schedule_day_reopened",
  "schedule_settings_updated",
];

export const INCOMING_EVENTS: AuditEvent[] = [
  "incoming_added",
  "incoming_updated",
  "incoming_removed",
];

const INVENTORY_EVENTS: AuditEvent[] = [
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
  ...CHECKLIST_EVENTS,
  ...TEMPERATURE_EVENTS,
  ...HEALTH_BOOK_EVENTS,
  ...DDD_EVENTS,
  "activity_reverted",
];
const PRODUCT_EVENTS: AuditEvent[] = [
  "product_created",
  "product_updated",
  "product_deleted",
];
const ADMIN_EVENTS: AuditEvent[] = [
  "client_created",
  "client_updated",
  "client_deleted",
  "store_created",
  "store_updated",
  "store_deleted",
  "user_updated",
  "user_deleted",
  "user_password_set",
  "payment_recorded",
];

function normalizeClientIp(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "unknown") return null;
  if (trimmed.startsWith("::ffff:")) return trimmed.slice(7);
  return trimmed;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const candidates = [
    ...(forwarded ? forwarded.split(",") : []),
    request.headers.get("x-real-ip") ?? "",
    request.headers.get("cf-connecting-ip") ?? "",
  ];
  for (const candidate of candidates) {
    const normalized = normalizeClientIp(candidate);
    if (normalized) return normalized;
  }
  return "Unknown";
}

export function describeClientDevice(request: Request): string {
  const ua = (request.headers.get("user-agent") ?? "").trim();
  if (!ua) return "Unknown device";

  const tablet = /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua);
  const mobile =
    !tablet &&
    /mobile|android|iphone|ipod|webos|blackberry|iemobile|opera mini/i.test(ua);

  let os = "Unknown OS";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/mac os x/i.test(ua) && !/iphone|ipad|ipod/i.test(ua)) os = "macOS";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/cros/i.test(ua)) os = "Chrome OS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Unknown browser";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = "Opera";
  else if (/firefox\//i.test(ua)) browser = "Firefox";
  else if (/chrome\//i.test(ua) && !/edg\//i.test(ua)) browser = "Chrome";
  else if (/safari\//i.test(ua) && !/chrome\//i.test(ua)) browser = "Safari";

  const deviceType = tablet ? "Tablet" : mobile ? "Mobile" : "Desktop";
  return `${deviceType} · ${os} · ${browser}`;
}

type AuditActor = { id: string; username: string } | { userId: string; username: string };

function auditActor(actor: AuditActor) {
  return "userId" in actor
    ? { id: actor.userId, username: actor.username }
    : actor;
}

export type AuditLogStoreRef = { storeId: string };

export async function logAuditEvent(
  request: Request,
  user: AuditActor,
  event: AuditEvent,
  details = "",
  meta?: AuditMutationMeta | AuditLogStoreRef,
): Promise<string | null> {
  const actor = auditActor(user);
  const mutation =
    meta && "entityType" in meta && "payload" in meta ? meta : null;
  const storeId =
    mutation?.storeId ??
    (meta && "storeId" in meta ? meta.storeId : undefined) ??
    null;
  try {
    const row = await db.auditLog.create({
      data: {
        userId: actor.id,
        username: actor.username,
        event,
        ipAddress: getClientIp(request),
        deviceInfo: describeClientDevice(request),
        details: details.slice(0, AUDIT_DETAILS_MAX),
        storeId,
        ...(mutation
          ? {
              entityType: mutation.entityType,
              entityId: mutation.entityId,
              payloadJson: serializeAuditPayload(mutation.payload),
              revertsAuditId: mutation.revertsAuditId ?? null,
            }
          : {}),
      },
      select: { id: true },
    });
    return row.id;
  } catch (error) {
    console.error("audit log write failed:", error);
    return null;
  }
}

/**
 * Persist a failed login attempt (username tried + reason). Never logs passwords.
 * Links userId when the attempted username matches an existing account.
 */
export async function logFailedLoginAttempt(
  request: Request,
  attemptedUsername: string,
  details = "",
): Promise<void> {
  const normalized = attemptedUsername.trim().toLowerCase().slice(0, 64);
  const username = normalized || "(empty)";
  try {
    const existing = normalized
      ? await db.user.findUnique({
          where: { username: normalized },
          select: { id: true },
        })
      : null;
    await db.auditLog.create({
      data: {
        userId: existing?.id ?? null,
        username,
        event: "login_failed",
        ipAddress: getClientIp(request),
        deviceInfo: describeClientDevice(request),
        details: details.slice(0, AUDIT_DETAILS_MAX),
      },
    });
  } catch (error) {
    console.error("audit log write failed:", error);
  }
}

function parseAuditDateBound(value: string, endOfDay: boolean): Date | null {
  const v = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return new Date(endOfDay ? `${v}T23:59:59.999` : `${v}T00:00:00.000`);
}

function parseAuditTime(value: string): string | null {
  const v = value.trim();
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) return null;
  return v;
}

function eventsForFilter(filter: AuditFilter): AuditEvent[] | null {
  switch (filter) {
    case "auth":
      return AUTH_EVENTS;
    case "inventory":
      return INVENTORY_EVENTS;
    case "inventory_added":
      return ["inventory_added", "inventory_merged"];
    case "inventory_removed":
    case "inventory_write_off":
      return ["inventory_removed"];
    case "checklists":
      return CHECKLIST_EVENTS;
    case "schedule":
      return SCHEDULE_EVENTS;
    case "incoming":
      return INCOMING_EVENTS;
    case "products":
      return PRODUCT_EVENTS;
    case "admin":
      return ADMIN_EVENTS;
    default:
      return null;
  }
}

/** Marked in audit details by `auditInventoryRemoved` (`write-off N`). */
export function auditDetailsHasPositiveWriteOff(
  details: string | null | undefined,
): boolean {
  const match = /write-off\s+(\d+)/i.exec(details ?? "");
  if (!match?.[1]) return false;
  return Number.parseInt(match[1], 10) > 0;
}

export type AuditAccountKind = "business" | "household";

/** Events owners may see in Team → Activity (no billing / other-account admin). */
export const OWNER_ACTIVITY_EVENTS: AuditEvent[] = [
  ...AUTH_EVENTS.filter((event) => event !== "login_failed"),
  ...INVENTORY_EVENTS,
  ...PRODUCT_EVENTS,
  ...SCHEDULE_EVENTS,
  ...INCOMING_EVENTS,
  "user_updated",
  "user_deleted",
];

export type OwnerActivityFilter =
  | "all"
  | "auth"
  | "inventory"
  | "schedule"
  | "incoming"
  | "products";

export type AuditLogQuery = {
  filter?: AuditFilter;
  q?: string;
  accountKind?: AuditAccountKind;
  clientId?: string;
  username?: string;
  /**
   * Match AuditLog.storeId only (indexed equality). Resolve store names to ids
   * in the API — do not OR with details LIKE (full-table scan on large DBs).
   */
  storeId?: string;
  ip?: string;
  dateFrom?: string;
  dateTo?: string;
  timeFrom?: string;
  timeTo?: string;
  /**
   * Product expiry calendar date in audit details (`expires YYYY-MM-DD`),
   * not when the action occurred.
   */
  expiresFrom?: string;
  expiresTo?: string;
  page?: number;
  pageSize?: number;
  /** Extra hard allowlist (e.g. owner activity). Intersected with filter events. */
  eventsAllowlist?: AuditEvent[];
};

/** Accept `YYYY-MM-DD` for expiry filters; reject anything else. */
export function parseAuditExpiryYmd(value?: string | null): string | null {
  const v = value?.trim() ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
  return v;
}

/**
 * Match the first `expires YYYY-MM-DD` fragment in audit details
 * (inventory add/remove/merge/update formats).
 */
export function buildAuditExpiryFilterSql(
  expiresFrom?: string,
  expiresTo?: string,
): Prisma.Sql | null {
  const from = parseAuditExpiryYmd(expiresFrom);
  const to = parseAuditExpiryYmd(expiresTo);
  if (!from && !to) return null;

  const extracted = Prisma.sql`substr(a.details, instr(a.details, 'expires ') + 8, 10)`;
  const parts: Prisma.Sql[] = [
    Prisma.sql`instr(a.details, 'expires ') > 0`,
    Prisma.sql`${extracted} GLOB ${"[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]"}`,
  ];
  if (from) parts.push(Prisma.sql`${extracted} >= ${from}`);
  if (to) parts.push(Prisma.sql`${extracted} <= ${to}`);
  return Prisma.join(parts, " AND ");
}

/** Match store name as written in audit details (`store "Name"`). */
export function auditStoreDetailsNeedle(storeName: string): string {
  return `store "${storeName.trim()}"`;
}

/**
 * Store filter: equality on AuditLog.storeId only.
 * Never use details LIKE here — on ~200k+ audit rows that freezes SQLite
 * and stalls the whole admin panel.
 */
export function buildAuditStoreWhere(
  storeId?: string | null,
): Prisma.AuditLogWhereInput | null {
  const id = storeId?.trim() || "";
  if (!id) return null;
  return { storeId: id };
}

export function buildAuditLogWhere(query: AuditLogQuery): Prisma.AuditLogWhereInput {
  const filter = query.filter ?? "all";
  const events = eventsForFilter(filter);
  const and: Prisma.AuditLogWhereInput[] = [];

  const allowlist = query.eventsAllowlist?.length
    ? query.eventsAllowlist
    : null;
  if (events && allowlist) {
    const allowed = new Set(allowlist);
    and.push({ event: { in: events.filter((event) => allowed.has(event)) } });
  } else if (events) {
    and.push({ event: { in: events } });
  } else if (allowlist) {
    and.push({ event: { in: allowlist } });
  }

  const clientId = query.clientId?.trim();
  if (clientId) {
    and.push({ user: { clientId } });
  } else if (query.accountKind === "household") {
    and.push({ user: { client: { homeUser: true } } });
  } else if (query.accountKind === "business") {
    and.push({ user: { client: { homeUser: false } } });
  }

  const username = query.username?.trim();
  if (username) {
    and.push({ username: { equals: username } });
  }

  const storeWhere = buildAuditStoreWhere(query.storeId);
  if (storeWhere) {
    and.push(storeWhere);
  }

  const ip = query.ip?.trim();
  if (ip) {
    and.push({ ipAddress: { contains: ip } });
  }

  // Write-offs are still `inventory_removed` with `write-off N` (N≥1) in details.
  // Match digit 1–9 so `write-off 0` is excluded and `write-off 10+` still match.
  if (filter === "inventory_write_off") {
    and.push({
      OR: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => ({
        details: { contains: `write-off ${digit}` },
      })),
    });
  }

  // Free-text `q` is applied in queryAuditLog with Unicode-aware matching
  // (SQLite LIKE is ASCII-only case-insensitive).

  if (query.dateFrom) {
    const timeFrom = query.timeFrom ? parseAuditTime(query.timeFrom) : null;
    const start = timeFrom
      ? new Date(`${query.dateFrom.trim()}T${timeFrom}:00.000`)
      : parseAuditDateBound(query.dateFrom, false);
    if (start) and.push({ occurredAt: { gte: start } });
  }

  if (query.dateTo) {
    const timeTo = query.timeTo ? parseAuditTime(query.timeTo) : null;
    const end = timeTo
      ? new Date(`${query.dateTo.trim()}T${timeTo}:59.999`)
      : parseAuditDateBound(query.dateTo, true);
    if (end) and.push({ occurredAt: { lte: end } });
  }

  return and.length ? { AND: and } : {};
}

export async function getAuditFilterOptions(opts?: {
  clientId?: string;
  accountKind?: AuditAccountKind;
}) {
  const clientFilter = opts?.clientId?.trim() || null;
  const accountKind = opts?.accountKind;
  const homeUser =
    accountKind === "household"
      ? true
      : accountKind === "business"
        ? false
        : null;

  const clientWhere =
    homeUser === null ? undefined : ({ homeUser } as const);
  const storeWhere = clientFilter
    ? { clientId: clientFilter }
    : homeUser === null
      ? undefined
      : { client: { homeUser } };

  const [clients, scopedUsers, stores] = await Promise.all([
    db.client.findMany({
      where: clientWhere,
      select: { id: true, name: true, homeUser: true, active: true },
      orderBy: { name: "asc" },
    }),
    clientFilter
      ? db.user.findMany({
          where: { clientId: clientFilter, role: "USER" },
          select: { username: true },
          orderBy: { username: "asc" },
        })
      : db.user.findMany({
          where: {
            role: "USER",
            ...(homeUser === null
              ? { clientId: { not: null } }
              : { client: { homeUser } }),
          },
          select: { username: true },
          orderBy: { username: "asc" },
        }),
    db.store.findMany({
      where: storeWhere,
      select: {
        id: true,
        name: true,
        active: true,
        client: { select: { name: true } },
      },
      orderBy: [{ client: { name: "asc" } }, { name: "asc" }],
    }),
  ]);

  return {
    clients: clients.map((client) => ({
      id: client.id,
      name: client.name,
      homeUser: client.homeUser,
      active: client.active,
    })),
    usernames: [
      ...new Set(
        scopedUsers
          .map((row) => row.username)
          .filter((name) => name.trim().length > 0),
      ),
    ].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }),
    ),
    stores: stores.map((store) => ({
      id: store.id,
      name: store.name,
      active: store.active,
      clientName: store.client.name,
    })),
  };
}

/**
 * SQL filters for paged audit queries (free-text and/or product expiry).
 * Free-text used to SELECT every matching id then `id IN (...)` — that OOM/bind
 * fails on large prod DBs. Keep filters in SQL, LIMIT/OFFSET, hydrate one page.
 */
export function buildAuditSqlFilters(query: AuditLogQuery): Prisma.Sql {
  const parts: Prisma.Sql[] = [];

  // Cheap indexed filters first: account, store, user, dates.
  // Free-text then matches the stored lowercase blob.
  const clientId = query.clientId?.trim();
  if (clientId) {
    parts.push(
      Prisma.sql`a.userId IN (SELECT id FROM User WHERE clientId = ${clientId})`,
    );
  } else if (query.accountKind === "household") {
    parts.push(
      Prisma.sql`a.userId IN (
        SELECT u.id FROM User u
        INNER JOIN Client c ON c.id = u.clientId
        WHERE c.homeUser = 1
      )`,
    );
  } else if (query.accountKind === "business") {
    parts.push(
      Prisma.sql`a.userId IN (
        SELECT u.id FROM User u
        INNER JOIN Client c ON c.id = u.clientId
        WHERE c.homeUser = 0
      )`,
    );
  }

  const storeId = query.storeId?.trim();
  if (storeId) {
    parts.push(Prisma.sql`a.storeId = ${storeId}`);
  }

  const username = query.username?.trim();
  if (username) {
    parts.push(Prisma.sql`a.username = ${username}`);
  }

  if (query.dateFrom) {
    const timeFrom = query.timeFrom ? parseAuditTime(query.timeFrom) : null;
    const start = timeFrom
      ? new Date(`${query.dateFrom.trim()}T${timeFrom}:00.000`)
      : parseAuditDateBound(query.dateFrom, false);
    if (start) parts.push(Prisma.sql`a.occurredAt >= ${start}`);
  }

  if (query.dateTo) {
    const timeTo = query.timeTo ? parseAuditTime(query.timeTo) : null;
    const end = timeTo
      ? new Date(`${query.dateTo.trim()}T${timeTo}:59.999`)
      : parseAuditDateBound(query.dateTo, true);
    if (end) parts.push(Prisma.sql`a.occurredAt <= ${end}`);
  }

  const filter = query.filter ?? "all";
  let events = eventsForFilter(filter);
  if (query.eventsAllowlist?.length) {
    const allowed = new Set(query.eventsAllowlist);
    events = events
      ? events.filter((event) => allowed.has(event))
      : [...query.eventsAllowlist];
  }
  if (events?.length) {
    parts.push(
      Prisma.sql`a.event IN (${Prisma.join(events.map((event) => Prisma.sql`${event}`))})`,
    );
  }

  const ip = query.ip?.trim();
  if (ip) {
    parts.push(Prisma.sql`a.ipAddress LIKE ${`%${ip}%`}`);
  }

  const expirySql = buildAuditExpiryFilterSql(
    query.expiresFrom,
    query.expiresTo,
  );
  if (expirySql) {
    parts.push(expirySql);
  }

  if (filter === "inventory_write_off") {
    parts.push(
      Prisma.sql`(
        a.details LIKE ${"%write-off 1%"}
        OR a.details LIKE ${"%write-off 2%"}
        OR a.details LIKE ${"%write-off 3%"}
        OR a.details LIKE ${"%write-off 4%"}
        OR a.details LIKE ${"%write-off 5%"}
        OR a.details LIKE ${"%write-off 6%"}
        OR a.details LIKE ${"%write-off 7%"}
        OR a.details LIKE ${"%write-off 8%"}
        OR a.details LIKE ${"%write-off 9%"}
      )`,
    );
  }

  const needle = normalizeSearchText(query.q ?? "");
  if (needle) {
    const pattern = sqlContainsPattern(needle);
    parts.push(Prisma.sql`a.searchFolded LIKE ${pattern}`);
  }

  if (parts.length === 0) {
    return Prisma.sql`1 = 1`;
  }
  return Prisma.join(parts, " AND ");
}

/** Requires non-empty `q`; prefer `buildAuditSqlFilters` when expiry-only. */
export function buildAuditFreeTextFilterSql(query: AuditLogQuery): Prisma.Sql {
  const needle = normalizeSearchText(query.q ?? "");
  if (!needle) {
    throw new Error("buildAuditFreeTextFilterSql requires a non-empty q");
  }
  return buildAuditSqlFilters(query);
}

export async function queryAuditLog(query: AuditLogQuery) {
  const pageSizeRaw = query.pageSize ?? 20;
  const pageSize = (AUDIT_PAGE_SIZES as readonly number[]).includes(pageSizeRaw)
    ? pageSizeRaw
    : 20;
  let page = query.page && query.page >= 1 ? Math.floor(query.page) : 1;
  const where = buildAuditLogWhere(query);
  const needle = normalizeSearchText(query.q ?? "");
  const hasExpiryFilter = Boolean(
    parseAuditExpiryYmd(query.expiresFrom) ||
      parseAuditExpiryYmd(query.expiresTo),
  );

  const select = {
    id: true,
    userId: true,
    username: true,
    event: true,
    ipAddress: true,
    deviceInfo: true,
    details: true,
    occurredAt: true,
    entityType: true,
    entityId: true,
    storeId: true,
    payloadJson: true,
    revertedAt: true,
    revertsAuditId: true,
  } as const;

  // Expiry is matched via SQL substr on details; free-text also needs SQL paging.
  if (!needle && !hasExpiryFilter) {
    const total = await db.auditLog.count({ where });
    const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
    if (page > totalPages) page = totalPages;
    const entries = await db.auditLog.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select,
    });
    return { entries, total, page, totalPages, pageSize };
  }

  const filterSql = buildAuditSqlFilters(query);
  const fromSql = Prisma.sql`
    FROM AuditLog a
    WHERE ${filterSql}
  `;

  const countRows = await db.$queryRaw<Array<{ n: number | bigint }>>(
    Prisma.sql`SELECT COUNT(*) AS n ${fromSql}`,
  );
  const total = Number(countRows[0]?.n ?? 0);
  const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
  if (page > totalPages) page = totalPages;
  if (total === 0) {
    return { entries: [], total: 0, page: 1, totalPages: 1, pageSize };
  }

  const skip = (page - 1) * pageSize;
  const idRows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT a.id
    ${fromSql}
    ORDER BY a.occurredAt DESC, a.id DESC
    LIMIT ${pageSize} OFFSET ${skip}
  `);
  const ids = idRows.map((row) => row.id);
  if (ids.length === 0) {
    return { entries: [], total, page, totalPages, pageSize };
  }

  const unordered = await db.auditLog.findMany({
    where: { id: { in: ids } },
    select,
  });
  const byId = new Map(unordered.map((entry) => [entry.id, entry]));
  const entries = ids
    .map((id) => byId.get(id))
    .filter((entry): entry is (typeof unordered)[number] => Boolean(entry));

  return { entries, total, page, totalPages, pageSize };
}

export function serializeAuditEntries(
  entries: Awaited<ReturnType<typeof queryAuditLog>>["entries"],
  options?: { includeRevertStatus?: boolean },
) {
  return entries.map((entry) => {
    const {
      payloadJson: _payload,
      entityType,
      entityId,
      storeId,
      revertedAt,
      revertsAuditId,
      ...publicFields
    } = entry;
    void _payload;

    const base = {
      ...publicFields,
      occurredAt: entry.occurredAt.toISOString(),
      revertedAt: revertedAt?.toISOString() ?? null,
      revertsAuditId,
    };

    if (!options?.includeRevertStatus) {
      return base;
    }

    const status = listRevertStatus(entry);
    return {
      ...base,
      entityType,
      entityId,
      storeId,
      revertible: status.revertible,
      revertBlockedReason: status.revertBlockedReason ?? null,
    };
  });
}

/** Admin-only: resolve business/household account name for each entry's acting user. */
export async function attachAccountNamesToAuditEntries<
  T extends { userId: string | null },
>(entries: T[]): Promise<Array<T & { accountName: string | null }>> {
  if (entries.length === 0) {
    return [];
  }

  const userIds = [
    ...new Set(
      entries
        .map((entry) => entry.userId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const actors =
    userIds.length === 0
      ? []
      : await db.user.findMany({
          where: { id: { in: userIds } },
          select: {
            id: true,
            client: { select: { name: true } },
          },
        });
  const accountNameByUserId = new Map(
    actors.map((row) => [row.id, row.client?.name ?? null] as const),
  );

  return entries.map((entry) => ({
    ...entry,
    accountName: entry.userId
      ? (accountNameByUserId.get(entry.userId) ?? null)
      : null,
  }));
}
