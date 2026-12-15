import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { listManagedStoreIds } from "@/lib/client-owner";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import { isAccountOwner } from "@/lib/client-roles";
import { parseScheduleAccess } from "@/lib/schedule";
import { resolveScheduleBoardStores } from "@/lib/schedule-board-stores";

/** Stores to show as schedule columns for the current user. */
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
  const selectedStoreId = url.searchParams.get("storeId")?.trim() ?? "";

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      clientRole: true,
      client: {
        select: {
          scheduleEnabled: true,
          scheduleSeeAllStores: true,
        },
      },
    },
  });
  if (!user?.client) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const scheduleEnabled = user.client.scheduleEnabled ?? true;
  if (!scheduleEnabled) {
    return NextResponse.json({
      seeAllStores: false,
      stores: [] as Array<{ id: string; name: string; canEdit: boolean }>,
    });
  }

  const clientStores = await db.store.findMany({
    where: { clientId: session.clientId, active: true },
    select: { id: true, name: true, scheduleAccess: true },
    orderBy: { name: "asc" },
  });

  const managedStoreIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    user.clientRole,
  );

  const clientSeeAll = Boolean(user.client.scheduleSeeAllStores);
  const owner = isAccountOwner(user.clientRole);
  const stores = resolveScheduleBoardStores({
    role: user.clientRole,
    selectedStoreId,
    seeAllStores: clientSeeAll,
    clientStores: clientStores.map((store) => ({
      id: store.id,
      name: store.name,
      scheduleAccess: parseScheduleAccess(store.scheduleAccess),
    })),
    managedStoreIds,
  });

  return NextResponse.json({
    // Owners always multi-column; flag still reflects settings for managers/staff.
    seeAllStores: owner || clientSeeAll,
    stores,
  });
}
