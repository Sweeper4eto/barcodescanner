import test from "node:test";
import assert from "node:assert/strict";
import {
  isScheduleVisibleOnHome,
  parseStoreModuleSettings,
} from "../src/lib/store-modules";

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
