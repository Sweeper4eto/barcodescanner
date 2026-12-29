import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DocumentOcrRow } from "../src/lib/document-ai";
import { documentRowsFromOcrPayload } from "../src/lib/document-ai";
import {
  fillFirstDocumentRowExpiry,
  fillMissingDocumentExpiries,
  firstDocumentRowNeedsExpiryRecovery,
} from "../src/lib/document-expiry-recover";
import { recoverExpiryFromProductName } from "../src/lib/expiry-parse";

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

describe("recoverExpiryFromProductName", () => {
  it("reads the first-row wrap date glued to the batch", () => {
    assert.equal(
      recoverExpiryFromProductName(
        "КРЕНВИРШ ПИЛЕШКИ ПУШ. (газ.ср.) – 1кг БРАВО парт.№:261203/2027-02-11",
      ),
      "2027-02-11",
    );
  });

  it("ignores pack size when the name has no lot marker or ISO date", () => {
    assert.equal(
      recoverExpiryFromProductName("КРЕНВИРШ ПИЛЕШКИ ПУШ. 1кг БРАВО"),
      null,
    );
  });
});

describe("documentRowsFromOcrPayload", () => {
  it("fills a missing first-row expiry from the product name", () => {
    const rows = documentRowsFromOcrPayload({
      items: [
        {
          name: "КРЕНВИРШ ПИЛЕШКИ парт.№:261203/2027-02-11",
          articul: "010704",
          expiryPrinted: null,
          expiryDate: null,
          quantity: 8,
        },
        {
          name: "ШУНКА",
          articul: "010647",
          expiryPrinted: "2027-01-21",
          quantity: 1,
        },
      ],
    });
    assert.equal(rows[0]?.expiryYmd, "2027-02-11");
    assert.equal(rows[1]?.expiryYmd, "2027-01-21");
  });
});

describe("first-row expiry recovery", () => {
  it("asks for recovery only when the first row has no date", () => {
    assert.equal(
      firstDocumentRowNeedsExpiryRecovery([
        row({ name: "Кренвирш", articul: "010704", expiryYmd: null }),
        row({ name: "Шунка", articul: "010647", expiryYmd: "2027-01-21" }),
      ]),
      true,
    );
    assert.equal(
      firstDocumentRowNeedsExpiryRecovery([
        row({ name: "Кренвирш", expiryYmd: "2027-02-11" }),
        row({ name: "Шунка", expiryYmd: "2027-01-21" }),
      ]),
      false,
    );
  });

  it("fills only missing dates and does not overwrite a date already read", () => {
    const filled = fillMissingDocumentExpiries(
      [
        row({
          name: "КРЕНВИРШ ПИЛЕШКИ",
          articul: "804131104 010704",
          expiryYmd: null,
        }),
        row({
          name: "ШУНКА",
          articul: "010647",
          expiryYmd: "2027-01-21",
        }),
      ],
      [
        row({
          name: "КРЕНВИРШ ПИЛЕШКИ ПУШ",
          articul: "010704",
          lot: "261203",
          expiryYmd: "2027-02-11",
        }),
        row({
          name: "ШУНКА",
          articul: "010647",
          expiryYmd: "2027-03-01",
        }),
      ],
    );
    assert.equal(filled.filled, 1);
    assert.equal(filled.rows[0]?.expiryYmd, "2027-02-11");
    assert.equal(filled.rows[0]?.lot, "261203");
    assert.equal(filled.rows[1]?.expiryYmd, "2027-01-21");
  });

  it("does not copy a recovered date onto a different product", () => {
    const filled = fillMissingDocumentExpiries(
      [row({ name: "КРЕНВИРШ", articul: "010704", expiryYmd: null })],
      [row({ name: "ШУНКА", articul: "010647", expiryYmd: "2027-01-21" })],
    );
    assert.equal(filled.filled, 0);
    assert.equal(filled.rows[0]?.expiryYmd, null);
  });

  it("fills only the first row and leaves a blank band empty", () => {
    const filled = fillFirstDocumentRowExpiry(
      [
        row({ name: "КРЕНВИРШ", articul: "010704", expiryYmd: null }),
        row({ name: "ШУНКА", articul: "010647", expiryYmd: null }),
      ],
      [row({ name: "КРЕНВИРШ ПИЛЕШКИ", articul: "010704", expiryYmd: "2027-02-11" })],
    );
    assert.equal(filled.filled, 1);
    assert.equal(filled.rows[0]?.expiryYmd, "2027-02-11");
    assert.equal(filled.rows[1]?.expiryYmd, null);

    const blank = fillFirstDocumentRowExpiry(
      [row({ name: "КРЕНВИРШ", articul: "010704", expiryYmd: null })],
      [row({ name: "КРЕНВИРШ", articul: "010704", expiryYmd: null })],
    );
    assert.equal(blank.filled, 0);
    assert.equal(blank.rows[0]?.expiryYmd, null);
  });
});
