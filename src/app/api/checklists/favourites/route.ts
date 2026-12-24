import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import {
  checklistsDisabledResponse,
  requireRetailOwner,
  resolveChecklistAssigneeUserId,
} from "@/lib/checklist-access";
import {
  CHECKLIST_KINDS,
  checklistCalendarYmd,
  normalizeChecklistFields,
  normalizeChecklistTrainer,
  parseChecklistKind,
  toChecklistFavouriteDto,
  toChecklistTaskDto,
} from "@/lib/checklist";
import { upsertChecklistTemplate } from "@/lib/checklist-template";
import { db } from "@/lib/db";
import { userCanAccessRetailStore } from "@/lib/store-access";
import { storeModuleDisabledResponse } from "@/lib/store-module-access";
import { apiT } from "@/i18n";

const createFavouriteSchema = z.object({
  storeId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  kind: z.enum(CHECKLIST_KINDS).optional(),
  trainer: z.string().trim().max(200).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
  recurrence: z.enum(["daily", "weekly", "monthly", "once", "anytime"]),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  weekday: z.number().int().min(0).max(6).optional().nullable(),
  monthDay: z.number().int().min(1).max(31).optional().nullable(),
});

const addFromFavouriteSchema = z.object({
  storeId: z.string().min(1),
  favouriteId: z.string().min(1),
  /** Null / "everyone" / omitted = shared. Else a store user id. */
  assigneeUserId: z.string().min(1).nullable().optional(),
});

/** Owner: save a template into the favourites catalog. */
export async function POST(request: Request) {
  const disabled = checklistsDisabledResponse(request);
  if (disabled) return disabled;

  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const owner = await requireRetailOwner(session.userId);
  if (!owner) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = createFavouriteSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await userCanAccessRetailStore(
    session.userId,
    parsed.data.storeId,
  );
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const moduleOff = await storeModuleDisabledResponse(
    request,
    parsed.data.storeId,
    "checklists",
  );
  if (moduleOff) return moduleOff;

  const fields = normalizeChecklistFields(parsed.data);
  if ("error" in fields) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const title = parsed.data.title.trim();
  const kind = parseChecklistKind(parsed.data.kind);
  const favourite = await upsertChecklistTemplate({
    storeId: parsed.data.storeId,
    title,
    kind,
    note: parsed.data.note?.trim() || null,
    trainer: normalizeChecklistTrainer(kind, parsed.data.trainer),
    recurrence: fields.recurrence,
    dueDate: fields.dueDate,
    weekday: fields.weekday,
    monthDay: fields.monthDay,
  });

  return NextResponse.json(
    { favourite: toChecklistFavouriteDto(favourite) },
    { status: 201 },
  );
}

/**
 * Owner: create a new working task from a saved template.
 * The same template can be reused, including for another assignee.
 */
export async function PUT(request: Request) {
  const disabled = checklistsDisabledResponse(request);
  if (disabled) return disabled;

  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const owner = await requireRetailOwner(session.userId);
  if (!owner) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = addFromFavouriteSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await userCanAccessRetailStore(
    session.userId,
    parsed.data.storeId,
  );
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const moduleOff = await storeModuleDisabledResponse(
    request,
    parsed.data.storeId,
    "checklists",
  );
  if (moduleOff) return moduleOff;

  const favourite = await db.checklistFavourite.findFirst({
    where: { id: parsed.data.favouriteId, storeId: parsed.data.storeId },
  });
  if (!favourite) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  const assigneeResolved = await resolveChecklistAssigneeUserId(
    parsed.data.storeId,
    parsed.data.assigneeUserId,
  );
  if (assigneeResolved && typeof assigneeResolved === "object") {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const row = await db.checklistTask.create({
    data: {
      storeId: favourite.storeId,
      title: favourite.title,
      kind: favourite.kind,
      note: favourite.note,
      trainer: favourite.trainer,
      recurrence: favourite.recurrence,
      dueDate: favourite.dueDate,
      weekday: favourite.weekday,
      monthDay: favourite.monthDay,
      assigneeUserId: assigneeResolved,
      createdByUserId: session.userId,
    },
    include: {
      assigneeUser: {
        select: { id: true, username: true, displayName: true },
      },
    },
  });

  const todayYmd = checklistCalendarYmd();
  return NextResponse.json(
    {
      task: toChecklistTaskDto({
        ...row,
        inFavourites: true,
        todayYmd,
        todayCompletion: null,
      }),
      created: true,
    },
    { status: 201 },
  );
}
