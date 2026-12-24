-- Store a lowercase search blob so audit free-text no longer folds every row.
ALTER TABLE "AuditLog" ADD COLUMN "searchFolded" TEXT NOT NULL DEFAULT '';

UPDATE "AuditLog" SET "searchFolded" = LOWER(
  COALESCE("username", '') || char(10) ||
  COALESCE("event", '') || char(10) ||
  COALESCE("details", '') || char(10) ||
  COALESCE("payloadJson", '') || char(10) ||
  COALESCE("ipAddress", '') || char(10) ||
  COALESCE("deviceInfo", '')
);
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'А', 'а');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Б', 'б');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'В', 'в');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Г', 'г');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Д', 'д');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Е', 'е');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ё', 'ё');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ж', 'ж');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'З', 'з');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'И', 'и');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Й', 'й');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'К', 'к');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Л', 'л');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'М', 'м');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Н', 'н');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'О', 'о');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'П', 'п');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Р', 'р');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'С', 'с');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Т', 'т');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'У', 'у');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ф', 'ф');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Х', 'х');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ц', 'ц');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ч', 'ч');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ш', 'ш');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Щ', 'щ');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ъ', 'ъ');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ь', 'ь');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ю', 'ю');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Я', 'я');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ї', 'ї');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'І', 'і');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Є', 'є');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ґ', 'ґ');
UPDATE "AuditLog" SET "searchFolded" = REPLACE("searchFolded", 'Ў', 'ў');
