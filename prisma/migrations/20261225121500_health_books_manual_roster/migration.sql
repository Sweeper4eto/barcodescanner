-- Team users stay off the health books list until someone adds them.
UPDATE "HealthBookPerson" SET "listed" = false WHERE "userId" IS NOT NULL;
