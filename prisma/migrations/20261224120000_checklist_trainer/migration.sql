-- Trainer name or company for training tasks and templates.
ALTER TABLE "ChecklistTask" ADD COLUMN "trainer" TEXT;
ALTER TABLE "ChecklistFavourite" ADD COLUMN "trainer" TEXT;
