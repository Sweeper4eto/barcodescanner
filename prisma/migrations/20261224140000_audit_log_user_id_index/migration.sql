-- Cascade audit search: resolve an account to user ids, then read only those rows.
CREATE INDEX IF NOT EXISTS "AuditLog_userId_idx" ON "AuditLog"("userId");
