import { NextResponse } from "next/server";
import { apiT } from "@/i18n";
import {
  currentRegulatoryMonth,
  isRegulatoryMonth,
  loadRegulatoryPack,
  requireRegulatoryAccess,
} from "@/lib/regulatory";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const monthRaw = url.searchParams.get("month")?.trim() ?? "";
  const month = monthRaw || currentRegulatoryMonth();

  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  if (!isRegulatoryMonth(month)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  let access;
  try {
    access = await requireRegulatoryAccess(storeId);
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const pack = await loadRegulatoryPack(
    access.storeId,
    access.storeName,
    month,
  );
  return NextResponse.json(pack);
}
