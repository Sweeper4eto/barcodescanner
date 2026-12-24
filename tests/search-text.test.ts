import test from "node:test";
import assert from "node:assert/strict";
import {
  buildAuditSearchFolded,
  escapeSqliteLike,
  foldProductName,
  normalizeSearchText,
  searchTextIncludes,
  sqlitePrefixRange,
  sqlFoldColumn,
} from "../src/lib/search-text";

test("normalizeSearchText folds Latin and Cyrillic case", () => {
  assert.equal(normalizeSearchText("  Milk  "), "milk");
  assert.equal(normalizeSearchText("МЛЯКО"), "мляко");
  assert.equal(normalizeSearchText("Мляко"), "мляко");
});

test("searchTextIncludes is case-insensitive for Bulgarian", () => {
  assert.equal(searchTextIncludes("Мляко Верея", "мляко"), true);
  assert.equal(searchTextIncludes("Мляко Верея", "МЛЯКО"), true);
  assert.equal(searchTextIncludes("Мляко Верея", "верея"), true);
  assert.equal(searchTextIncludes("Мляко Верея", "хляб"), false);
});

test("searchTextIncludes is case-insensitive for English", () => {
  assert.equal(searchTextIncludes("Vitamin C", "vitamin"), true);
  assert.equal(searchTextIncludes("Vitamin C", "VITAMIN"), true);
});

test("foldProductName matches normalizeSearchText", () => {
  assert.equal(foldProductName("  МЛЯКО Верея "), "мляко верея");
});

test("buildAuditSearchFolded lowercases every searchable audit field", () => {
  const folded = buildAuditSearchFolded({
    username: "Admin",
    event: "inventory_added",
    details: 'product "Прясно МЛЯКО"',
    payloadJson: '{"name":"Верея"}',
    ipAddress: "127.0.0.1",
    deviceInfo: "Desktop",
  });
  assert.match(folded, /admin/);
  assert.match(folded, /прясно мляко/);
  assert.match(folded, /верея/);
  assert.equal(folded.includes("МЛЯКО"), false);
});

test("escapeSqliteLike keeps prefix wildcards literal", () => {
  assert.equal(escapeSqliteLike("100%_мляко"), "100!%!_мляко");
});

test("sqlitePrefixRange covers every string with that prefix", () => {
  assert.deepEqual(sqlitePrefixRange("мляко"), { gte: "мляко", lt: "млякп" });
  assert.equal("мляко верея" >= "мляко" && "мляко верея" < "млякп", true);
  assert.equal("хляб" >= "мляко" && "хляб" < "млякп", false);
});

test("sqlFoldColumn rejects unsafe identifiers", () => {
  assert.throws(() => sqlFoldColumn("name; DROP TABLE Product"));
  assert.throws(() => sqlFoldColumn("name FROM Product"));
});

test("sqlFoldColumn wraps LOWER and Cyrillic REPLACE for trusted columns", () => {
  const text = JSON.stringify(sqlFoldColumn("Product.name"));
  assert.match(text, /LOWER\(Product\.name\)/);
  assert.match(text, /REPLACE/);
  assert.match(text, /А/);
  assert.match(text, /а/);
});
