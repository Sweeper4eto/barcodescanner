/** Monday-first month grid: null = leading blank, number = day of month. */
export function monthDayCells(
  year: number,
  monthIndex: number,
): Array<number | null> {
  const first = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const leading = (first.getDay() + 6) % 7;
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  return [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
}

export function shiftCalendarMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number,
): { year: number; monthIndex: number } {
  const date = new Date(year, monthIndex + deltaMonths, 1, 12, 0, 0, 0);
  return { year: date.getFullYear(), monthIndex: date.getMonth() };
}

export function ymdFromParts(
  year: number,
  monthIndex: number,
  day: number,
): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function parseYmdParts(
  ymd: string,
): { year: number; monthIndex: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return { year: y, monthIndex: m - 1, day: d };
}

/** Inclusive YYYY-MM-DD compare; missing bounds do not constrain. */
export function isYmdSelectable(
  ymd: string,
  minYmd?: string | null,
  maxYmd?: string | null,
): boolean {
  if (minYmd && ymd < minYmd) return false;
  if (maxYmd && ymd > maxYmd) return false;
  return true;
}
