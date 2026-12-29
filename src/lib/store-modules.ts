import {
  parseScheduleAccess,
  type ScheduleAccess,
} from "@/lib/schedule";

export type StoreModuleKey =
  | "checklists"
  | "temperature"
  | "analytics"
  | "healthBooks";

export type StoreModuleSettings = {
  scheduleEnabled?: boolean;
  scheduleAccess: ScheduleAccess;
  checklists: boolean;
  temperature: boolean;
  analytics: boolean;
  healthBooks: boolean;
  incoming: boolean;
};

export type ModuleStoreRow = {
  id: string;
  name: string;
  checklists: boolean;
  temperature: boolean;
  analytics: boolean;
  healthBooks: boolean;
};

/** True when every listed location has this module on. Empty list is off. */
export function areAllModuleStoresOn(
  stores: Array<Pick<ModuleStoreRow, StoreModuleKey>>,
  module: StoreModuleKey,
): boolean {
  return stores.length > 0 && stores.every((store) => store[module]);
}

/** Account master and location flag. Null/undefined counts as on. */
export function isAccountStoreModuleOn(
  accountOn: boolean | null | undefined,
  storeOn: boolean | null | undefined,
): boolean {
  return accountOn !== false && storeOn !== false;
}

/** Health books stay off until the account master is turned on. Location null counts as on. */
export function isHealthBooksModuleOn(
  accountOn: boolean | null | undefined,
  storeOn: boolean | null | undefined,
): boolean {
  return accountOn === true && storeOn !== false;
}

/** Incoming control stays off until the owner turns the account master on. */
export function isIncomingModuleOn(
  accountOn: boolean | null | undefined,
): boolean {
  return accountOn === true;
}

export function parseStoreModuleSettings(input: {
  scheduleAccess?: string | null;
  moduleChecklists?: boolean | null;
  moduleTemperature?: boolean | null;
  moduleAnalytics?: boolean | null;
  moduleHealthBooks?: boolean | null;
  accountChecklists?: boolean | null;
  accountTemperature?: boolean | null;
  accountAnalytics?: boolean | null;
  accountHealthBooks?: boolean | null;
  accountIncoming?: boolean | null;
}): StoreModuleSettings {
  return {
    scheduleAccess: parseScheduleAccess(input.scheduleAccess),
    checklists: isAccountStoreModuleOn(
      input.accountChecklists,
      input.moduleChecklists,
    ),
    temperature: isAccountStoreModuleOn(
      input.accountTemperature,
      input.moduleTemperature,
    ),
    analytics: isAccountStoreModuleOn(
      input.accountAnalytics,
      input.moduleAnalytics,
    ),
    healthBooks: isHealthBooksModuleOn(
      input.accountHealthBooks,
      input.moduleHealthBooks,
    ),
    incoming: isIncomingModuleOn(input.accountIncoming),
  };
}

/** Home schedule tile: public for all; private only for owner/manager.
 *  See-all opens the account board even when the selected store is private. */
export function isScheduleVisibleOnHome(input: {
  scheduleEnabled: boolean;
  scheduleAccess: ScheduleAccess;
  canManage: boolean;
  seeAllStores?: boolean;
}): boolean {
  if (!input.scheduleEnabled) return false;
  if (input.seeAllStores) return true;
  if (input.scheduleAccess === "disabled") return false;
  if (input.scheduleAccess === "public") return true;
  return input.canManage;
}
