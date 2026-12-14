import test from "node:test";
import assert from "node:assert/strict";
import {
  formatAuditDateDisplay,
  formatAuditOccurredAt,
  parseAuditGoodsDetails,
} from "../src/lib/audit-display";

test("parseAuditGoodsDetails structures inventory add and hides barcode + store", () => {
  const parsed = parseAuditGoodsDetails(
    'product "Кашкавал Витоша 300г" · barcode 3800123456007 · qty 4 · store "Sweps магазин" · expires 2026-11-27',
  );
  assert.equal(parsed.isGoods, true);
  assert.equal(parsed.title, "Кашкавал Витоша 300г");
  assert.equal(parsed.quantity, 4);
  assert.equal(parsed.quantityText, null);
  assert.equal(parsed.expiryYmd, "2026-11-27");
  assert.equal(parsed.expiryText, null);
  assert.equal(parsed.fallback, null);
});

test("parseAuditGoodsDetails hides articul but keeps lot in meta", () => {
  const parsed = parseAuditGoodsDetails(
    'product "Бургер" · barcode 3800111 · articul 900005058 · lot L261201 · qty 6 · store "1060" · expires 2026-12-01',
  );
  assert.equal(parsed.isGoods, true);
  assert.equal(parsed.title, "Бургер");
  assert.equal(parsed.quantity, 6);
  assert.equal(parsed.expiryYmd, "2026-12-01");
  assert.equal(parsed.fallback, "lot L261201");
  assert.ok(parsed.meta.some((m) => m.key === "other" && m.value === "lot L261201"));
  assert.ok(!parsed.meta.some((m) => /articul/i.test(m.value)));
  assert.doesNotMatch(parsed.fallback ?? "", /articul/i);
});

test("parseAuditGoodsDetails handles empty product name", () => {
  const parsed = parseAuditGoodsDetails(
    'product "" · barcode NBMW5GC1JWK6HLA8 · qty 1 · store "Sweps магазин" · expires 2026-11-13',
  );
  assert.equal(parsed.isGoods, true);
  assert.equal(parsed.title, null);
  assert.equal(parsed.quantity, 1);
  assert.equal(parsed.expiryYmd, "2026-11-13");
});

test("parseAuditGoodsDetails strips barcode from change lists", () => {
  const parsed = parseAuditGoodsDetails(
    'product "Яйца" · changes: barcode 1 → 2; store "A"; qty 1 → 3; expires 2026-11-13 → 2026-11-20',
  );
  assert.equal(parsed.isGoods, true);
  assert.equal(parsed.title, "Яйца");
  assert.equal(parsed.quantity, 3);
  assert.equal(parsed.quantityText, "1 → 3");
  assert.equal(parsed.expiryYmd, "2026-11-20");
  assert.equal(parsed.expiryText, "13.11.2026 → 20.11.2026");
});

test("parseAuditGoodsDetails leaves non-goods details intact", () => {
  const parsed = parseAuditGoodsDetails('role owner · client "Sweps"');
  assert.equal(parsed.isGoods, false);
  assert.equal(parsed.fallback, 'role owner · client "Sweps"');
});

test("formatAuditDateDisplay formats ISO dates", () => {
  assert.equal(formatAuditDateDisplay("2026-11-13"), "13.11.2026");
});

test("formatAuditOccurredAt uses day-first locales not en-US", () => {
  assert.equal(formatAuditOccurredAt("not-a-date", "bg-BG"), "not-a-date");
  // Local calendar Dec 8 so day and month digits differ (US would put 12 first).
  const iso = new Date(2026, 11, 8, 8, 1, 3).toISOString();
  const gb = formatAuditOccurredAt(iso, "en-GB");
  const bg = formatAuditOccurredAt(iso, "bg-BG");
  assert.match(gb, /08\/12\/2026|8\/12\/2026/);
  assert.doesNotMatch(gb, /^12\/0?8\/2026/);
  assert.match(bg, /0?8\.12\.2026/);
});
