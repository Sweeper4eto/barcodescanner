-- Default working hours on the account; optional per-store overrides.
ALTER TABLE "Client" ADD COLUMN "scheduleOpenMin" INTEGER NOT NULL DEFAULT 420;
ALTER TABLE "Client" ADD COLUMN "scheduleCloseMin" INTEGER NOT NULL DEFAULT 1320;
ALTER TABLE "Store" ADD COLUMN "scheduleOpenMin" INTEGER;
ALTER TABLE "Store" ADD COLUMN "scheduleCloseMin" INTEGER;
