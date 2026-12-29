import test from "node:test";
import assert from "node:assert/strict";
import {
  incomingDocumentDownloadName,
  incomingDownloadKind,
  uniqueIncomingDownloadNames,
  zipStore,
} from "../src/lib/incoming-document-download";

const photo = {
  id: "doc-1",
  filePath: "/uploads/abc.jpg",
  fileMime: "image/jpeg",
  fileLabel: "delivery.jpg",
  supplierName: "Demo Supplier",
  documentNumber: "INV-9",
  journalYmd: "2026-12-30",
};

test("incoming download is empty, one file, or a zip of several", () => {
  assert.equal(incomingDownloadKind(0), "empty");
  assert.equal(incomingDownloadKind(1), "file");
  assert.equal(incomingDownloadKind(3), "zip");
});

test("incoming download names prefer the file label, then supplier and number", () => {
  assert.equal(incomingDocumentDownloadName(photo), "delivery.jpg");
  assert.equal(
    incomingDocumentDownloadName({ ...photo, fileLabel: null }),
    "Demo Supplier INV-9.jpg",
  );
  assert.equal(
    incomingDocumentDownloadName({
      ...photo,
      fileLabel: null,
      supplierName: null,
      documentNumber: null,
    }),
    "incoming-2026-12-30.jpg",
  );
  assert.equal(
    incomingDocumentDownloadName({
      ...photo,
      fileLabel: "a/b?.pdf",
      fileMime: "application/pdf",
      filePath: "/uploads/copy.pdf",
    }),
    "a b.pdf",
  );
});

test("incoming download names stay unique when two files share a label", () => {
  assert.deepEqual(
    uniqueIncomingDownloadNames([photo, { ...photo, id: "doc-2" }]),
    ["delivery.jpg", "delivery-2.jpg"],
  );
});

test("zipStore writes a readable store archive of the selected photos", () => {
  const zip = zipStore([
    { name: "one.jpg", data: new Uint8Array([1, 2, 3]) },
    { name: "two.jpg", data: new Uint8Array([4, 5]) },
  ]);
  assert.equal(zip[0], 0x50);
  assert.equal(zip[1], 0x4b);
  const text = new TextDecoder().decode(zip);
  assert.match(text, /one\.jpg/);
  assert.match(text, /two\.jpg/);
  assert.equal(zip[zip.length - 22], 0x50);
  assert.equal(zip[zip.length - 21], 0x4b);
});
