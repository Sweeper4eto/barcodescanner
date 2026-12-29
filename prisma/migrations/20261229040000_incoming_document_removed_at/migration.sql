-- Soft-delete incoming copies so owners can restore them from the audit log.
ALTER TABLE "IncomingDocument" ADD COLUMN "removedAt" DATETIME;
CREATE INDEX "IncomingDocument_storeId_removedAt_idx" ON "IncomingDocument"("storeId", "removedAt");
