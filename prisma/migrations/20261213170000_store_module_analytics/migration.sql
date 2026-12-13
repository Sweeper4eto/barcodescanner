-- Per-location Statistics (analytics) module toggle.
ALTER TABLE "Store" ADD COLUMN "moduleAnalytics" BOOLEAN NOT NULL DEFAULT true;
