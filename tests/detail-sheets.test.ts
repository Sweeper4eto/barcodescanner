import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";

function src(rel: string): string {
  return readFileSync(resolve(rel), "utf8");
}

function assertCancelThenSave(text: string, file: string, saveKey: string) {
  const grids = [...text.matchAll(/appFooterButtonGrid[\s\S]*?<\/div>/g)].map(
    (match) => match[0],
  );
  const footer = grids.find(
    (block) => block.includes('t("common.cancel")') && block.includes(saveKey),
  );
  assert.ok(footer, `${file} missing Cancel/Save footer`);
  assert.ok(
    footer.indexOf('t("common.cancel")') < footer.indexOf(saveKey),
    `${file} should put Cancel before Save`,
  );
}

test("record detail sheets put Cancel left and Save right", () => {
  assertCancelThenSave(
    src("src/components/temperature-point-sheet.tsx"),
    "src/components/temperature-point-sheet.tsx",
    't("common.save")',
  );
  assertCancelThenSave(
    src("src/components/checklist-task-sheet.tsx"),
    "src/components/checklist-task-sheet.tsx",
    't("common.save")',
  );
  assertCancelThenSave(
    src("src/app/app/health-books/page.tsx"),
    "src/app/app/health-books/page.tsx",
    't("common.save")',
  );
  assertCancelThenSave(
    src("src/components/incoming-document-sheet.tsx"),
    "src/components/incoming-document-sheet.tsx",
    't("incoming.save")',
  );
});

test("health book add and edit use the same full-screen sheet as other records", () => {
  const page = src("src/app/app/health-books/page.tsx");
  assert.match(page, /fixed inset-0 z-\[70\] flex flex-col bg-background/);
  assert.match(page, /health-book-sheet-title/);
  assert.match(page, /HubHealthBooksIcon/);
  assert.doesNotMatch(page, /items-end justify-center overflow-hidden bg-black\/60/);
});

test("record Save buttons use the shared new/edit enable rules", () => {
  assert.match(
    src("src/components/temperature-point-sheet.tsx"),
    /recordFormSaveEnabled/,
  );
  assert.match(
    src("src/components/checklist-task-sheet.tsx"),
    /recordFormSaveEnabled/,
  );
  assert.match(src("src/app/app/health-books/page.tsx"), /recordFormSaveEnabled/);
  assert.match(src("src/app/app/team/page.tsx"), /recordFormSaveEnabled/);
  assert.match(
    src("src/components/incoming-document-sheet.tsx"),
    /if \(!extra\?\.photoDataUrl\) onClose\(\)/,
  );
  assert.match(
    src("src/components/schedule-add-shift-sheet.tsx"),
    /startMin !== existingShift.startMin/,
  );
});

test("temperature and checklist edit sheets share a titled header with the card icon", () => {
  assert.match(
    src("src/components/temperature-point-sheet.tsx"),
    /t\("temperature\.editPoint"\)/,
  );
  const checklist = src("src/components/checklist-task-sheet.tsx");
  assert.match(checklist, /t\("checklists\.editTask"\)/);
  assert.match(checklist, /border-t border-card-border pt-3/);
});
