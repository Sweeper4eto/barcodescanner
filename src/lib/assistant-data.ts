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
  CHECKLIST_TIME_ZONE,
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
  clientDefaultsFromRow,
  mergeClientDefaults,
  prefsFromUserRow,
} from "@/lib/expiry-notification-prefs";
import { healthBookNotifyAvailableForUser } from "@/lib/health-book-notify";
import { healthBookNotifyPrefsFromUserRow } from "@/lib/health-book-notify-prefs";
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
  expectedPaymentAmount,
  qualifyingReferralInclude,
  suggestedReferralDiscount,
  sumLocationFees,
} from "@/lib/location-fees";
import {
  BANK_TRANSFER_DETAILS,
  REVOLUT_DETAILS,
} from "@/lib/payment-methods";
import { paymentReferenceFor } from "@/lib/payment-reference";
import {
  billingStartPeriod,
  countStandingUnpaidMonths,
  paymentStandingFromUnpaid,
  periodFromDate,
  periodKey,
} from "@/lib/payment-status";
import { userPrefsSelect } from "@/lib/push-expiry";
import { teamUserHoursSummary } from "@/lib/schedule-month-hours";
import { parseStoreModuleSettings } from "@/lib/store-modules";
import {
  activeInventoryWhere,
  inventoryEntryInclude,
} from "@/lib/inventory";
import { filterInventoryEntriesBySearch } from "@/lib/inventory-search";
import { thisMonthWindow } from "@/lib/owner-analytics";
import { buildOwnerAnalyticsReport } from "@/lib/owner-analytics-query";
import { REGISTRATION_SUPPORT_PHONE_DISPLAY } from "@/lib/registration-code-public";
import { loadRegulatoryPack } from "@/lib/regulatory";
import { currentRegulatoryMonth } from "@/lib/regulatory-shared";
import {
  formatMinutesAsClock,
  mondayOfWeek,
  parseScheduleAccess,
  resolveScheduleHours,
} from "@/lib/schedule";
import { isStoreModuleEnabled } from "@/lib/store-module-access";
import { temperatureCalendarYmd } from "@/lib/temperature";
import { readAssistantHelp } from "@/lib/assistant-help";
import type { Locale } from "@/i18n";

export const ASSISTANT_TIME_ZONE = CHECKLIST_TIME_ZONE;

export type AssistantOverview = {
  today: string;
  timeZone: string;
  user: {
    username: string;
    role: string;
    homeUser: boolean;
  };
  selectedStore: { id: string; name: string };
  stores: Array<{ id: string; name: string }>;
  sections: AssistantSection[];
  support: {
    screenEn: string;
    screenBg: string;
    phone: string;
  };
  notifications?: {
    screenEn: string;
    screenBg: string;
    earlyEnabled: boolean;
    earlyDays: number;
    urgentEnabled: boolean;
    urgentDays: number;
    time1: string;
    time2: string;
    healthBooks?: {
      enabled: boolean;
      days: number;
      time: string;
    };
  };
  settings?: {
    screenEn: string;
    screenBg: string;
    checklists: boolean;
    temperature: boolean;
    analytics: boolean;
    healthBooks: boolean;
    ddd: boolean;
    incoming: boolean;
    scheduleEnabled: boolean;
  };
  writeOffs?: {
    screenEn: string;
    screenBg: string;
    period: "thisMonth";
    top: Array<{ name: string; writeOffQty: number }>;
  };
  expiry?: {
    total: number;
    expired: number;
    soon: Array<{
      name: string;
      quantity: number;
      expiryDate: string;
      daysLeft: number;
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

export function assistantCalendarToday(date: Date = new Date()): string {
  return checklistCalendarYmd(date, ASSISTANT_TIME_ZONE);
}

export function assistantDaysLeft(expiryYmd: string, todayYmd: string): number {
  const [year, month, day] = todayYmd.split("-").map(Number);
  const [expiryYear, expiryMonth, expiryDay] = expiryYmd.split("-").map(Number);
  const todayUtc = Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1);
  const expiryUtc = Date.UTC(
    expiryYear ?? 0,
    (expiryMonth ?? 1) - 1,
    expiryDay ?? 1,
  );
  return Math.round((expiryUtc - todayUtc) / 86_400_000);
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

const DAIRY_QUERY = /^(млечн\p{L}*|dairy|milk products?)$/iu;
const DAIRY_NAME =
  /мляк|milk|сирен|cheese|кисел|yogurt|yoghurt|кашкавал|извара|масло|butter|сметана|cream/i;

export const ASSISTANT_SUPPORT = {
  screenEn: "Support",
  screenBg: "Поддръжка",
  phone: REGISTRATION_SUPPORT_PHONE_DISPLAY,
} as const;

export const ASSISTANT_STATISTICS_SCREEN = {
  screenEn: "Statistics",
  screenBg: "Статистика",
} as const;

export function rankAssistantWriteOffs(
  rows: Array<{ name: string; writeOffQuantity: number }>,
): Array<{ name: string; writeOffQty: number }> {
  const byName = new Map<string, number>();
  for (const row of rows) {
    if (row.writeOffQuantity <= 0) continue;
    byName.set(row.name, (byName.get(row.name) ?? 0) + row.writeOffQuantity);
  }
  return [...byName.entries()]
    .map(([name, writeOffQty]) => ({ name, writeOffQty }))
    .sort(
      (a, b) =>
        b.writeOffQty - a.writeOffQty || a.name.localeCompare(b.name),
    );
}

export function assistantExpiryQueryMatches(
  productName: string,
  query: string,
): boolean {
  const needle = query.trim();
  if (!needle) return true;
  if (DAIRY_QUERY.test(needle)) return DAIRY_NAME.test(productName);
  return true;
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
    ? (DAIRY_QUERY.test(query)
        ? rows.filter((row) => assistantExpiryQueryMatches(row.product.name, query))
        : filterInventoryEntriesBySearch(rows, query)
      ).slice(0, ASSISTANT_LIST_CAP)
    : rows;
  const today = assistantCalendarToday(now);
  return {
    store: store.name,
    today,
    query: query || null,
    items: matched.map((row) => {
      const expiryDate = ymdUtc(row.expiryDate);
      return {
        name: row.product.name,
        barcode: row.barcode,
        quantity: row.quantity,
        expiryDate,
        daysLeft: assistantDaysLeft(expiryDate, today),
        lot: row.lot,
        addedBy: row.addedByUser?.username ?? null,
        priceDiscountPercent: row.priceDiscountPercent,
        priceReduced: row.priceReducedAt != null,
      };
    }),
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
        const entries =
          "entries" in doc && Array.isArray(doc.entries) ? doc.entries : [];
        return {
          supplierName: item.supplierName,
          documentNumber: item.documentNumber,
          journalYmd: item.journalYmd,
          addedByName: item.addedByName,
          comment: item.comment,
          products: entries.slice(0, 12).map((entry) => ({
            name: entry.productName,
            quantity: entry.quantity,
            expiryDate: entry.expiryYmd,
          })),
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
  const query = args.query?.trim().toLowerCase() ?? "";
  const month = thisMonthWindow();
  const [rows, monthRows] = await Promise.all([
    db.inventoryEntry.findMany({
      where: {
        storeId: store.id,
        deletedAt: null,
        removedAt: { not: null },
        writeOffQuantity: { gt: 0 },
      },
      include: { product: true },
      orderBy: { removedAt: "desc" },
      take: ASSISTANT_LIST_CAP,
    }),
    db.inventoryEntry.findMany({
      where: {
        storeId: store.id,
        deletedAt: null,
        removedAt: { gte: month.start, lt: month.end },
        writeOffQuantity: { gt: 0 },
      },
      include: { product: true },
    }),
  ]);
  const matchesQuery = (name: string) =>
    query ? name.toLowerCase().includes(query) : true;
  return {
    store: store.name,
    ...ASSISTANT_STATISTICS_SCREEN,
    period: "thisMonth" as const,
    top: rankAssistantWriteOffs(
      monthRows
        .filter((row) => matchesQuery(row.product.name))
        .map((row) => ({
          name: row.product.name,
          writeOffQuantity: row.writeOffQuantity ?? 0,
        })),
    ).slice(0, 12),
    items: rows
      .filter((row) => matchesQuery(row.product.name))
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
  const clipped = clipList(visible);
  const items = await Promise.all(
    clipped.map(async (user) => {
      const hours = await teamUserHoursSummary(access.clientId, user.id);
      return {
        username: user.username,
        displayName: user.displayName,
        role: user.clientRole,
        active: user.active,
        stores: user.storeLinks.map((link) => link.store.name),
        hoursWorkedMin: hours.hoursWorkedMin,
        hoursProjectedMin: hours.hoursProjectedMin,
      };
    }),
  );
  return { items };
}

async function readSchedule(access: AssistantAccess, args: AssistantReadArgs) {
  const store = assistantStoreOrSelected(access, args.storeId);
  if (!store) return { error: "no_store_access" };
  const weekStart = mondayOfWeek();
  const storeHours = await db.store.findUnique({
    where: { id: store.id },
    select: {
      scheduleOpenMin: true,
      scheduleCloseMin: true,
      client: { select: { scheduleOpenMin: true, scheduleCloseMin: true } },
    },
  });
  const hours = resolveScheduleHours({
    clientOpenMin: storeHours?.client.scheduleOpenMin,
    clientCloseMin: storeHours?.client.scheduleCloseMin,
    storeOpenMin: storeHours?.scheduleOpenMin,
    storeCloseMin: storeHours?.scheduleCloseMin,
  });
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
    open: formatMinutesAsClock(hours.openMin),
    close: formatMinutesAsClock(hours.closeMin),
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
    staffMarkdowns: report.staff.markdowns.slice(0, 8),
    missedSamples: report.missedExpired.samples.slice(0, 8).map((row) => ({
      name: row.name,
      quantity: row.quantity,
      expiryDate: row.expiryDate,
    })),
    markdownThenWaste: report.markdownThenWaste.slice(0, 8).map((row) => ({
      name: row.name,
      writeOffQuantity: row.writeOffQuantity,
    })),
    coverageGapDates: report.shiftCoverage.gaps.slice(0, 8).map((gap) => gap.date),
    ...ASSISTANT_STATISTICS_SCREEN,
    topWasteProducts: report.topWasteProducts.slice(0, 12).map((row) => ({
      name: row.name,
      writeOffQty: row.writeOffQty,
      weekQty: row.weekQty,
      events: row.events,
    })),
  };
}

async function readBilling(access: AssistantAccess) {
  const client = await db.client.findUnique({
    where: { id: access.clientId },
    select: {
      homeUser: true,
      paymentsRequired: true,
      paymentsRequiredSince: true,
      createdAt: true,
      updatedAt: true,
      stores: { select: { id: true, name: true, active: true, monthlyFee: true } },
      payments: {
        select: { year: true, month: true, amountPaid: true, paidAt: true },
        orderBy: [{ year: "desc" }, { month: "desc" }],
        take: 12,
      },
      referrals: qualifyingReferralInclude,
    },
  });
  if (!client) return { error: "not_allowed" };
  const activeStores = client.stores.filter((store) => store.active);
  const locationsFeeTotal = sumLocationFees(activeStores);
  const referralCount = client.referrals.length;
  const expectedAmount = expectedPaymentAmount(locationsFeeTotal, referralCount);
  const current = periodFromDate(new Date());
  const paidKeys = new Set(
    client.payments.map((row) => periodKey(row.year, row.month)),
  );
  const start = billingStartPeriod({
    paymentsRequired: client.paymentsRequired,
    paymentsRequiredSince: client.paymentsRequiredSince,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt,
  });
  const unpaidMonths =
    start != null
      ? countStandingUnpaidMonths({
          billingStart: start,
          current,
          paidKeys,
        })
      : 0;
  const currentMonthPaid = paidKeys.has(periodKey(current.year, current.month));
  return {
    screenEn: "Billing",
    screenBg: "Плащания",
    paymentsRequired: client.paymentsRequired,
    standing: paymentStandingFromUnpaid(unpaidMonths, {
      homeUser: client.homeUser,
      paymentsRequired: client.paymentsRequired,
      expectedAmount,
      currentMonthPaid,
    }),
    unpaidMonths,
    expectedAmount,
    currentMonthPaid,
    referralCount,
    referralDiscount: suggestedReferralDiscount(referralCount),
    locations: activeStores.map((store) => ({
      name: store.name,
      monthlyFee: store.monthlyFee,
    })),
    pay: {
      recipientName: BANK_TRANSFER_DETAILS.recipientName,
      iban: BANK_TRANSFER_DETAILS.iban,
      bic: BANK_TRANSFER_DETAILS.bic,
      bankName: BANK_TRANSFER_DETAILS.bankName,
      revolut: REVOLUT_DETAILS.username,
      reference: paymentReferenceFor(access.clientId, current.year, current.month),
    },
    months: client.payments.map((row) => ({
      year: row.year,
      month: row.month,
      amountPaid: row.amountPaid,
      paidAt: row.paidAt?.toISOString() ?? null,
    })),
  };
}

async function readNotifications(access: AssistantAccess) {
  const user = await db.user.findUnique({
    where: { id: access.userId },
    select: {
      ...userPrefsSelect,
      clientId: true,
      clientRole: true,
      healthBookNotifyEnabled: true,
      healthBookNotifyDays: true,
      healthBookNotifyTime: true,
      client: {
        select: {
          ...userPrefsSelect.client.select,
          homeUser: true,
        },
      },
    },
  });
  if (!user) return { error: "not_allowed" };
  const prefs = mergeClientDefaults(
    prefsFromUserRow(user),
    clientDefaultsFromRow(user.client ?? undefined),
  );
  const healthBooks = healthBookNotifyPrefsFromUserRow(user);
  const healthAvailable = await healthBookNotifyAvailableForUser({
    userId: access.userId,
    clientId: user.clientId,
    clientRole: user.clientRole,
    homeUser: user.client?.homeUser === true,
  });
  return {
    screenEn: "Alerts",
    screenBg: "Известия",
    earlyEnabled: prefs.earlyEnabled,
    earlyDays: prefs.earlyDays,
    urgentEnabled: prefs.urgentEnabled,
    urgentDays: prefs.urgentDays,
    time1: prefs.time1,
    time2: prefs.time2,
    healthBooks: healthAvailable
      ? {
          enabled: healthBooks.enabled,
          days: healthBooks.days,
          time: healthBooks.time,
        }
      : undefined,
  };
}

async function readSettings(access: AssistantAccess) {
  const store = await db.store.findFirst({
    where: { id: access.selectedStoreId, clientId: access.clientId, active: true },
    select: {
      scheduleAccess: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      moduleHealthBooks: true,
      moduleDdd: true,
      scheduleOpenMin: true,
      scheduleCloseMin: true,
      client: {
        select: {
          scheduleEnabled: true,
          scheduleSeeAllStores: true,
          scheduleOpenMin: true,
          scheduleCloseMin: true,
          moduleChecklists: true,
          moduleTemperature: true,
          moduleAnalytics: true,
          moduleHealthBooks: true,
          moduleIncoming: true,
          moduleDdd: true,
        },
      },
    },
  });
  if (!store) return { error: "no_store_access" };
  const parsed = parseStoreModuleSettings({
    scheduleAccess: store.scheduleAccess,
    moduleChecklists: store.moduleChecklists,
    moduleTemperature: store.moduleTemperature,
    moduleAnalytics: store.moduleAnalytics,
    moduleHealthBooks: store.moduleHealthBooks,
    moduleDdd: store.moduleDdd,
    accountChecklists: store.client.moduleChecklists,
    accountTemperature: store.client.moduleTemperature,
    accountAnalytics: store.client.moduleAnalytics,
    accountHealthBooks: store.client.moduleHealthBooks,
    accountIncoming: store.client.moduleIncoming,
    accountDdd: store.client.moduleDdd,
  });
  const hours = resolveScheduleHours({
    clientOpenMin: store.client.scheduleOpenMin,
    clientCloseMin: store.client.scheduleCloseMin,
    storeOpenMin: store.scheduleOpenMin,
    storeCloseMin: store.scheduleCloseMin,
  });
  return {
    screenEn: "Settings",
    screenBg: "Настройки",
    store: access.selectedStoreName,
    scheduleEnabled: store.client.scheduleEnabled !== false,
    scheduleAccess: parseScheduleAccess(store.scheduleAccess),
    scheduleSeeAllStores: Boolean(store.client.scheduleSeeAllStores),
    scheduleOpen: formatMinutesAsClock(hours.openMin),
    scheduleClose: formatMinutesAsClock(hours.closeMin),
    checklists: parsed.checklists,
    temperature: parsed.temperature,
    analytics: parsed.analytics,
    healthBooks: parsed.healthBooks,
    ddd: parsed.ddd,
    incoming: parsed.incoming,
  };
}

function readSupport() {
  return {
    ...ASSISTANT_SUPPORT,
    canSendRequest: true,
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
    case "notifications":
      return readNotifications(access);
    case "settings":
      return readSettings(access);
    case "support":
      return readSupport();
    case "regulatory":
      return readRegulatory(access, args);
    default:
      return { error: "unknown_section" };
  }
}

export async function loadAssistantOverview(
  access: AssistantAccess,
): Promise<AssistantOverview> {
  const today = assistantCalendarToday();
  const overview: AssistantOverview = {
    today,
    timeZone: ASSISTANT_TIME_ZONE,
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
    support: { ...ASSISTANT_SUPPORT },
  };

  if (assistantCanRead(access, "notifications")) {
    const notifications = (await readNotifications(access)) as {
      screenEn?: string;
      screenBg?: string;
      earlyEnabled?: boolean;
      earlyDays?: number;
      urgentEnabled?: boolean;
      urgentDays?: number;
      time1?: string;
      time2?: string;
      healthBooks?: { enabled: boolean; days: number; time: string };
    };
    if (notifications.earlyDays != null && notifications.urgentDays != null) {
      overview.notifications = {
        screenEn: notifications.screenEn ?? "Alerts",
        screenBg: notifications.screenBg ?? "Известия",
        earlyEnabled: Boolean(notifications.earlyEnabled),
        earlyDays: notifications.earlyDays,
        urgentEnabled: Boolean(notifications.urgentEnabled),
        urgentDays: notifications.urgentDays,
        time1: notifications.time1 ?? "",
        time2: notifications.time2 ?? "",
        healthBooks: notifications.healthBooks,
      };
    }
  }

  if (assistantCanRead(access, "settings")) {
    const settings = (await readSettings(access)) as {
      checklists?: boolean;
      temperature?: boolean;
      analytics?: boolean;
      healthBooks?: boolean;
      ddd?: boolean;
      incoming?: boolean;
      scheduleEnabled?: boolean;
    };
    if (typeof settings.checklists === "boolean") {
      overview.settings = {
        screenEn: "Settings",
        screenBg: "Настройки",
        checklists: settings.checklists,
        temperature: Boolean(settings.temperature),
        analytics: Boolean(settings.analytics),
        healthBooks: Boolean(settings.healthBooks),
        ddd: Boolean(settings.ddd),
        incoming: Boolean(settings.incoming),
        scheduleEnabled: settings.scheduleEnabled !== false,
      };
    }
  }

  if (assistantCanRead(access, "writeOffs")) {
    const writeOffs = (await readWriteOffs(access, { section: "writeOffs" })) as {
      top?: Array<{ name: string; writeOffQty: number }>;
    };
    overview.writeOffs = {
      ...ASSISTANT_STATISTICS_SCREEN,
      period: "thisMonth",
      top: (writeOffs.top ?? []).slice(0, 8),
    };
  }

  if (assistantCanRead(access, "expiry")) {
    const expiry = (await readExpiry(access, { section: "expiry" })) as {
      items?: Array<{
        name: string;
        quantity: number;
        expiryDate: string;
        daysLeft: number;
      }>;
    };
    const items = expiry.items ?? [];
    const total = await db.inventoryEntry.count({
      where: { storeId: access.selectedStoreId, ...activeInventoryWhere },
    });
    overview.expiry = {
      total,
      expired: items.filter((item) => item.daysLeft < 0).length,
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
