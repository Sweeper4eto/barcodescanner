import { NextResponse } from "next/server";
import { z } from "zod";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import { requireSession } from "@/lib/auth";
import { isAccountOwner, isStoreManagerLike } from "@/lib/client-roles";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import { auditFieldChange, auditScheduleSettingsUpdated } from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  formatMinutesAsClock,
  isValidScheduleHoursPair,
  resolveScheduleHours,
  SCHEDULE_ACCESS_OPTIONS,
} from "@/lib/schedule";
import { parseStoreModuleSettings } from "@/lib/store-modules";

async function loadStoreModules(storeId: string, clientId: string) {
  const store = await db.store.findFirst({
    where: { id: storeId, clientId, active: true },
    select: {
      id: true,
      name: true,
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
          homeUser: true,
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
  return store;
}

async function loadModuleStores(clientId: string, managedIds: string[]) {
  const ids = [...new Set(managedIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const stores = await db.store.findMany({
    where: {
      clientId,
      active: true,
      id: { in: ids },
    },
    select: {
      id: true,
      name: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      moduleHealthBooks: true,
      moduleDdd: true,
    },
    orderBy: { name: "asc" },
  });
  return stores.map((store) => ({
    id: store.id,
    name: store.name,
    checklists: store.moduleChecklists !== false,
    temperature: store.moduleTemperature !== false,
    analytics: store.moduleAnalytics !== false,
    healthBooks: store.moduleHealthBooks !== false,
    ddd: store.moduleDdd !== false,
  }));
}

async function loadHoursStores(clientId: string, managedIds: string[]) {
  const ids = [...new Set(managedIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const stores = await db.store.findMany({
    where: {
      clientId,
      active: true,
      id: { in: ids },
    },
    select: {
      id: true,
      name: true,
      scheduleOpenMin: true,
      scheduleCloseMin: true,
    },
    orderBy: { name: "asc" },
  });
  return stores.map((store) => ({
    id: store.id,
    name: store.name,
    scheduleOpenMin: store.scheduleOpenMin,
    scheduleCloseMin: store.scheduleCloseMin,
    customHours: store.scheduleOpenMin != null && store.scheduleCloseMin != null,
  }));
}

function modulesPayload(
  store: NonNullable<Awaited<ReturnType<typeof loadStoreModules>>>,
  hoursStores: Awaited<ReturnType<typeof loadHoursStores>>,
  moduleStores: Awaited<ReturnType<typeof loadModuleStores>>,
) {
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
  const scheduleEnabled = store.client.scheduleEnabled ?? true;
  const hours = resolveScheduleHours({
    clientOpenMin: store.client.scheduleOpenMin,
    clientCloseMin: store.client.scheduleCloseMin,
    storeOpenMin: store.scheduleOpenMin,
    storeCloseMin: store.scheduleCloseMin,
  });
  return {
    storeId: store.id,
    homeUser: store.client.homeUser,
    scheduleEnabled,
    scheduleAccess: scheduleEnabled ? parsed.scheduleAccess : ("disabled" as const),
    scheduleSeeAllStores: Boolean(store.client.scheduleSeeAllStores),
    scheduleDefaultOpenMin: store.client.scheduleOpenMin,
    scheduleDefaultCloseMin: store.client.scheduleCloseMin,
    scheduleOpenMin: hours.openMin,
    scheduleCloseMin: hours.closeMin,
    scheduleHoursCustom:
      store.scheduleOpenMin != null && store.scheduleCloseMin != null,
    scheduleHoursStores: hoursStores,
    checklists: parsed.checklists,
    temperature: parsed.temperature,
    analytics: parsed.analytics,
    healthBooks: parsed.healthBooks,
    checklistsAccount: store.client.moduleChecklists !== false,
    temperatureAccount: store.client.moduleTemperature !== false,
    analyticsAccount: store.client.moduleAnalytics !== false,
    healthBooksAccount: store.client.moduleHealthBooks === true,
    healthBooksAny:
      store.client.moduleHealthBooks === true &&
      moduleStores.some((row) => row.healthBooks),
    ddd: parsed.ddd,
    dddAccount: store.client.moduleDdd === true,
    dddAny:
      store.client.moduleDdd === true &&
      moduleStores.some((row) => row.ddd),
    moduleStores,
    incoming: parsed.incoming,
  };
}

/** Any store-linked user may read modules for hub visibility. */
export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }
  if (session.role !== "USER" || !session.clientId) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }

  const link = await db.userStore.findUnique({
    where: {
      userId_storeId: { userId: session.userId, storeId },
    },
    select: { storeId: true },
  });
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { clientRole: true },
  });
  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    user?.clientRole,
  );
  const managed =
    isStoreManagerLike(user?.clientRole) && managedIds.includes(storeId);

  if (!link && !managed) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const store = await loadStoreModules(storeId, session.clientId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  const hoursStores = await loadHoursStores(session.clientId, managedIds);
  const moduleStores = await loadModuleStores(session.clientId, managedIds);
  return NextResponse.json(modulesPayload(store, hoursStores, moduleStores));
}

const hoursMinSchema = z.number().int().min(0).max(24 * 60);

const patchSchema = z.object({
  storeId: z.string().min(1),
  scheduleAccess: z.enum(SCHEDULE_ACCESS_OPTIONS).optional(),
  scheduleSeeAllStores: z.boolean().optional(),
  scheduleDefaultOpenMin: hoursMinSchema.optional(),
  scheduleDefaultCloseMin: hoursMinSchema.optional(),
  scheduleHoursStoreId: z.string().min(1).optional(),
  scheduleStoreOpenMin: hoursMinSchema.nullable().optional(),
  scheduleStoreCloseMin: hoursMinSchema.nullable().optional(),
  checklists: z.boolean().optional(),
  temperature: z.boolean().optional(),
  analytics: z.boolean().optional(),
  healthBooks: z.boolean().optional(),
  ddd: z.boolean().optional(),
  checklistsAccount: z.boolean().optional(),
  temperatureAccount: z.boolean().optional(),
  analyticsAccount: z.boolean().optional(),
  healthBooksAccount: z.boolean().optional(),
  dddAccount: z.boolean().optional(),
  incomingAccount: z.boolean().optional(),
  incomingConsent: z.boolean().optional(),
  checklistsAll: z.boolean().optional(),
  temperatureAll: z.boolean().optional(),
  analyticsAll: z.boolean().optional(),
  healthBooksAll: z.boolean().optional(),
  dddAll: z.boolean().optional(),
  moduleStoreId: z.string().min(1).optional(),
});

/** Owner or store manager may change modules for a managed location. */
export async function PATCH(request: Request) {
  let session;
  try {
    session = await requireStoreManagerOrOwner();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  if (!managedIds.includes(parsed.data.storeId)) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const current = await loadStoreModules(parsed.data.storeId, session.clientId);
  if (!current) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  if (
    parsed.data.scheduleAccess != null &&
    !current.client.scheduleEnabled
  ) {
    return NextResponse.json(
      { error: apiT(request, "schedule.featureDisabled") },
      { status: 403 },
    );
  }

  const hasDefaultOpen = parsed.data.scheduleDefaultOpenMin != null;
  const hasDefaultClose = parsed.data.scheduleDefaultCloseMin != null;
  if (hasDefaultOpen !== hasDefaultClose) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  if (
    hasDefaultOpen &&
    hasDefaultClose &&
    !isValidScheduleHoursPair(
      parsed.data.scheduleDefaultOpenMin!,
      parsed.data.scheduleDefaultCloseMin!,
    )
  ) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const customStoreId = parsed.data.scheduleHoursStoreId?.trim() || "";
  const hasStoreOpen = parsed.data.scheduleStoreOpenMin !== undefined;
  const hasStoreClose = parsed.data.scheduleStoreCloseMin !== undefined;
  if (hasStoreOpen || hasStoreClose || customStoreId) {
    if (!customStoreId || !managedIds.includes(customStoreId)) {
      return NextResponse.json(
        { error: apiT(request, "errors.noStoreAccess") },
        { status: 403 },
      );
    }
    if (!hasStoreOpen || !hasStoreClose) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    const open = parsed.data.scheduleStoreOpenMin;
    const close = parsed.data.scheduleStoreCloseMin;
    const clearing = open == null && close == null;
    if (!clearing && (open == null || close == null)) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    if (!clearing && !isValidScheduleHoursPair(open!, close!)) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
  }

  let customHoursBefore: {
    name: string;
    open: number | null;
    close: number | null;
  } | null = null;
  if (customStoreId) {
    const hoursStore = await db.store.findFirst({
      where: { id: customStoreId, clientId: session.clientId, active: true },
      select: { name: true, scheduleOpenMin: true, scheduleCloseMin: true },
    });
    if (hoursStore) {
      customHoursBefore = {
        name: hoursStore.name,
        open: hoursStore.scheduleOpenMin,
        close: hoursStore.scheduleCloseMin,
      };
    }
  }

  if (parsed.data.scheduleSeeAllStores != null || hasDefaultOpen) {
    await db.client.update({
      where: { id: session.clientId },
      data: {
        ...(parsed.data.scheduleSeeAllStores != null
          ? { scheduleSeeAllStores: parsed.data.scheduleSeeAllStores }
          : {}),
        ...(hasDefaultOpen
          ? {
              scheduleOpenMin: parsed.data.scheduleDefaultOpenMin!,
              scheduleCloseMin: parsed.data.scheduleDefaultCloseMin!,
            }
          : {}),
      },
    });
  }

  if (customStoreId && hasStoreOpen && hasStoreClose) {
    const open = parsed.data.scheduleStoreOpenMin;
    const close = parsed.data.scheduleStoreCloseMin;
    await db.store.update({
      where: { id: customStoreId },
      data:
        open == null && close == null
          ? { scheduleOpenMin: null, scheduleCloseMin: null }
          : { scheduleOpenMin: open!, scheduleCloseMin: close! },
    });
  }

  const wantsAccountModule =
    parsed.data.checklistsAccount != null ||
    parsed.data.temperatureAccount != null ||
    parsed.data.analyticsAccount != null ||
    parsed.data.healthBooksAccount != null ||
    parsed.data.dddAccount != null ||
    parsed.data.incomingAccount != null;
  if (wantsAccountModule && !isAccountOwner(session.clientRole)) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }
  if (parsed.data.incomingAccount === true && parsed.data.incomingConsent !== true) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  if (wantsAccountModule) {
    await db.client.update({
      where: { id: session.clientId },
      data: {
        ...(parsed.data.checklistsAccount != null
          ? { moduleChecklists: parsed.data.checklistsAccount }
          : {}),
        ...(parsed.data.temperatureAccount != null
          ? { moduleTemperature: parsed.data.temperatureAccount }
          : {}),
        ...(parsed.data.analyticsAccount != null
          ? { moduleAnalytics: parsed.data.analyticsAccount }
          : {}),
        ...(parsed.data.healthBooksAccount != null
          ? { moduleHealthBooks: parsed.data.healthBooksAccount }
          : {}),
        ...(parsed.data.dddAccount != null
          ? { moduleDdd: parsed.data.dddAccount }
          : {}),
        ...(parsed.data.incomingAccount != null
          ? {
              moduleIncoming: parsed.data.incomingAccount,
              ...(parsed.data.incomingAccount
                ? { incomingConsentAt: new Date() }
                : {}),
            }
          : {}),
      },
    });
  }

  const moduleStoreId = parsed.data.moduleStoreId?.trim() || parsed.data.storeId;
  const wantsStoreModule =
    parsed.data.checklists != null ||
    parsed.data.temperature != null ||
    parsed.data.analytics != null ||
    parsed.data.healthBooks != null ||
    parsed.data.ddd != null;
  if (wantsStoreModule && !managedIds.includes(moduleStoreId)) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  if (parsed.data.scheduleAccess != null) {
    await db.store.update({
      where: { id: parsed.data.storeId },
      data: { scheduleAccess: parsed.data.scheduleAccess },
    });
  }

  const wantsAllLocations =
    parsed.data.checklistsAll != null ||
    parsed.data.temperatureAll != null ||
    parsed.data.analyticsAll != null ||
    parsed.data.healthBooksAll != null ||
    parsed.data.dddAll != null;
  if (wantsAllLocations) {
    if (managedIds.length === 0) {
      return NextResponse.json(
        { error: apiT(request, "errors.noStoreAccess") },
        { status: 403 },
      );
    }
    await db.store.updateMany({
      where: {
        clientId: session.clientId,
        active: true,
        id: { in: managedIds },
      },
      data: {
        ...(parsed.data.checklistsAll != null
          ? { moduleChecklists: parsed.data.checklistsAll }
          : {}),
        ...(parsed.data.temperatureAll != null
          ? { moduleTemperature: parsed.data.temperatureAll }
          : {}),
        ...(parsed.data.analyticsAll != null
          ? { moduleAnalytics: parsed.data.analyticsAll }
          : {}),
        ...(parsed.data.healthBooksAll != null
          ? { moduleHealthBooks: parsed.data.healthBooksAll }
          : {}),
        ...(parsed.data.dddAll != null
          ? { moduleDdd: parsed.data.dddAll }
          : {}),
      },
    });
  }

  if (wantsStoreModule) {
    await db.store.update({
      where: { id: moduleStoreId },
      data: {
        ...(parsed.data.checklists != null
          ? { moduleChecklists: parsed.data.checklists }
          : {}),
        ...(parsed.data.temperature != null
          ? { moduleTemperature: parsed.data.temperature }
          : {}),
        ...(parsed.data.analytics != null
          ? { moduleAnalytics: parsed.data.analytics }
          : {}),
        ...(parsed.data.healthBooks != null
          ? { moduleHealthBooks: parsed.data.healthBooks }
          : {}),
        ...(parsed.data.ddd != null ? { moduleDdd: parsed.data.ddd } : {}),
      },
    });
  }

  const updated = await loadStoreModules(parsed.data.storeId, session.clientId);
  if (!updated) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  // Keep account-level field in sync for legacy /api/auth/me readers.
  if (parsed.data.scheduleAccess != null && current.client.scheduleEnabled) {
    await db.client.update({
      where: { id: session.clientId },
      data: { scheduleAccess: parsed.data.scheduleAccess },
    });
  }

  const hoursLabel = (open: number | null | undefined, close: number | null | undefined) => {
    if (open == null || close == null) return "default";
    return `${formatMinutesAsClock(open)}-${formatMinutesAsClock(close)}`;
  };
  const scheduleChanges = [
    parsed.data.scheduleAccess != null
      ? auditFieldChange("access", current.scheduleAccess, parsed.data.scheduleAccess)
      : null,
    parsed.data.scheduleSeeAllStores != null
      ? auditFieldChange(
          "see all stores",
          current.client.scheduleSeeAllStores ? "yes" : "no",
          parsed.data.scheduleSeeAllStores ? "yes" : "no",
        )
      : null,
    hasDefaultOpen
      ? auditFieldChange(
          "default hours",
          hoursLabel(current.client.scheduleOpenMin, current.client.scheduleCloseMin),
          hoursLabel(
            parsed.data.scheduleDefaultOpenMin,
            parsed.data.scheduleDefaultCloseMin,
          ),
        )
      : null,
    customHoursBefore
      ? auditFieldChange(
          `hours ${customHoursBefore.name}`,
          hoursLabel(customHoursBefore.open, customHoursBefore.close),
          hoursLabel(
            parsed.data.scheduleStoreOpenMin ?? null,
            parsed.data.scheduleStoreCloseMin ?? null,
          ),
        )
      : null,
  ];
  if (scheduleChanges.some((change) => Boolean(change))) {
    await logAuditEvent(
      request,
      session,
      "schedule_settings_updated",
      auditScheduleSettingsUpdated({
        storeName: customHoursBefore?.name ?? current.name,
        changes: scheduleChanges,
      }),
      { storeId: parsed.data.storeId },
    );
  }

  const hoursStores = await loadHoursStores(session.clientId, managedIds);
  const moduleStores = await loadModuleStores(session.clientId, managedIds);
  return NextResponse.json(modulesPayload(updated, hoursStores, moduleStores));
}
