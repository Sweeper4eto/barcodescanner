/** Read-only snapshots for the AI assistant. Same scope as the signed-in user. */

import {
  assistantCanRead,
  assistantStoreOrSelected,
  type AssistantAccess,
} from "@/lib/assistant-access";
import {
  ASSISTANT_LIST_CAP,
  type AssistantReadArgs,
  type AssistantSection,
} from "@/lib/assistant-shared";
import {
  OWNER_ACTIVITY_EVENTS,
  queryAuditLog,
} from "@/lib/audit-log";
import { activeBuyListWhere } from "@/lib/buy-list";
import {
  checklistCalendarYmd,
  checklistCompletionLoadWhere,
  checklistCompletionWindowStartYmd,
  checklistVisibilityWhere,
  pickChecklistPeriodCompletion,
  toChecklistTaskDto,
} from "@/lib/checklist";
import { isAccountOwner } from "@/lib/client-roles";
import { listManagedStoreIds } from "@/lib/client-owner";
import { db } from "@/lib/db";
import { listDddVisits } from "@/lib/ddd";
import { expiryListDateBounds } from "@/lib/expiry";
import {
  listHealthBookPeople,
  listEnabledHealthBookStores,
  type HealthBooksAccess,
} from "@/lib/health-books";
import {
  incomingCalendarYmd,
  listIncomingDocumentsForDay,
  searchIncomingDocuments,
  toIncomingListItem,
} from "@/lib/incoming-control";
import {
  activeInventoryWhere,
  inventoryEntryInclude,
} from "@/lib/inventory";
import { filterInventoryEntriesBySearch } from "@/lib/inventory-search";
import { buildOwnerAnalyticsReport } from "@/lib/owner-analytics-query";
import { loadRegulatoryPack } from "@/lib/regulatory";
import { currentRegulatoryMonth } from "@/lib/regulatory-shared";
import {
  formatMinutesAsClock,
  mondayOfWeek,
} from "@/lib/schedule";
import { isStoreModuleEnabled } from "@/lib/store-module-access";
import { temperatureCalendarYmd } from "@/lib/temperature";
import { readAssistantHelp } from "@/lib/assistant-help";
import type { Locale } from "@/i18n";

export type AssistantOverview = {
  user: {
    username: string;
    role: string;
    homeUser: boolean;
  };
  selectedStore: { id: string; name: string };
  stores: Array<{ id: string; name: string }>;
  sections: AssistantSection[];
  expiry?: {
    total: number;
    expired: number;
    soon: Array<{
      name: string;
      quantity: number;
      expiryDate: string;
    }>;
  };
  tasks?: {
    due: number;
    open: number;
    items: Array<{
      title: string;
      done: boolean;
      doneBy: string | null;
    }>;
  };
  temperature?: {
    points: number;
    missing: number;
    items: Array<{
      title: string;
      celsius: number | null;
      doneBy: string | null;
    }>;
  };
};

function ymdUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function personName(
  person: { displayName?: string | null; username?: string } | null | undefined,
): string | null {
  if (!person) return null;
  const display = person.displayName?.trim();
  if (display) return display;
  return person.username?.trim() || null;
}

function clipList<T>(rows: T[]): T[] {
  return rows.slice(0, ASSISTANT_LIST_CAP);
}

async function readExpiry(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const now = new Date();
  const query = args.query?.trim() ?? "";
  const { maxFuture } = query
    ? { maxFuture: null }
    : expiryListDateBounds(now, 30);
  const where = {
    storeId: store.id,
    ...activeInventoryWhere,
    ...(maxFuture ? { expiryDate: { lte: maxFuture } } : {}),
  };
  const rows = await db.inventoryEntry.findMany({
    where,
    include: inventoryEntryInclude,
    orderBy: { expiryDate: "asc" },
    take: query ? 400 : ASSISTANT_LIST_CAP,
  });
  const matched = query
    ? filterInventoryEntriesBySearch(rows, query).slice(0, ASSISTANT_LIST_CAP)
    : rows;
  return {
    store: store.name,
    query: query || null,
    items: matched.map((row) => ({
      name: row.product.name,
      barcode: row.barcode,
      quantity: row.quantity,
      expiryDate: ymdUtc(row.expiryDate),
      lot: row.lot,
      addedBy: row.addedByUser?.username ?? null,
      priceDiscountPercent: row.priceDiscountPercent,
    })),
  };
}

async function readBuyList(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const rows = await db.buyListEntry.findMany({
    where: { storeId: store.id, ...activeBuyListWhere },
    include: { product: true },
    orderBy: { enteredAt: "desc" },
    take: ASSISTANT_LIST_CAP,
  });
  const query = args.query?.trim().toLowerCase() ?? "";
  const items = rows
    .filter((row) =>
      query ? row.product.name.toLowerCase().includes(query) : true,
    )
    .map((row) => ({
      name: row.product.name,
      quantity: row.quantity,
    }));
  return { store: store.name, items };
}

async function readTasks(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  if (!(await isStoreModuleEnabled(store.id, "checklists"))) {
    return { error: "module_off" };
  }
  const todayYmd = args.date ?? checklistCalendarYmd();
  const windowStart = checklistCompletionWindowStartYmd(todayYmd);
  const rows = await db.checklistTask.findMany({
    where: {
      storeId: store.id,
      active: true,
      ...checklistVisibilityWhere(access.userId, access.managerLike),
    },
    include: {
      assigneeUser: {
        select: { id: true, username: true, displayName: true },
      },
      completions: {
        where: checklistCompletionLoadWhere(windowStart, todayYmd),
        include: {
          completedByUser: {
            select: { id: true, username: true, displayName: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
  const query = args.query?.trim().toLowerCase() ?? "";
  const items = rows
    .map((row) => {
      const completion = pickChecklistPeriodCompletion(
        row.completions,
        row.recurrence,
        todayYmd,
      );
      return toChecklistTaskDto({
        ...row,
        todayYmd,
        todayCompletion: completion,
      });
    })
    .filter((task) => task.dueToday || task.recurrence === "anytime")
    .filter((task) =>
      query ? task.title.toLowerCase().includes(query) : true,
    );
  return {
    store: store.name,
    date: todayYmd,
    items: clipList(
      items.map((task) => ({
        title: task.title,
        done: task.completedToday,
        doneBy: personName(task.completedTodayBy),
        doneAt: task.completedTodayAt,
        assignee: personName(task.assignee) ?? (task.assigneeUserId ? null : "everyone"),
      })),
    ),
  };
}

async function readTemperature(
  access: AssistantAccess,
  args: AssistantReadArgs,
) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  if (!(await isStoreModuleEnabled(store.id, "temperature"))) {
    return { error: "module_off" };
  }
  const logDate = args.date ?? temperatureCalendarYmd();
  const rows = await db.temperaturePoint.findMany({
    where: { storeId: store.id, active: true },
    include: {
      readings: {
        where: { logDate },
        include: {
          completedByUser: {
            select: { id: true, username: true, displayName: true },
          },
        },
        take: 1,
      },
    },
    orderBy: { title: "asc" },
  });
  const query = args.query?.trim().toLowerCase() ?? "";
  return {
    store: store.name,
    date: logDate,
    items: clipList(
      rows
        .filter((row) =>
          query ? row.title.toLowerCase().includes(query) : true,
        )
        .map((row) => ({
          title: row.title,
          celsius: row.readings[0]?.celsius ?? null,
          done: Boolean(row.readings[0]),
          doneBy: personName(row.readings[0]?.completedByUser),
          doneAt: row.readings[0]?.completedAt.toISOString() ?? null,
        })),
    ),
  };
}

async function readIncoming(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const query = args.query?.trim() ?? "";
  const date = args.date ?? incomingCalendarYmd();
  const documents = query
    ? await searchIncomingDocuments(store.id, query)
    : await listIncomingDocumentsForDay(store.id, date);
  return {
    store: store.name,
    date: query ? null : date,
    query: query || null,
    items: clipList(
      documents.map((doc) => {
        const item = toIncomingListItem(doc);
        return {
          supplierName: item.supplierName,
          documentNumber: item.documentNumber,
          journalYmd: item.journalYmd,
          addedByName: item.addedByName,
          comment: item.comment,
        };
      }),
    ),
  };
}

async function healthAccessFromAssistant(
  access: AssistantAccess,
): Promise<HealthBooksAccess | null> {
  if (!access.managerLike) return null;
  const managedIds = await listManagedStoreIds(
    access.userId,
    access.clientId,
    access.clientRole,
  );
  const enabledStores = await listEnabledHealthBookStores(
    access.clientId,
    managedIds,
  );
  if (enabledStores.length === 0) return null;
  return {
    ...access,
    clientRole: access.clientRole === "STORE_MANAGER" ? "STORE_MANAGER" : "OWNER",
    managedIds,
    enabledStores,
  };
}

async function readHealthBooks(
  access: AssistantAccess,
  args: AssistantReadArgs,
) {
  const health = await healthAccessFromAssistant(access);
  if (!health) return { error: "not_allowed" };
  const people = await listHealthBookPeople(health);
  const query = args.query?.trim().toLowerCase() ?? "";
  return {
    items: clipList(
      people
        .filter((person) =>
          query ? person.name.toLowerCase().includes(query) : true,
        )
        .map((person) => ({
          name: person.name,
          expiresOn: person.expiresOn,
        })),
    ),
  };
}

async function readDdd(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  if (!(await isStoreModuleEnabled(store.id, "ddd"))) {
    return { error: "module_off" };
  }
  const visits = await listDddVisits(store.id);
  return {
    store: store.name,
    items: clipList(
      visits.map((visit) => ({
        status: visit.status,
        treatedOn: visit.treatedOn,
        description: visit.description,
        passedAt: visit.passedAt,
      })),
    ),
  };
}

async function readWriteOffs(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const rows = await db.inventoryEntry.findMany({
    where: {
      storeId: store.id,
      deletedAt: null,
      removedAt: { not: null },
      writeOffQuantity: { gt: 0 },
    },
    include: { product: true },
    orderBy: { removedAt: "desc" },
    take: ASSISTANT_LIST_CAP,
  });
  const query = args.query?.trim().toLowerCase() ?? "";
  return {
    store: store.name,
    items: rows
      .filter((row) =>
        query ? row.product.name.toLowerCase().includes(query) : true,
      )
      .map((row) => ({
        name: row.product.name,
        writeOffQuantity: row.writeOffQuantity,
        removedAt: row.removedAt?.toISOString() ?? null,
        expiryDate: ymdUtc(row.expiryDate),
      })),
  };
}

async function readTeam(access: AssistantAccess) {
  const managedStoreIds = await listManagedStoreIds(
    access.userId,
    access.clientId,
    access.clientRole,
  );
  const users = await db.user.findMany({
    where: { clientId: access.clientId, role: "USER" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      username: true,
      displayName: true,
      active: true,
      clientRole: true,
      storeLinks: {
        select: { store: { select: { id: true, name: true } } },
      },
    },
  });
  const managedSet = new Set(managedStoreIds);
  const visible = isAccountOwner(access.clientRole)
    ? users
    : users.filter((user) => {
        if (user.id === access.userId) return true;
        return user.storeLinks.some((link) => managedSet.has(link.store.id));
      });
  return {
    items: clipList(
      visible.map((user) => ({
        username: user.username,
        displayName: user.displayName,
        role: user.clientRole,
        active: user.active,
        stores: user.storeLinks.map((link) => link.store.name),
      })),
    ),
  };
}

async function readSchedule(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const weekStart = mondayOfWeek();
  const week = await db.storeScheduleWeek.findUnique({
    where: { storeId_weekStart: { storeId: store.id, weekStart } },
    include: {
      shifts: {
        include: { user: { select: { username: true, displayName: true } } },
        orderBy: [{ dayIndex: "asc" }, { startMin: "asc" }],
      },
    },
  });
  return {
    store: store.name,
    weekStart,
    items: clipList(
      (week?.shifts ?? []).map((shift) => ({
        dayIndex: shift.dayIndex,
        who: personName(shift.user),
        start: formatMinutesAsClock(shift.startMin),
        end: formatMinutesAsClock(shift.endMin),
      })),
    ),
  };
}

async function readAnalytics(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  if (!(await isStoreModuleEnabled(store.id, "analytics"))) {
    return { error: "module_off" };
  }
  const report = await buildOwnerAnalyticsReport(access.clientId, {
    storeId: isAccountOwner(access.clientRole) ? store.id : store.id,
  });
  return {
    store: store.name,
    missedExpired: report.missedExpired.entryCount,
    wasteThisWeek: report.waste.thisWeekQty,
    wasteThisMonth: report.waste.thisMonthQty,
    markdowns: report.markdown.reducedCount,
    coverageGaps: report.shiftCoverage.gapDays,
    staffAdds: report.staff.adds.slice(0, 8),
    staffRemoves: report.staff.removes.slice(0, 8),
  };
}

async function readBilling(access: AssistantAccess) {
  const client = await db.client.findUnique({
    where: { id: access.clientId },
    select: {
      paymentsRequired: true,
      payments: {
        select: { year: true, month: true, amountPaid: true, paidAt: true },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 12,
      },
    },
  });
  return {
    paymentsRequired: client?.paymentsRequired ?? false,
    months: (client?.payments ?? []).map((row) => ({
      year: row.year,
      month: row.month,
      amountPaid: row.amountPaid,
      paidAt: row.paidAt?.toISOString() ?? null,
    })),
  };
}

async function readActivity(access: AssistantAccess, args: AssistantReadArgs) {
  const result = await queryAuditLog({
    clientId: access.clientId,
    storeId: args.storeId || undefined,
    q: args.query,
    page: 1,
    pageSize: 20,
    eventsAllowlist: OWNER_ACTIVITY_EVENTS,
  });
  return {
    items: result.entries.map((entry) => ({
      username: entry.username,
      event: entry.event,
      details: entry.details,
      occurredAt: entry.occurredAt.toISOString(),
    })),
  };
}

async function readRegulatory(
  access: AssistantAccess,
  args: AssistantReadArgs,
) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const month = args.month ?? currentRegulatoryMonth();
  const pack = await loadRegulatoryPack(store.id, store.name, month);
  return {
    store: pack.storeName,
    month: pack.month,
    temperatures: clipList(pack.temperatures),
    tasks: clipList(pack.tasks),
    writeOffs: clipList(pack.writeOffs),
    incoming: clipList(pack.incoming),
    healthBooks: clipList(pack.healthBooks),
    ddd: clipList(pack.ddd),
  };
}

export async function readAssistantSection(
  access: AssistantAccess,
  args: AssistantReadArgs,
  locale: Locale = "en",
): Promise<unknown> {
  if (!assistantCanRead(access, args.section)) {
    return { error: "not_allowed", section: args.section };
  }
  switch (args.section) {
    case "stores":
      return { stores: access.stores, selected: access.selectedStoreName };
    case "help":
      return readAssistantHelp(access, locale, args.query);
    case "expiry":
      return readExpiry(access, args);
    case "buyList":
      return readBuyList(access, args);
    case "tasks":
      return readTasks(access, args);
    case "temperature":
      return readTemperature(access, args);
    case "incoming":
      return readIncoming(access, args);
    case "healthBooks":
      return readHealthBooks(access, args);
    case "ddd":
      return readDdd(access, args);
    case "writeOffs":
      return readWriteOffs(access, args);
    case "team":
      return readTeam(access);
    case "schedule":
      return readSchedule(access, args);
    case "analytics":
      return readAnalytics(access, args);
    case "billing":
      return readBilling(access);
    case "activity":
      return readActivity(access, args);
    case "regulatory":
      return readRegulatory(access, args);
    default:
      return { error: "unknown_section" };
  }
}

export async function loadAssistantOverview(
  access: AssistantAccess,
): Promise<AssistantOverview> {
  const overview: AssistantOverview = {
    user: {
      username: access.username,
      role: access.clientRole,
      homeUser: access.homeUser,
    },
    selectedStore: {
      id: access.selectedStoreId,
      name: access.selectedStoreName,
    },
    stores: access.stores,
    sections: access.sections,
  };

  if (assistantCanRead(access, "expiry")) {
    const expiry = (await readExpiry(access, { section: "expiry" })) as {
      items?: Array<{ name: string; quantity: number; expiryDate: string }>;
    };
    const now = new Date();
    const today = ymdUtc(now);
    const items = expiry.items ?? [];
    const total = await db.inventoryEntry.count({
      where: { storeId: access.selectedStoreId, ...activeInventoryWhere },
    });
    overview.expiry = {
      total,
      expired: items.filter((item) => item.expiryDate < today).length,
      soon: items.slice(0, 12),
    };
  }

  if (assistantCanRead(access, "tasks")) {
    const tasks = (await readTasks(access, { section: "tasks" })) as {
      items?: Array<{ title: string; done: boolean; doneBy: string | null }>;
    };
    const items = tasks.items ?? [];
    overview.tasks = {
      due: items.length,
      open: items.filter((item) => !item.done).length,
      items: items.slice(0, 12),
    };
  }

  if (assistantCanRead(access, "temperature")) {
    const temps = (await readTemperature(access, {
      section: "temperature",
    })) as {
      items?: Array<{
        title: string;
        celsius: number | null;
        done: boolean;
        doneBy: string | null;
      }>;
    };
    const items = temps.items ?? [];
    overview.temperature = {
      points: items.length,
      missing: items.filter((item) => !item.done).length,
      items: items.slice(0, 12),
    };
  }

  return overview;
}
