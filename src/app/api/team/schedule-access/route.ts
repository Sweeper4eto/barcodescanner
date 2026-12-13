import { NextResponse } from "next/server";
import { z } from "zod";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import {
  SCHEDULE_ACCESS_OPTIONS,
  parseScheduleAccess,
} from "@/lib/schedule";

/**
 * Legacy Team schedule-access endpoint.
 * Prefer PATCH /api/settings/modules with storeId. When storeId is omitted,
 * updates the first managed store + account field.
 */
export async function GET(request: Request) {
  let session;
  try {
    session = await requireStoreManagerOrOwner();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const storeIdParam = url.searchParams.get("storeId")?.trim() ?? "";
  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  const storeId =
    storeIdParam && managedIds.includes(storeIdParam)
      ? storeIdParam
      : managedIds[0];

  const client = await db.client.findUnique({
    where: { id: session.clientId },
    select: { scheduleEnabled: true, scheduleAccess: true },
  });
  const scheduleEnabled = client?.scheduleEnabled ?? true;

  if (!storeId) {
    return NextResponse.json({
      scheduleEnabled,
      scheduleAccess: scheduleEnabled
        ? parseScheduleAccess(client?.scheduleAccess)
        : "disabled",
    });
  }

  const store = await db.store.findFirst({
    where: { id: storeId, clientId: session.clientId },
    select: { scheduleAccess: true },
  });

  return NextResponse.json({
    scheduleEnabled,
    scheduleAccess: scheduleEnabled
      ? parseScheduleAccess(store?.scheduleAccess ?? client?.scheduleAccess)
      : "disabled",
    storeId,
  });
}

const bodySchema = z.object({
  scheduleAccess: z.enum(SCHEDULE_ACCESS_OPTIONS),
  storeId: z.string().min(1).optional(),
});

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

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const current = await db.client.findUnique({
    where: { id: session.clientId },
    select: { scheduleEnabled: true },
  });
  if (!current?.scheduleEnabled) {
    return NextResponse.json(
      { error: apiT(request, "schedule.featureDisabled") },
      { status: 403 },
    );
  }

  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  const storeId =
    parsed.data.storeId && managedIds.includes(parsed.data.storeId)
      ? parsed.data.storeId
      : managedIds[0];

  if (storeId) {
    await db.store.update({
      where: { id: storeId },
      data: { scheduleAccess: parsed.data.scheduleAccess },
    });
  }

  const updated = await db.client.update({
    where: { id: session.clientId },
    data: { scheduleAccess: parsed.data.scheduleAccess },
    select: { scheduleEnabled: true, scheduleAccess: true },
  });

  return NextResponse.json({
    scheduleEnabled: updated.scheduleEnabled,
    scheduleAccess: parseScheduleAccess(updated.scheduleAccess),
    storeId: storeId ?? null,
  });
}
