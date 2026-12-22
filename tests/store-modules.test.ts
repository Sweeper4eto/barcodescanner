import test from "node:test";
import assert from "node:assert/strict";
import {
  areAllModuleStoresOn,
  isAccountStoreModuleOn,
  isScheduleVisibleOnHome,
  parseStoreModuleSettings,
} from "../src/lib/store-modules";

test("areAllModuleStoresOn is on only when every location is on", () => {
  const stores = [
    { checklists: true, temperature: true, analytics: true },
    { checklists: true, temperature: false, analytics: true },
  ];
  assert.equal(areAllModuleStoresOn(stores, "checklists"), true);
  assert.equal(areAllModuleStoresOn(stores, "temperature"), false);
  assert.equal(areAllModuleStoresOn([], "analytics"), false);
});

test("areAllModuleStoresOn turns back on when the last location is turned on", () => {
  const offOne = [
    { checklists: true, temperature: true, analytics: true },
    { checklists: false, temperature: true, analytics: true },
  ];
  assert.equal(areAllModuleStoresOn(offOne, "checklists"), false);
  const allOn = [
    { checklists: true, temperature: true, analytics: true },
    { checklists: true, temperature: true, analytics: true },
  ];
  assert.equal(areAllModuleStoresOn(allOn, "checklists"), true);
});

test("isAccountStoreModuleOn needs account master and location flag", () => {
  assert.equal(isAccountStoreModuleOn(true, true), true);
  assert.equal(isAccountStoreModuleOn(undefined, undefined), true);
  assert.equal(isAccountStoreModuleOn(true, false), false);
  assert.equal(isAccountStoreModuleOn(false, true), false);
});

test("parseStoreModuleSettings defaults and incoming always false", () => {
  const parsed = parseStoreModuleSettings({});
  assert.equal(parsed.scheduleAccess, "private");
  assert.equal(parsed.checklists, true);
  assert.equal(parsed.temperature, true);
  assert.equal(parsed.analytics, true);
  assert.equal(parsed.incoming, false);
});

test("parseStoreModuleSettings respects explicit flags", () => {
  const parsed = parseStoreModuleSettings({
    scheduleAccess: "public",
    moduleChecklists: false,
    moduleTemperature: false,
    moduleAnalytics: false,
  });
  assert.equal(parsed.scheduleAccess, "public");
  assert.equal(parsed.checklists, false);
  assert.equal(parsed.temperature, false);
  assert.equal(parsed.analytics, false);
});

test("parseStoreModuleSettings account master off hides every location", () => {
  const parsed = parseStoreModuleSettings({
    moduleChecklists: true,
    moduleTemperature: true,
    moduleAnalytics: true,
    accountChecklists: false,
    accountTemperature: false,
    accountAnalytics: false,
  });
  assert.equal(parsed.checklists, false);
  assert.equal(parsed.temperature, false);
  assert.equal(parsed.analytics, false);
});

test("isScheduleVisibleOnHome public vs private vs disabled", () => {
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "public",
      canManage: false,
    }),
    true,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "private",
      canManage: false,
    }),
    false,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "private",
      canManage: true,
    }),
    true,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "disabled",
      canManage: true,
    }),
    false,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: false,
      scheduleAccess: "public",
      canManage: true,
    }),
    false,
  );
});

test("isScheduleVisibleOnHome see-all shows private stores to staff", () => {
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "private",
      canManage: false,
      seeAllStores: true,
    }),
    true,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: true,
      scheduleAccess: "disabled",
      canManage: false,
      seeAllStores: true,
    }),
    true,
  );
  assert.equal(
    isScheduleVisibleOnHome({
      scheduleEnabled: false,
      scheduleAccess: "private",
      canManage: false,
      seeAllStores: true,
    }),
    false,
  );
});
