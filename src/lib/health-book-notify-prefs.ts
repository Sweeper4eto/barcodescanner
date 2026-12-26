import { z } from "zod";
import { daysUntilExpiry } from "@/lib/expiry";
import { parseYmdLocal } from "@/lib/expiry-date-input";
import {
  getLocalTimeParts,
  isInTierSendWindow,
  parseTimeToMinutes,
  snapTimeToStep,
} from "@/lib/expiry-notification-prefs";

export const HEALTH_BOOK_NOTIFY_KIND = "health-book-digest";
export const HEALTH_BOOK_NOTIFY_DAYS_DEFAULT = 14;

export type HealthBookNotifyPrefs = {
  enabled: boolean;
  days: number;
  time: string;
};

export type HealthBookNotifyUserRow = {
  healthBookNotifyEnabled: boolean;
  healthBookNotifyDays: number;
  healthBookNotifyTime: string;
};

const timePattern = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const healthBookNotifyPrefsSchema = z.object({
  healthBookEnabled: z.boolean(),
  healthBookDays: z.number().int().min(0).max(90),
  healthBookTime: z.string().regex(timePattern),
});

export const SYSTEM_DEFAULT_HEALTH_BOOK_NOTIFY: HealthBookNotifyPrefs = {
  enabled: true,
  days: HEALTH_BOOK_NOTIFY_DAYS_DEFAULT,
  time: "09:00",
};

export function healthBookNotifyPrefsFromUserRow(
  row: HealthBookNotifyUserRow,
): HealthBookNotifyPrefs {
  return {
    enabled: row.healthBookNotifyEnabled,
    days: row.healthBookNotifyDays,
    time: snapTimeToStep(row.healthBookNotifyTime),
  };
}

export function healthBookNotifyPrefsToUserData(prefs: HealthBookNotifyPrefs) {
  return {
    healthBookNotifyEnabled: prefs.enabled,
    healthBookNotifyDays: prefs.days,
    healthBookNotifyTime: snapTimeToStep(prefs.time),
  };
}

export function healthBookDaysUntilExpiry(
  expiresOn: string | null | undefined,
  now = new Date(),
): number | null {
  if (!expiresOn) return null;
  const date = parseYmdLocal(expiresOn);
  if (!date) return null;
  return daysUntilExpiry(date, now);
}

export function healthBookItemsForNotify<
  T extends { daysUntilExpiry: number },
>(items: T[], days: number): T[] {
  return items.filter((item) => item.daysUntilExpiry <= days);
}

function localDateKey(date: Date, timeZone: string): string {
  try {
    return date.toLocaleDateString("en-CA", { timeZone });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function localMinutesOf(date: Date, timeZone: string): number {
  const { hour, minute } = getLocalTimeParts(date, timeZone);
  return hour * 60 + minute;
}

export function shouldSendHealthBookNotifyNow(
  prefs: HealthBookNotifyPrefs & { timezone: string },
  lastSentAt: Date | null,
  now = new Date(),
): boolean {
  if (!prefs.enabled) return false;
  const windowPrefs = {
    time1: prefs.time,
    time2: prefs.time,
    timezone: prefs.timezone,
  };
  if (!isInTierSendWindow(now, windowPrefs, "early")) return false;

  const dueSlot = parseTimeToMinutes(prefs.time);
  if (!lastSentAt) return true;

  const today = localDateKey(now, prefs.timezone);
  const lastDay = localDateKey(lastSentAt, prefs.timezone);
  if (lastDay !== today) return true;

  return localMinutesOf(lastSentAt, prefs.timezone) < dueSlot;
}

export function alertsFullyOff(input: {
  earlyEnabled: boolean;
  urgentEnabled: boolean;
  healthBooksAvailable: boolean;
  healthBookEnabled: boolean;
}): boolean {
  if (input.earlyEnabled || input.urgentEnabled) return false;
  if (input.healthBooksAvailable && input.healthBookEnabled) return false;
  return true;
}

export function messageKeyForHealthBookNotifyError(
  error: z.ZodError,
):
  | "pushSettings.invalidHealthBookDays"
  | "pushSettings.invalidTime"
  | "pushSettings.invalidSettings" {
  for (const issue of error.issues) {
    const path = issue.path[0];
    if (path === "healthBookDays") return "pushSettings.invalidHealthBookDays";
    if (path === "healthBookTime") return "pushSettings.invalidTime";
  }
  return "pushSettings.invalidSettings";
}
