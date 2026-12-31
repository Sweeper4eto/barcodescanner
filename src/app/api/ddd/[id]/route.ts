import { NextResponse } from "next/server";
import { z } from "zod";
import { apiT } from "@/i18n";
import {
  auditDddPassed,
  auditDddRemoved,
  auditDddUpdated,
} from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  loadDddVisitForAccess,
  removeDddVisit,
  requireDddAccess,
  toDddVisitDto,
  updateDddVisit,
} from "@/lib/ddd";
import { DDD_MAX_PHOTOS } from "@/lib/ddd-shared";
import { UploadError } from "@/lib/upload";

const patchSchema = z.object({
  storeId: z.string().min(1),
  treatedOn: z.string().trim().nullable().optional(),
  description: z.string().max(2000).optional(),
  photoPaths: z.array(z.string().min(1)).max(DDD_MAX_PHOTOS).optional(),
  photoDataUrls: z.array(z.string().min(32)).max(DDD_MAX_PHOTOS).optional(),
  markPassed: z.boolean().optional(),
});

function accessError(request: Request, error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "MODULE_OFF" || message === "NOT_FOUND") {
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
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

  const before = await loadDddVisitForAccess(access, id);
  if (!before) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  try {
    const updated = await updateDddVisit(access, id, parsed.data);
    const visit = toDddVisitDto(updated);
    if (parsed.data.markPassed) {
      await logAuditEvent(
        request,
        access,
        "ddd_passed",
        auditDddPassed({
          treatedOn: visit.treatedOn,
          description: visit.description,
          photoCount: visit.photos.length,
        }),
      );
    } else {
      await logAuditEvent(
        request,
        access,
        "ddd_updated",
        auditDddUpdated({
          treatedOn: visit.treatedOn,
          description: visit.description,
        }),
      );
    }
    return NextResponse.json({ visit });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json(
        { error: apiT(request, error.errorKey) },
        { status: 400 },
      );
    }
    const message = error instanceof Error ? error.message : "";
    if (
      message === "INVALID_DATE" ||
      message === "INVALID_PHOTOS" ||
      message === "MARK_INCOMPLETE" ||
      message === "ALREADY_PASSED"
    ) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    if (message === "NOT_FOUND") {
      return NextResponse.json(
        { error: apiT(request, "errors.entryNotFound") },
        { status: 404 },
      );
    }
    throw error;
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";

  let access;
  try {
    access = await requireDddAccess(storeId);
  } catch (error) {
    return accessError(request, error);
  }

  try {
    const removed = await removeDddVisit(access, id);
    await logAuditEvent(
      request,
      access,
      "ddd_removed",
      auditDddRemoved({
        treatedOn: removed.treatedOn,
        description: removed.description,
      }),
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "NOT_FOUND") {
      return NextResponse.json(
        { error: apiT(request, "errors.entryNotFound") },
        { status: 404 },
      );
    }
    throw error;
  }
}
