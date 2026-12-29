-- Journal day for incoming copies, including documents added without expiry items.
ALTER TABLE "IncomingDocument" ADD COLUMN "journalYmd" TEXT;
CREATE INDEX "IncomingDocument_storeId_journalYmd_idx" ON "IncomingDocument"("storeId", "journalYmd");
