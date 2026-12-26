import { NextResponse } from "next/server";
import { z } from "zod";
import { apiT } from "@/i18n";
import { auditHealthBookCreated } from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  createHealthBookPerson,
  healthBookPersonNameFromRow,
  isHealthBookDateAllowed,
  listHealthBookCandidates,
  listHealthBookPeople,
  normalizeHealthBookName,
  normalizeHealthBookStoreIds,
  requireHealthBooksAccess,
  toHealthBookPersonDto,
} from "@/lib/health-books";

const createSchema = z.object({
  name: z.string().trim().max(160).optional(),
  expiresOn: z.string().trim().min(1),
  storeIds: z.array(z.string().min(1)).optional(),
  userId: z.string().trim().min(1).optional().nullable(),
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
  let access;
  try {
    access = await requireHealthBooksAccess();
  } catch (error) {
    return accessError(request, error);
  }

  const [people, candidates] = await Promise.all([
    listHealthBookPeople(access),
    listHealthBookCandidates(access),
  ]);
  return NextResponse.json({
    people,
    candidates,
    stores: access.enabledStores,
  });
}

export async function POST(request: Request) {
  let access;
  try {
    access = await requireHealthBooksAccess();
  } catch (error) {
    return accessError(request, error);
  }

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !isHealthBookDateAllowed(parsed.data.expiresOn)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const userId = parsed.data.userId?.trim() || null;
  const name = normalizeHealthBookName(parsed.data.name ?? "");
  if (!userId && !name) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }
  let storeIds = access.enabledStores.map((store) => store.id);
  if (!userId) {
    const normalized = normalizeHealthBookStoreIds(
      parsed.data.storeIds,
      storeIds,
    );
    if (!normalized || normalized.length === 0) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    storeIds = normalized;
  }

  try {
    const created = await createHealthBookPerson(access, {
      name: name || undefined,
      expiresOn: parsed.data.expiresOn.trim(),
      storeIds,
      userId,
    });
    const createdName = healthBookPersonNameFromRow(created);

    await logAuditEvent(
      request,
      access,
      "health_book_created",
      auditHealthBookCreated({
        name: createdName,
        expiresOn: created.expiresOn ?? parsed.data.expiresOn,
      }),
    );

    return NextResponse.json({
      person: toHealthBookPersonDto({
        id: created.id,
        firstName: created.firstName,
        lastName: created.lastName,
        expiresOn: created.expiresOn,
        userId: created.userId,
        storeIds: created.storeIds,
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "INVALID_USER" || message === "ALREADY_LISTED") {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    throw error;
  }
}
