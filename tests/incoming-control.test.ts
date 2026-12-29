import assert from "node:assert/strict";
import { test } from "node:test";
import {
  incomingCalendarYmd,
  incomingDayBounds,
  incomingDocumentFormDirty,
  incomingDocumentFormFields,
  incomingDocumentMatchesQuery,
  incomingFilePreviewKind,
  incomingJournalYmd,
  incomingRemovedPurgeCutoff,
  isIncomingYmd,
  normalizeIncomingHeader,
} from "../src/lib/incoming-shared";

test("normalizeIncomingHeader keeps printed fields and maps document kind", () => {
  const header = normalizeIncomingHeader({
    supplierName: "  Dairy Ltd  ",
    supplierAddress: "Sofia",
    supplierTaxId: "BG123",
    documentKind: "Фактура",
    documentNumber: "INV-9",
    documentDate: "27.12.2026",
    recipient: "Shop 1",
  });
  assert.equal(header.supplierName, "Dairy Ltd");
  assert.equal(header.documentKind, "invoice");
  assert.equal(header.documentDate, "2026-12-27");
  assert.equal(header.recipient, "Shop 1");
});

test("normalizeIncomingHeader leaves missing fields empty", () => {
  const header = normalizeIncomingHeader({
    supplierName: "",
    documentKind: "unknown",
    documentDate: "not-a-date",
  });
  assert.equal(header.supplierName, null);
  assert.equal(header.documentKind, null);
  assert.equal(header.documentDate, null);
  assert.equal(header.supplierTaxId, null);
});

test("incomingCalendarYmd uses Europe/Sofia day, not UTC midnight", () => {
  assert.equal(
    incomingCalendarYmd(new Date("2026-12-26T22:30:00.000Z")),
    "2026-12-27",
  );
  assert.equal(
    incomingCalendarYmd(new Date("2026-12-27T10:00:00.000Z")),
    "2026-12-27",
  );
});

test("incomingDayBounds covers the Sofia day with a wide UTC window", () => {
  const { start, end } = incomingDayBounds("2026-12-27");
  assert.equal(start.toISOString(), "2026-12-26T00:00:00.000Z");
  assert.equal(end.toISOString(), "2026-12-29T00:00:00.000Z");
});

test("incomingJournalYmd prefers the stored day over upload time", () => {
  assert.equal(isIncomingYmd("2026-12-27"), true);
  assert.equal(isIncomingYmd("27.12.2026"), false);
  assert.equal(
    incomingJournalYmd({
      journalYmd: "2026-12-20",
      uploadedAt: new Date("2026-12-27T10:00:00.000Z"),
    }),
    "2026-12-20",
  );
  assert.equal(
    incomingJournalYmd({
      journalYmd: null,
      uploadedAt: new Date("2026-12-26T22:30:00.000Z"),
    }),
    "2026-12-27",
  );
});

test("incomingDocumentFormDirty is false until a field changes", () => {
  const doc = {
    comment: "Crate dented",
    supplierName: "Dairy",
    supplierAddress: null,
    supplierTaxId: null,
    documentKind: "goods_receipt",
    documentNumber: "SR-1",
    documentDate: "2026-12-27",
    recipient: "Shop",
  };
  const form = incomingDocumentFormFields(doc);
  assert.equal(incomingDocumentFormDirty(doc, form), false);
  assert.equal(
    incomingDocumentFormDirty(doc, { ...form, comment: "New note" }),
    true,
  );
});

test("incomingDocumentMatchesQuery finds supplier fields and linked products", () => {
  const doc = {
    supplierName: "Млечни продукти",
    documentNumber: "SR-22",
    entries: [
      {
        productName: "Kiselo mliako",
        barcode: "3800123456002",
        articul: "YOG-400",
        lot: "L-9",
      },
    ],
  };
  assert.equal(incomingDocumentMatchesQuery(doc, "млечни"), true);
  assert.equal(incomingDocumentMatchesQuery(doc, "yog-400"), true);
  assert.equal(incomingDocumentMatchesQuery(doc, "3800123456002"), true);
  assert.equal(incomingDocumentMatchesQuery(doc, "липсва"), false);
});

test("incomingFilePreviewKind opens photos, PDFs, text copies, and spreadsheets", () => {
  assert.equal(incomingFilePreviewKind("image/jpeg"), "image");
  assert.equal(incomingFilePreviewKind("application/pdf"), "pdf");
  assert.equal(incomingFilePreviewKind("text/csv", "/uploads/a.csv"), "text");
  assert.equal(incomingFilePreviewKind("text/plain", "/uploads/a.txt"), "text");
  assert.equal(
    incomingFilePreviewKind(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "/uploads/a.xlsx",
    ),
    "file",
  );
});

test("incomingRemovedPurgeCutoff is three calendar months back", () => {
  const cutoff = incomingRemovedPurgeCutoff(new Date("2026-12-29T12:00:00.000Z"));
  assert.equal(cutoff.toISOString().slice(0, 10), "2026-09-29");
});
