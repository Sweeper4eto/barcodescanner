import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeRowShiftWarningKeys,
  documentReviewCanBulkSetExpiry,
  draftHasMissingInfo,
  draftHasWarnings,
  draftItemValid,
  draftMatchesSearch,
  draftWarnings,
  flattenDocumentPageItems,
  setAllDocumentItemsExpiry,
  type DocumentDraftItem,
  type DocumentPageDraft,
} from "../src/lib/document-draft";

const base: DocumentDraftItem = {
  key: "1",
  name: "Milk",
  barcode: "",
  articul: "123",
  lot: "",
  expiryYmd: "2026-12-01",
  quantity: "2",
  productId: null,
  productImagePath: null,
  matchSource: null,
};

describe("document-draft", () => {
  it("detects missing name or expiry", () => {
    assert.equal(draftHasMissingInfo(base), false);
    assert.equal(draftHasMissingInfo({ ...base, name: "  " }), true);
    assert.equal(draftHasMissingInfo({ ...base, expiryYmd: "" }), true);
  });

  it("validates complete rows", () => {
    assert.equal(draftItemValid(base), true);
    assert.equal(draftItemValid({ ...base, quantity: "0" }), false);
  });

  it("does not warn about catalog match; still flags bad barcodes", () => {
    const unmatched = draftWarnings({
      ...base,
      barcode: "",
      productId: null,
    });
    assert.equal(unmatched.includes("noProductMatch" as never), false);
    assert.equal(draftHasWarnings({ ...base, productId: null }), false);

    const warnings = draftWarnings({
      ...base,
      barcode: "1234567890123",
      productId: null,
    });
    assert.ok(warnings.includes("invalidBarcode"));
    assert.equal(warnings.includes("noProductMatch" as never), false);
  });

  it("filters by search needle", () => {
    assert.equal(draftMatchesSearch(base, "milk"), true);
    assert.equal(draftMatchesSearch(base, "123"), true);
    assert.equal(draftMatchesSearch(base, "bread"), false);
  });

  it("flags a single-word fragment that shares its neighbor's qty and date", () => {
    const fragment: DocumentDraftItem = {
      ...base,
      key: "a",
      name: "Праскова",
      quantity: "5",
      expiryYmd: "2026-08-12",
    };
    const full: DocumentDraftItem = {
      ...base,
      key: "b",
      name: "Бъбъл чай SIMPATICO праскова 320мл",
      quantity: "5",
      expiryYmd: "2026-08-12",
    };
    const flagged = computeRowShiftWarningKeys([fragment, full]);
    assert.equal(flagged.has("a"), true);
    assert.equal(flagged.has("b"), false);
  });

  it("does not flag two unrelated multi-word rows that happen to share a date", () => {
    const first: DocumentDraftItem = {
      ...base,
      key: "a",
      name: "Хляб typ Добруджа",
      quantity: "5",
      expiryYmd: "2026-08-12",
    };
    const second: DocumentDraftItem = {
      ...base,
      key: "b",
      name: "Мляко UHT 1L",
      quantity: "5",
      expiryYmd: "2026-08-12",
    };
    const flagged = computeRowShiftWarningKeys([first, second]);
    assert.equal(flagged.size, 0);
  });

  it("does not flag rows with missing info or different qty/date", () => {
    const missing: DocumentDraftItem = {
      ...base,
      key: "a",
      name: "Fragment",
      expiryYmd: "",
    };
    const full: DocumentDraftItem = {
      ...base,
      key: "b",
      name: "Full Product Name",
    };
    assert.equal(computeRowShiftWarningKeys([missing, full]).size, 0);

    const differentQty: DocumentDraftItem = {
      ...base,
      key: "c",
      name: "Fragment",
      quantity: "1",
      expiryYmd: "2026-08-12",
    };
    const differentFull: DocumentDraftItem = {
      ...base,
      key: "d",
      name: "Full Product Name",
      quantity: "9",
      expiryYmd: "2026-08-12",
    };
    assert.equal(
      computeRowShiftWarningKeys([differentQty, differentFull]).size,
      0,
    );
  });

  it("flattenDocumentPageItems keeps page order", () => {
    const pages: DocumentPageDraft[] = [
      {
        id: "p1",
        label: "a.jpg",
        imageDataUrl: "data:image/jpeg;base64,AA",
        status: "ready",
        items: [{ ...base, key: "a1", name: "From page 1" }],
      },
      {
        id: "p2",
        label: "b.jpg",
        imageDataUrl: "data:image/jpeg;base64,BB",
        status: "ready",
        items: [
          { ...base, key: "b1", name: "From page 2a" },
          { ...base, key: "b2", name: "From page 2b" },
        ],
      },
    ];
    const flat = flattenDocumentPageItems(pages);
    assert.deepEqual(
      flat.map((item) => item.key),
      ["a1", "b1", "b2"],
    );
  });

  it("allows bulk expiry only when every recognized item has no date", () => {
    const undatedPages: DocumentPageDraft[] = [
      {
        id: "p1",
        label: "a.jpg",
        imageDataUrl: "data:image/jpeg;base64,AA",
        status: "ready",
        items: [
          { ...base, key: "a1", expiryYmd: "" },
          { ...base, key: "a2", expiryYmd: "" },
        ],
      },
    ];
    assert.equal(documentReviewCanBulkSetExpiry(undatedPages), true);
    assert.equal(
      documentReviewCanBulkSetExpiry([
        {
          ...undatedPages[0]!,
          items: [
            { ...base, key: "a1", expiryYmd: "" },
            { ...base, key: "a2", expiryYmd: "2026-12-01" },
          ],
        },
      ]),
      false,
    );
    assert.equal(documentReviewCanBulkSetExpiry([]), false);
    assert.equal(
      documentReviewCanBulkSetExpiry([
        { ...undatedPages[0]!, status: "processing" },
      ]),
      false,
    );
    assert.equal(
      documentReviewCanBulkSetExpiry([
        undatedPages[0]!,
        {
          id: "p2",
          label: "b.jpg",
          imageDataUrl: "data:image/jpeg;base64,BB",
          status: "ready",
          items: [{ ...base, key: "b1", expiryYmd: "2027-01-15" }],
        },
      ]),
      false,
    );
  });

  it("sets the same expiry on every recognized item", () => {
    const pages: DocumentPageDraft[] = [
      {
        id: "p1",
        label: "a.jpg",
        imageDataUrl: "data:image/jpeg;base64,AA",
        status: "ready",
        items: [
          { ...base, key: "a1", name: "Eggs", expiryYmd: "" },
          { ...base, key: "a2", name: "Milk", expiryYmd: "" },
        ],
      },
      {
        id: "p2",
        label: "b.jpg",
        imageDataUrl: "data:image/jpeg;base64,BB",
        status: "ready",
        items: [{ ...base, key: "b1", name: "Bread", expiryYmd: "" }],
      },
    ];
    const next = setAllDocumentItemsExpiry(pages, "2027-01-15");
    assert.deepEqual(
      flattenDocumentPageItems(next).map((item) => item.expiryYmd),
      ["2027-01-15", "2027-01-15", "2027-01-15"],
    );
    assert.equal(documentReviewCanBulkSetExpiry(next), false);
    assert.equal(setAllDocumentItemsExpiry(pages, "15.01.2027"), pages);
  });
});
