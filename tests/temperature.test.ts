import assert from "node:assert/strict";
import { test } from "node:test";
import {
  TEMPERATURE_POINT_KIND_IDS,
  TEMPERATURE_RETENTION_MONTHS,
  coerceTemperaturePointKind,
  formatTemperaturePointTitle,
  isTemperatureHubLocked,
  nextTemperaturePointIndex,
  normalizeReadingCelsius,
  normalizeTemperatureRange,
  parseTemperaturePointTitle,
  resolveTemperaturePointKind,
  CELSIUS_ABS_MAX,
  celsiusStepperBoundsForKind,
  stepCelsiusValue,
  temperaturePointKindDefaults,
  temperatureRangeStatus,
  temperatureRetentionCutoffYmd,
  toTemperaturePointDto,
} from "../src/lib/temperature";

test("temperature point kinds list cold types, then hot display, then other", () => {
  assert.deepEqual([...TEMPERATURE_POINT_KIND_IDS], [
    "chilled_display",
    "fridge",
    "freezer",
    "hot_display",
    "other",
  ]);
});

test("resolveTemperaturePointKind maps ids and legacy EN/BG labels", () => {
  assert.equal(resolveTemperaturePointKind("fridge"), "fridge");
  assert.equal(resolveTemperaturePointKind("fridge#3"), "fridge");
  assert.equal(
    resolveTemperaturePointKind("Refrigerated display"),
    "chilled_display",
  );
  assert.equal(
    resolveTemperaturePointKind("Хладилна витрина"),
    "chilled_display",
  );
  assert.equal(resolveTemperaturePointKind("Фризер"), "freezer");
  assert.equal(resolveTemperaturePointKind("Custom cold room"), null);
});

test("coerceTemperaturePointKind prefers kind column over title", () => {
  assert.equal(coerceTemperaturePointKind("freezer", "Dairy fridge"), "freezer");
  assert.equal(coerceTemperaturePointKind(null, "fridge#2"), "fridge");
  assert.equal(coerceTemperaturePointKind("nope", "Custom"), "fridge");
  assert.equal(
    coerceTemperaturePointKind("chilled_display", "Витрина месо"),
    "chilled_display",
  );
});

test("legacy temperature point titles number same kinds 1/2/3", () => {
  assert.deepEqual(parseTemperaturePointTitle("fridge"), {
    kind: "fridge",
    index: 1,
  });
  assert.deepEqual(parseTemperaturePointTitle("fridge#2"), {
    kind: "fridge",
    index: 2,
  });
  assert.equal(formatTemperaturePointTitle("freezer", 1), "freezer#1");
  assert.equal(
    nextTemperaturePointIndex(["fridge#1", "freezer#1", "fridge#2"], "fridge"),
    3,
  );
  assert.equal(nextTemperaturePointIndex(["fridge"], "fridge"), 2);
  assert.equal(nextTemperaturePointIndex([], "chilled_display"), 1);
});

test("temperature point kind defaults cover chilled, hot, frozen, and other", () => {
  assert.deepEqual(temperaturePointKindDefaults("fridge"), {
    minCelsius: 0,
    maxCelsius: 4,
  });
  assert.deepEqual(temperaturePointKindDefaults("chilled_display"), {
    minCelsius: 0,
    maxCelsius: 4,
  });
  assert.deepEqual(temperaturePointKindDefaults("hot_display"), {
    minCelsius: 60,
    maxCelsius: 75,
  });
  assert.deepEqual(temperaturePointKindDefaults("freezer"), {
    minCelsius: -25,
    maxCelsius: -18,
  });
  assert.deepEqual(temperaturePointKindDefaults("other"), {
    minCelsius: null,
    maxCelsius: null,
  });
});

test("resolveTemperaturePointKind maps hot display and other labels", () => {
  assert.equal(resolveTemperaturePointKind("hot_display"), "hot_display");
  assert.equal(resolveTemperaturePointKind("Топла витрина"), "hot_display");
  assert.equal(resolveTemperaturePointKind("other"), "other");
  assert.equal(resolveTemperaturePointKind("Друго"), "other");
});

test("stepCelsiusValue bumps by half degrees from empty or typed values", () => {
  assert.equal(stepCelsiusValue("", 1), "0.5");
  assert.equal(stepCelsiusValue("3", -1), "2.5");
  assert.equal(stepCelsiusValue("-18", -1), "-18.5");
  assert.equal(stepCelsiusValue("40", 1, 0.5, -40, 40), "40");
});

test("celsiusStepperBoundsForKind allows hot display readings above 40", () => {
  assert.deepEqual(celsiusStepperBoundsForKind("hot_display"), {
    min: 0,
    max: 120,
  });
  assert.deepEqual(celsiusStepperBoundsForKind("fridge"), {
    min: -40,
    max: 40,
  });
  assert.equal(
    stepCelsiusValue("74.5", 1, 0.5, 0, 120),
    "75",
  );
  assert.equal(
    stepCelsiusValue("120", 1, 0.5, 0, 120),
    "120",
  );
});

test("temperature hub stays open for managers; staff wait for points", () => {
  assert.equal(
    isTemperatureHubLocked({ canManage: true, hasPoints: false }),
    false,
  );
  assert.equal(
    isTemperatureHubLocked({ canManage: true, hasPoints: true }),
    false,
  );
  assert.equal(
    isTemperatureHubLocked({ canManage: false, hasPoints: false }),
    true,
  );
  assert.equal(
    isTemperatureHubLocked({ canManage: false, hasPoints: true }),
    false,
  );
});

test("temperature retention matches checklists at 12 months", () => {
  assert.equal(TEMPERATURE_RETENTION_MONTHS, 12);
  assert.equal(
    temperatureRetentionCutoffYmd(new Date("2026-11-08T12:00:00.000Z")),
    "2025-11-08",
  );
});

test("normalizeTemperatureRange accepts min/max and rejects inverted", () => {
  assert.deepEqual(normalizeTemperatureRange({ minCelsius: 2, maxCelsius: 8 }), {
    minCelsius: 2,
    maxCelsius: 8,
  });
  assert.deepEqual(normalizeTemperatureRange({ minCelsius: null, maxCelsius: null }), {
    minCelsius: null,
    maxCelsius: null,
  });
  assert.equal(
    normalizeTemperatureRange({ minCelsius: 8, maxCelsius: 2 }).error,
    "range",
  );
  assert.deepEqual(
    normalizeTemperatureRange({ minCelsius: 60, maxCelsius: 75 }),
    { minCelsius: 60, maxCelsius: 75 },
  );
  assert.deepEqual(
    normalizeTemperatureRange({ minCelsius: 100, maxCelsius: null }),
    { minCelsius: 100, maxCelsius: null },
  );
  assert.equal(
    normalizeTemperatureRange({
      minCelsius: CELSIUS_ABS_MAX + 1,
      maxCelsius: null,
    }).error,
    "range",
  );
});

test("normalizeReadingCelsius rounds to one decimal and rejects extremes", () => {
  assert.equal(normalizeReadingCelsius(3.44), 3.4);
  assert.equal(normalizeReadingCelsius(null), null);
  assert.equal(normalizeReadingCelsius(undefined), null);
  assert.equal(normalizeReadingCelsius(72.5), 72.5);
  assert.equal(normalizeReadingCelsius(999).error, "celsius");
});

test("temperatureRangeStatus flags high and low readings", () => {
  assert.equal(
    temperatureRangeStatus({
      completed: false,
      celsius: null,
      minCelsius: 2,
      maxCelsius: 8,
    }),
    "unchecked",
  );
  assert.equal(
    temperatureRangeStatus({
      completed: true,
      celsius: 3.4,
      minCelsius: 2,
      maxCelsius: 8,
    }),
    "ok",
  );
  assert.equal(
    temperatureRangeStatus({
      completed: true,
      celsius: 9.1,
      minCelsius: 2,
      maxCelsius: 8,
    }),
    "high",
  );
  assert.equal(
    temperatureRangeStatus({
      completed: true,
      celsius: 0.5,
      minCelsius: 2,
      maxCelsius: 8,
    }),
    "low",
  );
  assert.equal(
    temperatureRangeStatus({
      completed: true,
      celsius: null,
      minCelsius: 2,
      maxCelsius: 8,
    }),
    "ok",
  );
});

test("toTemperaturePointDto maps day reading onto completed fields", () => {
  const dto = toTemperaturePointDto({
    id: "p1",
    storeId: "s1",
    title: "Dairy fridge",
    kind: "fridge",
    note: "Door",
    minCelsius: 2,
    maxCelsius: 8,
    comment: null,
    commentImagePath: null,
    active: true,
    createdAt: new Date("2026-11-23T10:00:00.000Z"),
    updatedAt: new Date("2026-11-23T10:00:00.000Z"),
    dayReading: {
      celsius: 9.1,
      completedAt: new Date("2026-11-23T12:00:00.000Z"),
      completedByUser: {
        id: "u1",
        username: "ivan",
        displayName: "Ivan",
      },
    },
  });
  assert.equal(dto.completed, true);
  assert.equal(dto.celsius, 9.1);
  assert.equal(dto.rangeStatus, "high");
  assert.equal(dto.kind, "fridge");
  assert.equal(dto.title, "Dairy fridge");
  assert.equal(dto.completedBy?.username, "ivan");
  assert.deepEqual(dto.commentImagePaths, []);
});

test("toTemperaturePointDto parses multiple comment photos", () => {
  const dto = toTemperaturePointDto({
    id: "p2",
    storeId: "s1",
    title: "Back freezer",
    kind: "freezer",
    note: null,
    minCelsius: -25,
    maxCelsius: -18,
    comment: "ok",
    commentImagePath: JSON.stringify([
      "/uploads/one.jpg",
      "/uploads/two.jpg",
    ]),
    active: true,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    dayReading: null,
  });
  assert.equal(dto.kind, "freezer");
  assert.equal(dto.commentImagePath, "/uploads/one.jpg");
  assert.deepEqual(dto.commentImagePaths, [
    "/uploads/one.jpg",
    "/uploads/two.jpg",
  ]);
});

test("toTemperaturePointDto falls back kind from legacy title", () => {
  const dto = toTemperaturePointDto({
    id: "p3",
    storeId: "s1",
    title: "fridge#2",
    note: null,
    minCelsius: 0,
    maxCelsius: 4,
    comment: null,
    commentImagePath: null,
    active: true,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
    dayReading: null,
  });
  assert.equal(dto.kind, "fridge");
});
