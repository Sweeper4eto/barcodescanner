-- Task type drives the icon: general, personal hygiene, store hygiene, training.
ALTER TABLE "ChecklistTask" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'general';
ALTER TABLE "ChecklistFavourite" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'general';
