import { db } from "@/lib/db";
import {
  addDaysYmd,
  formatYmd,
  monthStartYmd,
  sumShiftMinutesInRange,
} from "@/lib/schedule";
import {
  nextMonthStartYmd,
  previousYearMonths,
  summarizeTeamUserHours,
  TEAM_HOURS_HISTORY_MONTHS,
  type ShiftHoursRow,
  type TeamUserHoursSummary,
} from "@/lib/schedule-month-hours-summary";

export {
  nextMonthStartYmd,
  previousYearMonths,
  summarizeTeamUserHours,
  TEAM_HOURS_HISTORY_MONTHS,
} from "@/lib/schedule-month-hours-summary";
export type {
  ShiftHoursRow,
  TeamHoursHistoryMonth,
  TeamUserHoursSummary,
} from "@/lib/schedule-month-hours-summary";

function monthStartFromYearMonth(yearMonth: string): string {
  return `${yearMonth}-01`;
}

async function loadClientShiftsForUsers(
  clientId: string,
  userIds: string[],
  fromYmd: string,
  toYmdInclusive: string,
): Promise<Map<string, ShiftHoursRow[]>> {
  const byUser = new Map<string, ShiftHoursRow[]>();
  for (const id of userIds) byUser.set(id, []);
  if (userIds.length === 0) return byUser;

  const stores = await db.store.findMany({
    where: { clientId },
    select: { id: true },
  });
  if (stores.length === 0) return byUser;

  const shifts = await db.scheduleShift.findMany({
    where: {
      userId: { in: userIds },
      week: {
        storeId: { in: stores.map((s) => s.id) },
        weekStart: {
          gte: addDaysYmd(fromYmd, -6),
          lte: toYmdInclusive,
        },
      },
    },
    select: {
      userId: true,
      dayIndex: true,
      startMin: true,
      endMin: true,
      week: { select: { weekStart: true } },
    },
  });

  for (const shift of shifts) {
    const list = byUser.get(shift.userId) ?? [];
    list.push({
      weekStart: shift.week.weekStart,
      dayIndex: shift.dayIndex,
      startMin: shift.startMin,
      endMin: shift.endMin,
    });
    byUser.set(shift.userId, list);
  }
  return byUser;
}

/**
 * Minutes worked this month (1st → yesterday) across all stores on the client.
 * Lightweight: queries shifts directly instead of loading whole weeks.
 */
export async function hoursThisMonthByUserIds(
  clientId: string,
  userIds: string[],
  today: Date = new Date(),
): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const id of userIds) out[id] = 0;
  if (userIds.length === 0) return out;

  const todayYmd = formatYmd(today);
  const fromYmd = monthStartYmd(today);
  const byUser = await loadClientShiftsForUsers(
    clientId,
    userIds,
    fromYmd,
    todayYmd,
  );
  for (const [userId, userShifts] of byUser) {
    out[userId] = sumShiftMinutesInRange(userShifts, fromYmd, todayYmd);
  }
  return out;
}

/**
 * Worked + projected hours for the current month, plus previous-month history.
 */
export async function teamUserHoursSummary(
  clientId: string,
  userId: string,
  today: Date = new Date(),
): Promise<TeamUserHoursSummary> {
  const todayYmd = formatYmd(today);
  const monthStart = monthStartYmd(today);
  const months = previousYearMonths(todayYmd, TEAM_HOURS_HISTORY_MONTHS);
  const oldestMonth = months[months.length - 1];
  const fromYmd = oldestMonth
    ? monthStartFromYearMonth(oldestMonth)
    : monthStart;
  const toYmdInclusive = addDaysYmd(nextMonthStartYmd(monthStart), -1);

  const byUser = await loadClientShiftsForUsers(
    clientId,
    [userId],
    fromYmd,
    toYmdInclusive,
  );
  return summarizeTeamUserHours(byUser.get(userId) ?? [], todayYmd);
}
