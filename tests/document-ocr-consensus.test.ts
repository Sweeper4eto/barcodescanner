import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DocumentOcrRow } from "../src/lib/document-ai";
import {
  documentOcrPassesAgree,
  resolveThirdPassConsensus,
} from "../src/lib/document-ocr-consensus";

function row(
  partial: Partial<DocumentOcrRow> & { name: string },
): DocumentOcrRow {
  return {
    barcode: null,
    articul: null,
    lot: null,
    expiryYmd: null,
    quantity: 1,
    ...partial,
  };
}

const laysOld = row({
  name: "Lays",
  articul: "900004222",
  quantity: 1,
  expiryYmd: "2026-10-16",
});
const laysLater = row({
  name: "Lays",
  articul: "900004222",
  quantity: 5,
  expiryYmd: "2027-03-08",
});

describe("document OCR full recheck consensus", () => {
  it("treats two passes as equal when every row value matches", () => {
    assert.equal(
      documentOcrPassesAgree([laysOld, laysLater], [laysOld, laysLater]),
      true,
    );
  });

  it("treats two passes as different when one expiry changes", () => {
    const secondLater = { ...laysLater, expiryYmd: "2029-11-27" };
    assert.equal(
      documentOcrPassesAgree([laysOld, laysLater], [laysOld, secondLater]),
      false,
    );
  });

  it("keeps two same-SKU lines apart by quantity", () => {
    const swapped = [laysLater, laysOld];
    assert.equal(documentOcrPassesAgree([laysOld, laysLater], swapped), true);
  });

  it("uses the third pass row when it matches the first pass", () => {
    const second = [
      { ...laysOld, expiryYmd: "2029-11-27" },
      laysLater,
    ];
    const third = [laysOld, laysLater];
    const rows = resolveThirdPassConsensus(
      [laysOld, laysLater],
      second,
      third,
    );
    assert.equal(rows[0]?.expiryYmd, "2026-10-16");
    assert.equal(rows[1]?.expiryYmd, "2027-03-08");
  });

  it("uses the third pass row when it matches the second pass", () => {
    const first = [
      { ...laysOld, expiryYmd: "2026-10-19" },
      laysLater,
    ];
    const second = [laysOld, laysLater];
    const third = [laysOld, laysLater];
    const rows = resolveThirdPassConsensus(first, second, third);
    assert.equal(rows[0]?.expiryYmd, "2026-10-16");
    assert.equal(rows[1]?.expiryYmd, "2027-03-08");
  });

  it("keeps the first pass row when the third pass matches neither earlier pass", () => {
    const second = [
      { ...laysOld, expiryYmd: "2029-11-27" },
      laysLater,
    ];
    const third = [
      { ...laysOld, expiryYmd: "2027-02-15" },
      laysLater,
    ];
    const rows = resolveThirdPassConsensus(
      [laysOld, laysLater],
      second,
      third,
    );
    assert.equal(rows[0]?.expiryYmd, "2026-10-16");
    assert.equal(rows[1]?.expiryYmd, "2027-03-08");
  });
});
