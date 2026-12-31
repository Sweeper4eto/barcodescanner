import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  currentRegulatoryMonth,
  isRegulatoryEntryKind,
  isRegulatoryMonth,
  isRegulatoryYmd,
  shiftRegulatoryMonth,
  ymdInRegulatoryMonth,
} from "../src/lib/regulatory-shared";

describe("regulatory month helpers", () => {
  it("accepts YYYY-MM months only", () => {
    assert.equal(isRegulatoryMonth("2026-12"), true);
    assert.equal(isRegulatoryMonth("2026-13"), false);
    assert.equal(isRegulatoryMonth("2026-1"), false);
    assert.equal(isRegulatoryMonth("December"), false);
  });

  it("shifts months across year boundaries", () => {
    assert.equal(shiftRegulatoryMonth("2026-01", -1), "2025-12");
    assert.equal(shiftRegulatoryMonth("2026-12", 1), "2027-01");
  });

  it("matches calendar days to a month", () => {
    assert.equal(ymdInRegulatoryMonth("2026-12-31", "2026-12"), true);
    assert.equal(ymdInRegulatoryMonth("2026-11-30", "2026-12"), false);
  });

  it("formats the current Sofia month as YYYY-MM", () => {
    assert.match(currentRegulatoryMonth(new Date("2026-12-31T10:00:00Z")), /^\d{4}-\d{2}$/);
  });

  it("accepts inspector entry kinds and calendar days", () => {
    assert.equal(isRegulatoryEntryKind("temperature"), true);
    assert.equal(isRegulatoryEntryKind("writeOff"), true);
    assert.equal(isRegulatoryEntryKind("inventory"), false);
    assert.equal(isRegulatoryYmd("2026-12-31"), true);
    assert.equal(isRegulatoryYmd("2026-12"), false);
  });
});
