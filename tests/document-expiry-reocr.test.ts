import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DocumentOcrRow } from "../src/lib/document-ai";
import {
  buildExpiryConfirmSystemPrompt,
  documentRowMatchKey,
  findExpiredDocumentRows,
  mergeExpiryConfirmRows,
  todayYmdSofia,
} from "../src/lib/document-expiry-reocr";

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

describe("document expiry re-OCR", () => {
  it("findExpiredDocumentRows keeps only Godnost before today Sofia", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    const expired = findExpiredDocumentRows(
      [
        row({ name: "Old", articul: "1", expiryYmd: "2026-06-06" }),
        row({ name: "Today", articul: "2", expiryYmd: "2026-12-16" }),
        row({ name: "Future", articul: "3", expiryYmd: "2027-06-06" }),
        row({ name: "No date", articul: "4", expiryYmd: null }),
      ],
      now,
    );
    assert.deepEqual(
      expired.map((item) => item.articul),
      ["1"],
    );
  });

  it("buildExpiryConfirmSystemPrompt lists suspects and forbids lot year mix", () => {
    const prompt = buildExpiryConfirmSystemPrompt(
      [
        row({
          name: "Роле Трапезица",
          articul: "900005602",
          expiryYmd: "2026-06-06",
          lot: "L0710264008",
        }),
      ],
      "2026-12-16",
    );
    assert.match(prompt, /900005602/);
    assert.match(prompt, /06\.06\.2026/);
    assert.match(prompt, /L0710264008/);
    assert.match(prompt, /qty=1/);
    assert.match(prompt, /Do NOT take 2026/);
    assert.match(prompt, /ONLY these products/i);
    assert.match(prompt, /same SKU/i);
  });

  it("mergeExpiryConfirmRows updates matching SKU expiry from second pass", () => {
    const base = [
      row({
        name: "Роле Трапезица",
        articul: "900005602",
        expiryYmd: "2026-06-06",
        lot: "L0710264008",
        quantity: 4,
      }),
      row({
        name: "Starbucks",
        articul: "900003987",
        expiryYmd: "2027-03-24",
        quantity: 10,
      }),
    ];
    const confirm = [
      row({
        name: "Роле Трапезица ХТСХ",
        articul: "900005602",
        expiryYmd: "2027-06-06",
        lot: "L0710264008",
      }),
    ];
    const { rows, updated } = mergeExpiryConfirmRows(base, confirm);
    assert.equal(updated, 1);
    assert.equal(rows[0]?.expiryYmd, "2027-06-06");
    assert.equal(rows[0]?.quantity, 4);
    assert.equal(rows[1]?.expiryYmd, "2027-03-24");
  });

  it("mergeExpiryConfirmRows does not copy one SKU date onto another line", () => {
    const expired = row({
      name: "Чипс печен къдрав сол Lays Oven Baked, 105г",
      articul: "900004222",
      expiryYmd: "2026-10-19",
      quantity: 1,
    });
    const later = row({
      name: "Чипс печен къдрав сол Lays Oven Baked, 105г",
      articul: "900004222",
      expiryYmd: "2027-03-08",
      quantity: 5,
    });
    const { rows, updated } = mergeExpiryConfirmRows(
      [expired, later],
      [
        row({
          name: "Чипс печен къдрав сол Lays Oven Baked, 105г",
          articul: "900004222",
          expiryYmd: "2026-10-16",
          quantity: 1,
        }),
      ],
      [expired],
    );
    assert.equal(updated, 1);
    assert.equal(rows[0]?.expiryYmd, "2026-10-16");
    assert.equal(rows[0]?.quantity, 1);
    assert.equal(rows[1]?.expiryYmd, "2027-03-08");
    assert.equal(rows[1]?.quantity, 5);
  });

  it("mergeExpiryConfirmRows keeps separate dates when the same SKU is expired twice", () => {
    const first = row({
      name: "Lays",
      articul: "900004222",
      expiryYmd: "2026-10-19",
      quantity: 1,
    });
    const second = row({
      name: "Lays",
      articul: "900004222",
      expiryYmd: "2026-10-01",
      quantity: 5,
    });
    const { rows, updated } = mergeExpiryConfirmRows(
      [first, second],
      [
        row({
          name: "Lays",
          articul: "900004222",
          expiryYmd: "2026-10-16",
          quantity: 1,
        }),
        row({
          name: "Lays",
          articul: "900004222",
          expiryYmd: "2026-09-08",
          quantity: 5,
        }),
      ],
      [first, second],
    );
    assert.equal(updated, 2);
    assert.equal(rows[0]?.expiryYmd, "2026-10-16");
    assert.equal(rows[1]?.expiryYmd, "2026-09-08");
  });

  it("mergeExpiryConfirmRows ignores confirm rows without a match key hit", () => {
    const base = [
      row({ name: "A", articul: "1", expiryYmd: "2026-01-01" }),
    ];
    const { rows, updated } = mergeExpiryConfirmRows(base, [
      row({ name: "Other", articul: "999", expiryYmd: "2027-01-01" }),
    ]);
    assert.equal(updated, 0);
    assert.equal(rows[0]?.expiryYmd, "2026-01-01");
  });

  it("documentRowMatchKey prefers articul then barcode then name", () => {
    assert.equal(
      documentRowMatchKey(
        row({ name: "X", articul: "9001", barcode: "123" }),
      ),
      "a:9001",
    );
    assert.equal(
      documentRowMatchKey(row({ name: "X", barcode: "123" })),
      "b:123",
    );
    assert.equal(documentRowMatchKey(row({ name: "  Foo  Bar " })), "n:foo bar");
  });

  it("todayYmdSofia returns calendar day in Sofia", () => {
    // 23:30 UTC on 15 Dec is already 16 Dec in Sofia.
    assert.equal(todayYmdSofia(new Date("2026-12-15T23:30:00Z")), "2026-12-16");
  });
});
