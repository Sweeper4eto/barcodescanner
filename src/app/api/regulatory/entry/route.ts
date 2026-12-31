import { NextResponse } from "next/server";
import { apiT } from "@/i18n";
import {
  isRegulatoryEntryKind,
  isRegulatoryYmd,
  loadRegulatoryEntry,
  requireRegulatoryAccess,
} from "@/lib/regulatory";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const kind = url.searchParams.get("kind")?.trim() ?? "";
  const id = url.searchParams.get("id")?.trim() ?? "";
  const date = url.searchParams.get("date")?.trim() ?? "";

  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  if (!isRegulatoryEntryKind(kind) || !id) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  if ((kind === "temperature" || kind === "task") && !isRegulatoryYmd(date)) {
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

  const detail = await loadRegulatoryEntry(access.storeId, kind, id, date);
  if (!detail) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }
  return NextResponse.json(detail);
}
