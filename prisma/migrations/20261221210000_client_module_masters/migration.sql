-- Account masters for Tasks, temperature logs, and Statistics.
-- Per-location Store flags stay in place and default to on.
ALTER TABLE "Client" ADD COLUMN "moduleChecklists" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Client" ADD COLUMN "moduleTemperature" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Client" ADD COLUMN "moduleAnalytics" BOOLEAN NOT NULL DEFAULT true;
