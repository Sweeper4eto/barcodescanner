-- Incoming control keeps each scanned page and links it to expiry entries.
CREATE TABLE "IncomingDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storeId" TEXT NOT NULL,
    "addedByUserId" TEXT,
    "uploadedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "filePath" TEXT NOT NULL,
    "fileMime" TEXT NOT NULL,
    "fileLabel" TEXT,
    "supplierName" TEXT,
    "supplierAddress" TEXT,
    "supplierTaxId" TEXT,
    "documentKind" TEXT,
    "documentNumber" TEXT,
    "documentDate" TEXT,
    "recipient" TEXT,
    "comment" TEXT,
    "headerOcrStatus" TEXT NOT NULL DEFAULT 'pending',
    CONSTRAINT "IncomingDocument_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "IncomingDocument_addedByUserId_fkey" FOREIGN KEY ("addedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "IncomingDocumentPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "imagePath" TEXT NOT NULL,
    "addedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IncomingDocumentPhoto_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "IncomingDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "IncomingDocumentPhoto_addedByUserId_fkey" FOREIGN KEY ("addedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "IncomingDocumentEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "documentId" TEXT NOT NULL,
    "inventoryEntryId" TEXT,
    "productName" TEXT NOT NULL,
    "barcode" TEXT,
    "quantity" INTEGER NOT NULL,
    "expiryYmd" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IncomingDocumentEntry_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "IncomingDocument" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "IncomingDocumentEntry_inventoryEntryId_fkey" FOREIGN KEY ("inventoryEntryId") REFERENCES "InventoryEntry" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "IncomingDocument_storeId_uploadedAt_idx" ON "IncomingDocument"("storeId", "uploadedAt");
CREATE INDEX "IncomingDocument_addedByUserId_idx" ON "IncomingDocument"("addedByUserId");
CREATE INDEX "IncomingDocumentPhoto_documentId_createdAt_idx" ON "IncomingDocumentPhoto"("documentId", "createdAt");
CREATE UNIQUE INDEX "IncomingDocumentEntry_documentId_inventoryEntryId_key" ON "IncomingDocumentEntry"("documentId", "inventoryEntryId");
CREATE INDEX "IncomingDocumentEntry_inventoryEntryId_idx" ON "IncomingDocumentEntry"("inventoryEntryId");
