-- Equipment kind drives icon + default range; title is the display name.
ALTER TABLE "TemperaturePoint" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'fridge';

UPDATE "TemperaturePoint"
SET "kind" = 'freezer'
WHERE "title" = 'freezer'
   OR "title" LIKE 'freezer#%'
   OR lower("title") = 'freezer'
   OR "title" = 'Фризер'
   OR "title" LIKE 'Freezer %'
   OR "title" LIKE 'Фризер %';

UPDATE "TemperaturePoint"
SET "kind" = 'chilled_display'
WHERE "title" = 'chilled_display'
   OR "title" LIKE 'chilled_display#%'
   OR "title" = 'Refrigerated display'
   OR "title" = 'Хладилна витрина'
   OR "title" LIKE 'Refrigerated display %'
   OR "title" LIKE 'Хладилна витрина %';

UPDATE "TemperaturePoint"
SET "kind" = 'fridge'
WHERE "title" = 'fridge'
   OR "title" LIKE 'fridge#%'
   OR lower("title") = 'fridge'
   OR "title" = 'Хладилник'
   OR "title" LIKE 'Fridge %'
   OR "title" LIKE 'Хладилник %';

-- Turn encoded titles (fridge#2) into readable names kept language-neutral.
UPDATE "TemperaturePoint"
SET "title" = 'Fridge ' || substr("title", 8)
WHERE "title" LIKE 'fridge#%' AND length("title") > 7;

UPDATE "TemperaturePoint"
SET "title" = 'Fridge'
WHERE "title" = 'fridge' OR lower("title") = 'fridge';

UPDATE "TemperaturePoint"
SET "title" = 'Freezer ' || substr("title", 9)
WHERE "title" LIKE 'freezer#%' AND length("title") > 8;

UPDATE "TemperaturePoint"
SET "title" = 'Freezer'
WHERE "title" = 'freezer' OR lower("title") = 'freezer';

UPDATE "TemperaturePoint"
SET "title" = 'Display ' || substr("title", 18)
WHERE "title" LIKE 'chilled_display#%' AND length("title") > 17;

UPDATE "TemperaturePoint"
SET "title" = 'Display'
WHERE "title" = 'chilled_display';
