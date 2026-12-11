-- Faster admin/team audit filters by location (equality on storeId).
CREATE INDEX IF NOT EXISTS "AuditLog_storeId_idx" ON "AuditLog"("storeId");
