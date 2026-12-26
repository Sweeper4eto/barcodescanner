import assert from "node:assert/strict";
import { test } from "node:test";
import {
  alertsFullyOff,
  healthBookDaysUntilExpiry,
  healthBookItemsForNotify,
  healthBookNotifyPrefsFromUserRow,
  healthBookNotifyPrefsSchema,
  shouldSendHealthBookNotifyNow,
  SYSTEM_DEFAULT_HEALTH_BOOK_NOTIFY,
} from "../src/lib/health-book-notify-prefs";
import { buildHealthBookDigestPayload } from "../src/lib/health-book-notify";

test("health book notify prefs default to 14 days at 09:00", () => {
  const prefs = healthBookNotifyPrefsFromUserRow({
    healthBookNotifyEnabled: true,
    healthBookNotifyDays: 14,
    healthBookNotifyTime: "09:00",
  });
  assert.deepEqual(prefs, SYSTEM_DEFAULT_HEALTH_BOOK_NOTIFY);
});

test("health book days window includes expired books and skips later ones", () => {
  const due = healthBookItemsForNotify(
    [
      { name: "A", daysUntilExpiry: -2 },
      { name: "B", daysUntilExpiry: 14 },
      { name: "C", daysUntilExpiry: 15 },
    ],
    14,
  );
  assert.deepEqual(
    due.map((item) => item.name),
    ["A", "B"],
  );
});

test("healthBookDaysUntilExpiry skips missing dates", () => {
  assert.equal(healthBookDaysUntilExpiry(null), null);
  assert.equal(healthBookDaysUntilExpiry(""), null);
});

test("shouldSendHealthBookNotifyNow fires at the configured morning time", () => {
  const prefs = {
    ...SYSTEM_DEFAULT_HEALTH_BOOK_NOTIFY,
    timezone: "Europe/Sofia",
  };
  const atNine = new Date("2026-06-02T06:00:30Z");
  assert.equal(shouldSendHealthBookNotifyNow(prefs, null, atNine), true);
  const afternoon = new Date("2026-06-02T12:00:00Z");
  assert.equal(shouldSendHealthBookNotifyNow(prefs, null, afternoon), false);
});

test("shouldSendHealthBookNotifyNow stays off when the reminder is disabled", () => {
  const prefs = {
    ...SYSTEM_DEFAULT_HEALTH_BOOK_NOTIFY,
    enabled: false,
    timezone: "Europe/Sofia",
  };
  const atNine = new Date("2026-06-02T06:00:30Z");
  assert.equal(shouldSendHealthBookNotifyNow(prefs, null, atNine), false);
});

test("alerts stay on when expiry tiers are off but health books remain on", () => {
  assert.equal(
    alertsFullyOff({
      earlyEnabled: false,
      urgentEnabled: false,
      healthBooksAvailable: true,
      healthBookEnabled: true,
    }),
    false,
  );
  assert.equal(
    alertsFullyOff({
      earlyEnabled: false,
      urgentEnabled: false,
      healthBooksAvailable: true,
      healthBookEnabled: false,
    }),
    true,
  );
});

test("health book notify schema rejects days outside 0-90", () => {
  const parsed = healthBookNotifyPrefsSchema.safeParse({
    healthBookEnabled: true,
    healthBookDays: 91,
    healthBookTime: "09:00",
  });
  assert.equal(parsed.success, false);
});

test("buildHealthBookDigestPayload links to the health books list", () => {
  const payload = buildHealthBookDigestPayload(
    [{ name: "Lina", daysUntilExpiry: 6 }],
    "en",
    14,
  );
  assert.ok(payload);
  assert.match(payload.title, /Lina/);
  assert.equal(payload.url, "/app/health-books");
});
