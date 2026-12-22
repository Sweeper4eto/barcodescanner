import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import {
  isAccountStoreModuleOn,
  type StoreModuleKey,
} from "@/lib/store-modules";

export async function isStoreModuleEnabled(
  storeId: string,
  module: StoreModuleKey,
): Promise<boolean> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      moduleChecklists: true,
      moduleTemperature: true,
      moduleAnalytics: true,
      client: {
        select: {
          moduleChecklists: true,
          moduleTemperature: true,
          moduleAnalytics: true,
        },
      },
    },
  });
  if (!store) return false;
  if (module === "checklists") {
    return isAccountStoreModuleOn(
      store.client.moduleChecklists,
      store.moduleChecklists,
    );
  }
  if (module === "temperature") {
    return isAccountStoreModuleOn(
      store.client.moduleTemperature,
      store.moduleTemperature,
    );
  }
  return isAccountStoreModuleOn(
    store.client.moduleAnalytics,
    store.moduleAnalytics,
  );
}

/** 404 when the account master or this location has the module off. */
export async function storeModuleDisabledResponse(
  request: Request,
  storeId: string,
  module: StoreModuleKey,
) {
  if (await isStoreModuleEnabled(storeId, module)) return null;
  return NextResponse.json(
    { error: apiT(request, "errors.entryNotFound") },
    { status: 404 },
  );
}
