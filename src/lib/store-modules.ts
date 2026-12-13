import {
  parseScheduleAccess,
  type ScheduleAccess,
} from "@/lib/schedule";

/** Incoming goods control is not built yet — always off. */
export const INCOMING_MODULE_AVAILABLE = false;

export type StoreModuleSettings = {
  scheduleEnabled?: boolean;
  scheduleAccess: ScheduleAccess;
  checklists: boolean;
  temperature: boolean;
  analytics: boolean;
  incoming: false;
};

export function parseStoreModuleSettings(input: {
  scheduleAccess?: string | null;
  moduleChecklists?: boolean | null;
  moduleTemperature?: boolean | null;
  moduleAnalytics?: boolean | null;
}): StoreModuleSettings {
  return {
    scheduleAccess: parseScheduleAccess(input.scheduleAccess),
    checklists: input.moduleChecklists !== false,
    temperature: input.moduleTemperature !== false,
    analytics: input.moduleAnalytics !== false,
    incoming: false,
  };
}

/** Home schedule tile: public for all; private only for owner/manager. */
export function isScheduleVisibleOnHome(input: {
  scheduleEnabled: boolean;
  scheduleAccess: ScheduleAccess;
  canManage: boolean;
}): boolean {
  if (!input.scheduleEnabled || input.scheduleAccess === "disabled") {
    return false;
  }
  if (input.scheduleAccess === "public") return true;
  return input.canManage;
}
