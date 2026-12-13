import { NextResponse } from "next/server";
import { z } from "zod";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import { requireSession } from "@/lib/auth";
import { isStoreManagerLike } from "@/lib/client-roles";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import { SCHEDULE_ACCESS_OPTIONS } from "@/lib/schedule";
import {
  INCOMING_MODULE_AVAILABLE,
  parseStoreModuleSettings,
} from "@/lib/store-modules";

async function loadStoreModules(storeId: string, clientId: string) {
  const store = await db.store.findFirst({
    where: { id: storeId, clientId, active: true },
    select: {
      id: true,
      scheduleAccess: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      client: { select: { scheduleEnabled: true, homeUser: true } },
    },
  });
  return store;
}

function modulesPayload(
  store: NonNullable<Awaited<ReturnType<typeof loadStoreModules>>>,
) {
  const parsed = parseStoreModuleSettings(store);
  const scheduleEnabled = store.client.scheduleEnabled ?? true;
  return {
    storeId: store.id,
    homeUser: store.client.homeUser,
    scheduleEnabled,
    scheduleAccess: scheduleEnabled ? parsed.scheduleAccess : ("disabled" as const),
    checklists: parsed.checklists,
    temperature: parsed.temperature,
    analytics: parsed.analytics,
    incoming: INCOMING_MODULE_AVAILABLE,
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
  const managed =
    isStoreManagerLike(user?.clientRole) &&
    (await listManagedStoreIds(
      session.userId,
      session.clientId,
      user?.clientRole,
    )).includes(storeId);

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

  return NextResponse.json(modulesPayload(store));
}

const patchSchema = z.object({
  storeId: z.string().min(1),
  scheduleAccess: z.enum(SCHEDULE_ACCESS_OPTIONS).optional(),
  checklists: z.boolean().optional(),
  temperature: z.boolean().optional(),
  analytics: z.boolean().optional(),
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

  const updated = await db.store.update({
    where: { id: parsed.data.storeId },
    data: {
      ...(parsed.data.scheduleAccess != null
        ? { scheduleAccess: parsed.data.scheduleAccess }
        : {}),
      ...(parsed.data.checklists != null
        ? { moduleChecklists: parsed.data.checklists }
        : {}),
      ...(parsed.data.temperature != null
        ? { moduleTemperature: parsed.data.temperature }
        : {}),
      ...(parsed.data.analytics != null
        ? { moduleAnalytics: parsed.data.analytics }
        : {}),
    },
    select: {
      id: true,
      scheduleAccess: true,
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      client: { select: { scheduleEnabled: true, homeUser: true } },
    },
  });

  // Keep account-level field in sync for legacy /api/auth/me readers.
  if (parsed.data.scheduleAccess != null && current.client.scheduleEnabled) {
    await db.client.update({
      where: { id: session.clientId },
      data: { scheduleAccess: parsed.data.scheduleAccess },
    });
  }

  return NextResponse.json(modulesPayload(updated));
}
