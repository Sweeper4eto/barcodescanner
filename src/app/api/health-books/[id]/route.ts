import { NextResponse } from "next/server";
import { z } from "zod";
import { apiT } from "@/i18n";
import {
  auditFieldChange,
  auditHealthBookRemoved,
  auditHealthBookUpdated,
} from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  healthBookPersonNameFromRow,
  isHealthBookDateAllowed,
  loadHealthBookPersonForAccess,
  normalizeHealthBookName,
  normalizeHealthBookStoreIds,
  removeHealthBookPerson,
  requireHealthBooksAccess,
  toHealthBookPersonDto,
  updateHealthBookPerson,
} from "@/lib/health-books";

const patchSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  expiresOn: z.string().trim().nullable().optional(),
  storeIds: z.array(z.string().min(1)).optional(),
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let access;
  try {
    access = await requireHealthBooksAccess();
  } catch (error) {
    return accessError(request, error);
  }

  const { id } = await context.params;
  const loaded = await loadHealthBookPersonForAccess(access, id);
  if (!loaded) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const previousName = healthBookPersonNameFromRow(loaded.row);
  const name = normalizeHealthBookName(
    parsed.data.name ?? previousName,
  );
  if (!name) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  let expiresOn = loaded.row.expiresOn;
  if (parsed.data.expiresOn !== undefined) {
    if (parsed.data.expiresOn == null || parsed.data.expiresOn === "") {
      expiresOn = null;
    } else if (!isHealthBookDateAllowed(parsed.data.expiresOn)) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    } else {
      expiresOn = parsed.data.expiresOn.trim();
    }
  }

  let nextStoreIds = loaded.storeIds;
  if (!loaded.row.userId && parsed.data.storeIds) {
    const normalized = normalizeHealthBookStoreIds(
      parsed.data.storeIds,
      access.enabledStores.map((store) => store.id),
    );
    if (!normalized || normalized.length === 0) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    nextStoreIds = normalized;
  }

  await updateHealthBookPerson(id, {
    name,
    expiresOn,
    storeIds: loaded.row.userId ? undefined : nextStoreIds,
    userId: loaded.row.userId,
    previousStoreIds: loaded.storeIds,
    enabledStoreIds: access.enabledStores.map((store) => store.id),
  });

  await logAuditEvent(
    request,
    access,
    "health_book_updated",
    auditHealthBookUpdated({
      name,
      changes: [
        auditFieldChange("name", previousName, name),
        auditFieldChange("expires", loaded.row.expiresOn, expiresOn),
      ],
    }),
  );

  return NextResponse.json({
    person: toHealthBookPersonDto({
      id,
      firstName: name,
      lastName: "",
      expiresOn,
      userId: loaded.row.userId,
      storeIds: loaded.row.userId ? loaded.storeIds : nextStoreIds,
      displayName: loaded.row.user?.displayName,
      username: loaded.row.user?.username,
    }),
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let access;
  try {
    access = await requireHealthBooksAccess();
  } catch (error) {
    return accessError(request, error);
  }

  const { id } = await context.params;
  const loaded = await loadHealthBookPersonForAccess(access, id);
  if (!loaded) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  await removeHealthBookPerson({
    personId: id,
    userId: loaded.row.userId,
  });

  await logAuditEvent(
    request,
    access,
    "health_book_removed",
    auditHealthBookRemoved({
      name: healthBookPersonNameFromRow(loaded.row),
    }),
  );

  return NextResponse.json({ ok: true });
}
