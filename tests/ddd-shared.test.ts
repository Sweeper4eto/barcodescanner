import assert from "node:assert/strict";
import { test } from "node:test";
import {
  compareDddVisits,
  dddCanMarkPassed,
  dddDraftDirty,
  isDddDateAllowed,
  isValidDddYmd,
  normalizeDddPhotoPaths,
  sortDddVisits,
} from "../src/lib/ddd-shared";

test("DDD dates accept real calendar days inside the picker window", () => {
  assert.equal(isValidDddYmd("2026-12-30"), true);
  assert.equal(isValidDddYmd("2026-02-31"), false);
  assert.equal(isDddDateAllowed("2026-12-30"), true);
  assert.equal(isDddDateAllowed("not-a-date"), false);
});

test("mark as passed needs an upcoming visit, a date, and a protocol photo", () => {
  assert.equal(
    dddCanMarkPassed({
      status: "upcoming",
      treatedOn: "2026-12-30",
      photoCount: 1,
    }),
    true,
  );
  assert.equal(
    dddCanMarkPassed({
      status: "upcoming",
      treatedOn: "2026-12-30",
      photoCount: 0,
    }),
    false,
  );
  assert.equal(
    dddCanMarkPassed({
      status: "upcoming",
      treatedOn: "",
      photoCount: 1,
    }),
    false,
  );
  assert.equal(
    dddCanMarkPassed({
      status: "passed",
      treatedOn: "2026-12-30",
      photoCount: 2,
    }),
    false,
  );
});

test("list sort keeps upcoming and the latest passed visit on top", () => {
  const sorted = sortDddVisits([
    {
      id: "old",
      status: "passed" as const,
      treatedOn: "2026-01-10",
      createdAt: "2026-01-10T10:00:00.000Z",
      passedAt: "2026-01-10T12:00:00.000Z",
    },
    {
      id: "recent",
      status: "passed" as const,
      treatedOn: "2026-11-02",
      createdAt: "2026-11-02T10:00:00.000Z",
      passedAt: "2026-11-02T12:00:00.000Z",
    },
    {
      id: "next",
      status: "upcoming" as const,
      treatedOn: "2026-12-30",
      createdAt: "2026-12-20T10:00:00.000Z",
      passedAt: null,
    },
  ]);
  assert.deepEqual(
    sorted.map((row) => row.id),
    ["next", "recent", "old"],
  );
  assert.ok(
    compareDddVisits(sorted[1]!, sorted[2]!) < 0,
  );
});

test("protocol paths must be local uploads and stay unique", () => {
  assert.deepEqual(
    normalizeDddPhotoPaths(["/uploads/a.jpg", "/uploads/a.jpg", "/uploads/b.png"]),
    ["/uploads/a.jpg", "/uploads/b.png"],
  );
  assert.equal(normalizeDddPhotoPaths(["https://example.com/a.jpg"]), null);
});

test("draft dirty tracks date, description, and photos", () => {
  const original = {
    treatedOn: "",
    description: "",
    photoPaths: [] as string[],
  };
  assert.equal(dddDraftDirty(original, original), false);
  assert.equal(
    dddDraftDirty(original, { ...original, description: "Kitchen" }),
    true,
  );
});
