-- Account-wide: show every location’s schedule columns (view-only for staff).
ALTER TABLE "Client" ADD COLUMN "scheduleSeeAllStores" BOOLEAN NOT NULL DEFAULT false;
