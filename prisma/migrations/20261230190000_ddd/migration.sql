-- DDD module: account master off by default; locations on so enabling
-- the master includes every location. Visits are per location.
ALTER TABLE "Client" ADD COLUMN "moduleDdd" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Store" ADD COLUMN "moduleDdd" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "DddVisit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storeId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'upcoming',
    "treatedOn" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "passedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DddVisit_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "DddVisitPhoto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitId" TEXT NOT NULL,
    "imagePath" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DddVisitPhoto_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "DddVisit" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "DddVisit_storeId_status_idx" ON "DddVisit"("storeId", "status");
CREATE INDEX "DddVisit_storeId_treatedOn_idx" ON "DddVisit"("storeId", "treatedOn");
CREATE INDEX "DddVisitPhoto_visitId_sortOrder_idx" ON "DddVisitPhoto"("visitId", "sortOrder");
