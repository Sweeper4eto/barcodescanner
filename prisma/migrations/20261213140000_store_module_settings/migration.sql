-- Per-location module settings (schedule access + checklists/temperature toggles).
ALTER TABLE "Store" ADD COLUMN "scheduleAccess" TEXT NOT NULL DEFAULT 'private';
ALTER TABLE "Store" ADD COLUMN "moduleChecklists" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Store" ADD COLUMN "moduleTemperature" BOOLEAN NOT NULL DEFAULT true;

-- Backfill schedule access from the account-level Client setting.
UPDATE "Store"
SET "scheduleAccess" = COALESCE(
  (
    SELECT "scheduleAccess"
    FROM "Client"
    WHERE "Client"."id" = "Store"."clientId"
  ),
  'private'
);
