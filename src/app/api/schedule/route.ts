import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import { isAccountOwner, isStoreManagerLike } from "@/lib/client-roles";
import { db } from "@/lib/db";
import { apiT } from "@/i18n";
import { logAuditEvent } from "@/lib/audit-log";
import {
  auditScheduleDayStatus,
  auditScheduleParticipantUpdated,
  auditScheduleShiftsUpdated,
} from "@/lib/audit-details";
import {
  addDaysYmd,
  boundScheduleMinutes,
  findCrossStoreOverlap,
  formatMinutesAsClock,
  isValidWeekStart,
  mondayOfWeek,
  parseScheduleAccess,
  resolveScheduleHours,
  validateDayShifts,
  type ScheduleAccess,
  type ScheduleHoursWindow,
  type ScheduleMode,
  type ShiftDraft,
} from "@/lib/schedule";

const ownerBody = z.object({
  storeId: z.string().min(1),
  weekStart: z.string().min(1),
  dayIndex: z.number().int().min(0).max(6),
  action: z.enum([
    "setShifts",
    "setParticipant",
    "finalize",
    "reopen",
  ]),
  userId: z.string().min(1).optional(),
  scheduleParticipant: z.boolean().optional(),
  shifts: z
    .array(
      z.object({
        userId: z.string().min(1),
        dayIndex: z.number().int().min(0).max(6),
        startMin: z.number().int(),
        endMin: z.number().int(),
      }),
    )
    .optional(),
});

type DayRow = {
  dayIndex: number;
  mode: string;
  status: string;
  finalizedAt: Date | null;
};

async function ensureWeek(storeId: string, weekStart: string) {
  const week = await db.storeScheduleWeek.upsert({
    where: { storeId_weekStart: { storeId, weekStart } },
    create: { storeId, weekStart, mode: "manual", status: "DRAFT" },
    update: {},
  });
  await ensureDays(week.id);
  return week;
}

async function ensureDays(weekId: string) {
  const existing = await db.storeScheduleDay.findMany({
    where: { weekId },
    select: { dayIndex: true },
  });
  const have = new Set(existing.map((d) => d.dayIndex));
  const missing = [0, 1, 2, 3, 4, 5, 6].filter((i) => !have.has(i));
  if (missing.length === 0) return;
  await db.storeScheduleDay.createMany({
    data: missing.map((dayIndex) => ({
      weekId,
      dayIndex,
      mode: "manual",
      status: "DRAFT",
    })),
  });
}

async function getDay(weekId: string, dayIndex: number) {
  await ensureDays(weekId);
  return db.storeScheduleDay.upsert({
    where: { weekId_dayIndex: { weekId, dayIndex } },
    create: { weekId, dayIndex, mode: "manual", status: "DRAFT" },
    update: {},
  });
}

/** Account owners may schedule any teammate; managers only store-linked people. */
function staffScopeForRole(role: string | null | undefined): "store" | "client" {
  return isAccountOwner(role) ? "client" : "store";
}

/** Store-linked staff, or every active team user on the account (owners). */
async function loadStaff(
  storeId: string,
  scope: "store" | "client" = "store",
) {
  if (scope === "client") {
    const store = await db.store.findUnique({
      where: { id: storeId },
      select: { clientId: true },
    });
    if (!store) return [];
    return db.user.findMany({
      where: {
        clientId: store.clientId,
        active: true,
        role: "USER",
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        clientRole: true,
      },
      orderBy: { username: "asc" },
    });
  }

  const links = await db.userStore.findMany({
    where: {
      storeId,
      user: { active: true, role: "USER" },
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          displayName: true,
          clientRole: true,
        },
      },
    },
    orderBy: { user: { username: "asc" } },
  });
  return links.map((link) => link.user);
}

async function resolveScheduleGate(storeId: string): Promise<{
  enabled: boolean;
  access: ScheduleAccess;
  seeAllStores: boolean;
  clientId: string | null;
}> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: {
      clientId: true,
      scheduleAccess: true,
      client: {
        select: {
          scheduleEnabled: true,
          scheduleAccess: true,
          scheduleSeeAllStores: true,
        },
      },
    },
  });
  return {
    enabled: store?.client?.scheduleEnabled ?? true,
    // Prefer per-location setting; fall back to account field for older rows.
    access: parseScheduleAccess(
      store?.scheduleAccess ?? store?.client?.scheduleAccess,
    ),
    seeAllStores: Boolean(store?.client?.scheduleSeeAllStores),
    clientId: store?.clientId ?? null,
  };
}

async function loadActiveClientStore(storeId: string, clientId: string) {
  return db.store.findFirst({
    where: { id: storeId, clientId, active: true },
    select: {
      id: true,
      clientId: true,
      name: true,
      scheduleOpenMin: true,
      scheduleCloseMin: true,
      client: {
        select: {
          scheduleOpenMin: true,
          scheduleCloseMin: true,
        },
      },
    },
  });
}

function hoursForStore(
  store: NonNullable<Awaited<ReturnType<typeof loadActiveClientStore>>>,
): ScheduleHoursWindow {
  return resolveScheduleHours({
    clientOpenMin: store.client.scheduleOpenMin,
    clientCloseMin: store.client.scheduleCloseMin,
    storeOpenMin: store.scheduleOpenMin,
    storeCloseMin: store.scheduleCloseMin,
  });
}

/** Returns an error response when the account schedule mode blocks this user. */
function scheduleAccessDenied(
  request: Request,
  gate: { enabled: boolean; access: ScheduleAccess; seeAllStores?: boolean },
  canEdit: boolean,
): NextResponse | null {
  if (!gate.enabled || gate.access === "disabled") {
    return NextResponse.json(
      { error: apiT(request, "schedule.featureDisabled") },
      { status: 403 },
    );
  }
  if (gate.access === "private" && !canEdit && !gate.seeAllStores) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }
  return null;
}

function serializeWeek(
  week: {
    id: string;
    storeId: string;
    weekStart: string;
    shifts: {
      id: string;
      userId: string;
      dayIndex: number;
      startMin: number;
      endMin: number;
    }[];
    days: DayRow[];
    dayExclusions: { userId: string; dayIndex: number }[];
  },
  staff: {
    id: string;
    username: string;
    displayName: string | null;
    clientRole: string | null;
  }[],
  isOwner: boolean,
  meId: string,
  hours: ScheduleHoursWindow,
) {
  const byIndex = new Map(week.days.map((d) => [d.dayIndex, d]));
  const excludedByDay = new Map<number, string[]>();
  for (const row of week.dayExclusions) {
    const list = excludedByDay.get(row.dayIndex) ?? [];
    list.push(row.userId);
    excludedByDay.set(row.dayIndex, list);
  }
  const days = [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => {
    const row = byIndex.get(dayIndex);
    return {
      dayIndex,
      mode: (row?.mode ?? "auto") as ScheduleMode,
      status: (row?.status ?? "DRAFT") as "DRAFT" | "FINALIZED",
      finalizedAt: row?.finalizedAt?.toISOString() ?? null,
      excludedUserIds: excludedByDay.get(dayIndex) ?? [],
    };
  });

  return {
    week: {
      id: week.id,
      storeId: week.storeId,
      weekStart: week.weekStart,
    },
    days,
    staff,
    shifts: week.shifts,
    hours,
    me: { userId: meId, isOwner },
  };
}

async function loadFullWeek(weekId: string) {
  return db.storeScheduleWeek.findUniqueOrThrow({
    where: { id: weekId },
    include: {
      shifts: true,
      days: true,
      dayExclusions: { select: { userId: true, dayIndex: true } },
    },
  });
}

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

  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const weekStartRaw = url.searchParams.get("weekStart")?.trim() ?? "";
  const weekStart = weekStartRaw || mondayOfWeek();

  if (!storeId || !isValidWeekStart(weekStart)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  if (session.role !== "USER" || !session.clientId) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const store = await loadActiveClientStore(storeId, session.clientId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const me = await db.user.findUnique({
    where: { id: session.userId },
    select: { clientRole: true },
  });
  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    me?.clientRole,
  );
  const canEdit =
    isAccountOwner(me?.clientRole) ||
    (isStoreManagerLike(me?.clientRole) && managedIds.includes(storeId));
  const linked = await db.userStore.findUnique({
    where: {
      userId_storeId: { userId: session.userId, storeId },
    },
    select: { storeId: true },
  });
  const gate = await resolveScheduleGate(storeId);
  const accessDenied = scheduleAccessDenied(request, gate, canEdit);
  if (accessDenied) return accessDenied;

  const mayView = canEdit || Boolean(linked) || gate.seeAllStores;
  if (!mayView) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const week = await ensureWeek(storeId, weekStart);
  const full = await loadFullWeek(week.id);
  const staff = await loadStaff(
    storeId,
    canEdit ? staffScopeForRole(me?.clientRole) : "store",
  );
  const hours = hoursForStore(store);

  return NextResponse.json(
    serializeWeek(full, staff, canEdit, session.userId, hours),
  );
}

/** Owner / store manager: manual shifts, finalize / reopen. */
export async function PATCH(request: Request) {
  let session;
  try {
    session = await requireStoreManagerOrOwner();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const parsed = ownerBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const { storeId, weekStart, dayIndex, action } = parsed.data;
  if (!isValidWeekStart(weekStart)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await loadActiveClientStore(storeId, session.clientId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  const canEdit =
    isAccountOwner(session.clientRole) || managedIds.includes(storeId);
  if (!canEdit) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const accessDenied = scheduleAccessDenied(
    request,
    await resolveScheduleGate(storeId),
    true,
  );
  if (accessDenied) return accessDenied;

  const week = await ensureWeek(storeId, weekStart);
  const day = await getDay(week.id, dayIndex);

  // Shifts are live as soon as saved (auto-finalized). Owners may keep
  // editing without a separate reopen step.
  if (
    day.status === "FINALIZED" &&
    action !== "reopen" &&
    action !== "finalize" &&
    action !== "setShifts" &&
    action !== "setParticipant"
  ) {
    return NextResponse.json(
      { error: apiT(request, "schedule.locked") },
      { status: 409 },
    );
  }

  const dayYmd = addDaysYmd(weekStart, dayIndex);
  const storeRef = { storeId };

  if (action === "reopen") {
    await db.storeScheduleDay.update({
      where: { id: day.id },
      data: { status: "DRAFT", finalizedAt: null, mode: "manual" },
    });
    await logAuditEvent(
      request,
      session,
      "schedule_day_reopened",
      auditScheduleDayStatus({
        storeName: store.name,
        dayYmd,
        finalized: false,
      }),
      storeRef,
    );
  } else if (action === "setParticipant") {
    const targetUserId = parsed.data.userId;
    const included = parsed.data.scheduleParticipant;
    if (!targetUserId || included === undefined) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
    const target = await db.user.findFirst({
      where: {
        id: targetUserId,
        clientId: store.clientId,
        role: "USER",
        active: true,
      },
      select: { id: true, username: true },
    });
    if (!target) {
      return NextResponse.json(
        { error: apiT(request, "errors.forbidden") },
        { status: 403 },
      );
    }
    if (!isAccountOwner(session.clientRole)) {
      const storeLink = await db.userStore.findUnique({
        where: {
          userId_storeId: { userId: target.id, storeId },
        },
        select: { storeId: true },
      });
      if (!storeLink) {
        return NextResponse.json(
          { error: apiT(request, "errors.forbidden") },
          { status: 403 },
        );
      }
    }
    if (included) {
      await db.scheduleDayExclusion.deleteMany({
        where: {
          weekId: week.id,
          userId: target.id,
          dayIndex,
        },
      });
    } else {
      await db.scheduleDayExclusion.upsert({
        where: {
          weekId_userId_dayIndex: {
            weekId: week.id,
            userId: target.id,
            dayIndex,
          },
        },
        create: {
          weekId: week.id,
          userId: target.id,
          dayIndex,
        },
        update: {},
      });
      await db.scheduleShift.deleteMany({
        where: { weekId: week.id, userId: target.id, dayIndex },
      });
    }
    await logAuditEvent(
      request,
      session,
      "schedule_participant_updated",
      auditScheduleParticipantUpdated({
        storeName: store.name,
        dayYmd,
        username: target.username,
        included,
      }),
      storeRef,
    );
  } else if (action === "setShifts") {
    const hours = hoursForStore(store);
    const shifts = (parsed.data.shifts ?? [])
      .filter((s) => s.dayIndex === dayIndex)
      .map((s) => ({
        ...s,
        dayIndex,
        startMin: boundScheduleMinutes(s.startMin, hours),
        endMin: boundScheduleMinutes(s.endMin, hours),
      }));
    // Same-store: people may overlap; one person may not have two rows.
    const check = validateDayShifts(shifts, {
      allowOverlap: true,
      window: hours,
    });
    if (!check.ok) {
      const key =
        check.reason === "duplicateUser"
          ? "schedule.duplicateUserDay"
          : "schedule.invalidBounds";
      return NextResponse.json(
        { error: apiT(request, key) },
        { status: 400 },
      );
    }
    const shiftUserIds = [...new Set(shifts.map((s) => s.userId))];
    if (shiftUserIds.length > 0) {
      const allowed = isAccountOwner(session.clientRole)
        ? await db.user.findMany({
            where: {
              id: { in: shiftUserIds },
              clientId: store.clientId,
              role: "USER",
              active: true,
            },
            select: { id: true },
          })
        : await db.userStore.findMany({
            where: {
              storeId,
              userId: { in: shiftUserIds },
              user: {
                clientId: store.clientId,
                role: "USER",
                active: true,
              },
            },
            select: { userId: true },
          }).then((rows) => rows.map((row) => ({ id: row.userId })));
      if (allowed.length !== shiftUserIds.length) {
        return NextResponse.json(
          { error: apiT(request, "errors.forbidden") },
          { status: 403 },
        );
      }
      const otherShifts = await db.scheduleShift.findMany({
        where: {
          dayIndex,
          userId: { in: shiftUserIds },
          week: {
            weekStart,
            storeId: { not: storeId },
            store: { clientId: store.clientId },
          },
        },
        select: {
          userId: true,
          dayIndex: true,
          startMin: true,
          endMin: true,
          week: {
            select: {
              storeId: true,
              store: { select: { name: true } },
            },
          },
        },
      });
      const mapped = otherShifts.map((row) => ({
        userId: row.userId,
        dayIndex: row.dayIndex,
        startMin: row.startMin,
        endMin: row.endMin,
        storeId: row.week.storeId,
        storeName: row.week.store.name,
      }));
      for (const shift of shifts) {
        const hit = findCrossStoreOverlap({
          userId: shift.userId,
          dayIndex: shift.dayIndex,
          startMin: shift.startMin,
          endMin: shift.endMin,
          otherShifts: mapped,
        });
        if (hit) {
          return NextResponse.json(
            {
              error: apiT(request, "schedule.crossStoreConflict", {
                store: hit.storeName?.trim() || "-",
              }),
            },
            { status: 409 },
          );
        }
      }
    }
    await replaceDayShifts(week.id, dayIndex, shifts);
    // Entered shifts count immediately as the live schedule for the day.
    await db.storeScheduleDay.update({
      where: { id: day.id },
      data:
        shifts.length > 0
          ? {
              mode: "manual",
              status: "FINALIZED",
              finalizedAt: new Date(),
            }
          : {
              mode: "manual",
              status: "DRAFT",
              finalizedAt: null,
            },
    });
    const namedUsers =
      shiftUserIds.length === 0
        ? []
        : await db.user.findMany({
            where: { id: { in: shiftUserIds } },
            select: { id: true, username: true, displayName: true },
          });
    const nameById = new Map(
      namedUsers.map((user) => [
        user.id,
        user.displayName?.trim() || user.username,
      ]),
    );
    await logAuditEvent(
      request,
      session,
      "schedule_shifts_updated",
      auditScheduleShiftsUpdated({
        storeName: store.name,
        dayYmd,
        shifts: shifts.map((shift) => ({
          label: nameById.get(shift.userId) ?? shift.userId,
          start: formatMinutesAsClock(shift.startMin),
          end: formatMinutesAsClock(shift.endMin),
        })),
      }),
      storeRef,
    );
  } else if (action === "finalize") {
    await db.storeScheduleDay.update({
      where: { id: day.id },
      data: {
        status: "FINALIZED",
        finalizedAt: new Date(),
      },
    });
    await logAuditEvent(
      request,
      session,
      "schedule_day_finalized",
      auditScheduleDayStatus({
        storeName: store.name,
        dayYmd,
        finalized: true,
      }),
      storeRef,
    );
  }

  const full = await loadFullWeek(week.id);
  const staff = await loadStaff(
    storeId,
    staffScopeForRole(session.clientRole),
  );

  return NextResponse.json(
    serializeWeek(full, staff, true, session.userId, hoursForStore(store)),
  );
}

async function replaceDayShifts(
  weekId: string,
  dayIndex: number,
  drafts: ShiftDraft[],
) {
  await db.$transaction(async (tx) => {
    await tx.scheduleShift.deleteMany({ where: { weekId, dayIndex } });
    if (drafts.length === 0) return;
    await tx.scheduleShift.createMany({
      data: drafts.map((d) => ({
        weekId,
        userId: d.userId,
        dayIndex,
        startMin: d.startMin,
        endMin: d.endMin,
      })),
    });
  });
}
