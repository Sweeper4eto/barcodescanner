-- Incoming control stays off until the owner agrees to store goods-receipt copies.
ALTER TABLE "Client" ADD COLUMN "moduleIncoming" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Client" ADD COLUMN "incomingConsentAt" DATETIME;
