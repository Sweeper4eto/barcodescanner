import { requireAdminResponse } from "@/lib/admin-guard";
import { NextResponse } from "next/server";
import {
  type AuditAccountKind,
  type AuditFilter,
  attachAccountNamesToAuditEntries,
  getAuditFilterOptions,
  queryAuditLog,
  serializeAuditEntries,
} from "@/lib/audit-log";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";

const FILTERS: AuditFilter[] = [
  "all",
  "auth",
  "inventory",
  "inventory_added",
  "inventory_removed",
  "inventory_write_off",
  "checklists",
  "products",
  "admin",
];
const ACCOUNT_KINDS: AuditAccountKind[] = ["business", "household"];

export async function GET(request: Request) {
  const admin = await requireAdminResponse(request);
  if (admin instanceof NextResponse) return admin;

  try {
    const { searchParams } = new URL(request.url);
    const filterRaw = searchParams.get("filter") ?? "all";
    const filter: AuditFilter = FILTERS.includes(filterRaw as AuditFilter)
      ? (filterRaw as AuditFilter)
      : "all";
    const kindRaw = searchParams.get("accountKind") ?? "business";
    const accountKind: AuditAccountKind = ACCOUNT_KINDS.includes(
      kindRaw as AuditAccountKind,
    )
      ? (kindRaw as AuditAccountKind)
      : "business";

    const includeOptions = searchParams.get("options") === "1";
    const clientId = searchParams.get("clientId") ?? undefined;
    const storeId = searchParams.get("storeId")?.trim() || undefined;
    const storeNameParam = searchParams.get("store")?.trim() || undefined;
    // Prefer storeId; resolve name so legacy rows without storeId still match details.
    let storeName = storeNameParam;
    if (storeId && !storeName) {
      const storeRow = await db.store.findUnique({
        where: { id: storeId },
        select: { name: true },
      });
      storeName = storeRow?.name;
    }
    const [result, options] = await Promise.all([
      queryAuditLog({
        filter,
        q: searchParams.get("q") ?? undefined,
        accountKind,
        clientId,
        username: searchParams.get("username") ?? undefined,
        storeId,
        store: storeName,
        ip: searchParams.get("ip") ?? undefined,
        dateFrom: searchParams.get("dateFrom") ?? undefined,
        dateTo: searchParams.get("dateTo") ?? undefined,
        timeFrom: searchParams.get("timeFrom") ?? undefined,
        timeTo: searchParams.get("timeTo") ?? undefined,
        page: Number(searchParams.get("page") ?? "1"),
        pageSize: Number(searchParams.get("pageSize") ?? "20"),
      }),
      includeOptions
        ? getAuditFilterOptions({ clientId, accountKind })
        : Promise.resolve(null),
    ]);

    const entries = await attachAccountNamesToAuditEntries(
      serializeAuditEntries(result.entries),
    );

    return NextResponse.json({
      ...result,
      entries,
      ...(options ? { options } : {}),
    });
  } catch (error) {
    console.error("audit-log GET failed:", error);
    return NextResponse.json(
      { error: apiT(request, "errors.auditLogFailed") },
      { status: 500 },
    );
  }
}
