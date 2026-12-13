-- Home is always the icon hub; remove the per-account new-UI switch.
ALTER TABLE "Client" DROP COLUMN "newUiEnabled";
