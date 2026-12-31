import { NextResponse } from "next/server";
import { z } from "zod";
import { apiT } from "@/i18n";
import { auditDddCreated } from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  createNextDddVisit,
  listDddVisits,
  requireDddAccess,
  toDddVisitDto,
} from "@/lib/ddd";

const createSchema = z.object({
  storeId: z.string().min(1),
});

function accessError(request: Request, error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "MODULE_OFF") {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }
  return NextResponse.json(
    { error: apiT(request, "errors.forbidden") },
    { status: 403 },
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  let access;
  try {
    access = await requireDddAccess(storeId);
  } catch (error) {
    return accessError(request, error);
  }

  const visits = await listDddVisits(access.storeId);
  return NextResponse.json({ storeId: access.storeId, visits });
}

export async function POST(request: Request) {
  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  let access;
  try {
    access = await requireDddAccess(parsed.data.storeId);
  } catch (error) {
    return accessError(request, error);
  }

  const created = await createNextDddVisit(access.storeId);
  const visit = toDddVisitDto(created.visit);
  if (created.created) {
    await logAuditEvent(
      request,
      access,
      "ddd_created",
      auditDddCreated({
        treatedOn: visit.treatedOn,
        description: visit.description,
      }),
    );
  }
  return NextResponse.json({ visit, created: created.created });
}
