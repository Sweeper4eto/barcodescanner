-- Health book expiry reminder preferences for owners and store managers.
ALTER TABLE "User" ADD COLUMN "healthBookNotifyEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "healthBookNotifyDays" INTEGER NOT NULL DEFAULT 14;
ALTER TABLE "User" ADD COLUMN "healthBookNotifyTime" TEXT NOT NULL DEFAULT '09:00';
