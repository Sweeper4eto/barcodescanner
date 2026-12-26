-- Health books module: account master off by default; locations on so enabling
-- the master includes every location. People roster is account-wide.
ALTER TABLE "Client" ADD COLUMN "moduleHealthBooks" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Store" ADD COLUMN "moduleHealthBooks" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "HealthBookPerson" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clientId" TEXT NOT NULL,
    "userId" TEXT,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL DEFAULT '',
    "expiresOn" TEXT,
    "listed" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "HealthBookPerson_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HealthBookPerson_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "HealthBookPersonStore" (
    "personId" TEXT NOT NULL,
    "storeId" TEXT NOT NULL,
    PRIMARY KEY ("personId", "storeId"),
    CONSTRAINT "HealthBookPersonStore_personId_fkey" FOREIGN KEY ("personId") REFERENCES "HealthBookPerson" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "HealthBookPersonStore_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "HealthBookPerson_userId_key" ON "HealthBookPerson"("userId");
CREATE INDEX "HealthBookPerson_clientId_listed_idx" ON "HealthBookPerson"("clientId", "listed");
CREATE INDEX "HealthBookPerson_expiresOn_idx" ON "HealthBookPerson"("expiresOn");
CREATE INDEX "HealthBookPersonStore_storeId_idx" ON "HealthBookPersonStore"("storeId");
