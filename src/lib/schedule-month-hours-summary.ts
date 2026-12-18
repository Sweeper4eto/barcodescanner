import {
  formatYmd,
  monthStartYmd,
  parseYmd,
  sumShiftMinutesInRange,
} from "@/lib/schedule";

export const TEAM_HOURS_HISTORY_MONTHS = 12;

export type ShiftHoursRow = {
  weekStart: string;
  dayIndex: number;
  startMin: number;
  endMin: number;
};

export type TeamHoursHistoryMonth = {
  /** YYYY-MM */
  month: string;
  hoursWorkedMin: number;
};

export type TeamUserHoursSummary = {
  /** Assigned shift minutes from the 1st of this month through yesterday. */
  hoursWorkedMin: number;
  /** Assigned shift minutes for the whole current calendar month. */
  hoursProjectedMin: number;
  /** Previous calendar months, newest first (worked = full month). */
  history: TeamHoursHistoryMonth[];
};

/** First day of the next month (exclusive end of `monthStart`). */
export function nextMonthStartYmd(monthStart: string): string {
  const d = parseYmd(monthStart);
  return formatYmd(new Date(d.getFullYear(), d.getMonth() + 1, 1));
}

/** YYYY-MM for a YYYY-MM-DD. */
export function yearMonthFromYmd(ymd: string): string {
  return ymd.slice(0, 7);
}

/**
 * Previous `count` calendar months before the month containing `todayYmd`,
 * newest first. Example: today 2026-12-18, count 2 → ["2026-11", "2026-10"].
 */
export function previousYearMonths(
  todayYmd: string,
  count: number = TEAM_HOURS_HISTORY_MONTHS,
): string[] {
  const out: string[] = [];
  const start = parseYmd(monthStartYmd(parseYmd(todayYmd)));
  for (let i = 1; i <= count; i += 1) {
    const d = new Date(start.getFullYear(), start.getMonth() - i, 1);
    out.push(yearMonthFromYmd(formatYmd(d)));
  }
  return out;
}

function monthStartFromYearMonth(yearMonth: string): string {
  return `${yearMonth}-01`;
}

/**
 * Worked (1st → yesterday), projected (full current month), and previous
 * months' worked hours from the same assigned-shift list.
 */
export function summarizeTeamUserHours(
  shifts: ShiftHoursRow[],
  todayYmd: string,
  historyMonths: number = TEAM_HOURS_HISTORY_MONTHS,
): TeamUserHoursSummary {
  const monthStart = monthStartYmd(parseYmd(todayYmd));
  const monthEndExclusive = nextMonthStartYmd(monthStart);
  const history: TeamHoursHistoryMonth[] = previousYearMonths(
    todayYmd,
    historyMonths,
  ).map((month) => {
    const from = monthStartFromYearMonth(month);
    const toExclusive = nextMonthStartYmd(from);
    return {
      month,
      hoursWorkedMin: sumShiftMinutesInRange(shifts, from, toExclusive),
    };
  });
  return {
    hoursWorkedMin: sumShiftMinutesInRange(shifts, monthStart, todayYmd),
    hoursProjectedMin: sumShiftMinutesInRange(
      shifts,
      monthStart,
      monthEndExclusive,
    ),
    history,
  };
}
