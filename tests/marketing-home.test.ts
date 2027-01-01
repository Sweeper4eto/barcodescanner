import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import manifest from "../src/app/manifest";
import { t } from "../src/i18n";
import { WHATS_NEW_CATALOG } from "../src/lib/whats-new-catalog";

const HOME_COPY_KEYS = [
  "home.tagline",
  "home.description",
  "home.capScanBody",
  "home.capDocumentBody",
  "home.capTeamBody",
  "home.capScheduleBody",
  "home.capOrdersBody",
  "home.capAssistantBody",
  "home.haccpIntro",
  "home.haccpPackBody",
  "home.howStep2Body",
  "home.faqMobileA",
  "home.faqHaccpA",
  "home.ctaBody",
  "metadata.title",
  "metadata.description",
  "metadata.ogTitle",
  "metadata.ogDescription",
  "metadata.manifestName",
] as const;

test("PWA manifest opens installed apps on /app", () => {
  const data = manifest();
  assert.equal(data.start_url, "/app");
  assert.equal(data.display, "standalone");
  assert.ok(data.short_name);
});

test("marketing homepage copy has no em dashes (EN and BG)", () => {
  for (const key of HOME_COPY_KEYS) {
    for (const locale of ["en", "bg"] as const) {
      const value = t(key, undefined, locale);
      assert.equal(
        value.includes("\u2014"),
        false,
        `${locale} ${key} still has an em dash: ${value}`,
      );
    }
  }
});

test("whats-new catalog includes the marketing homepage redesign entry", () => {
  const entry = WHATS_NEW_CATALOG.find(
    (item) => item.key === "2026-11-marketing-homepage-desktop",
  );
  assert.ok(entry, "missing catalog key 2026-11-marketing-homepage-desktop");
  assert.equal(entry?.href, "/");
  assert.ok((entry?.titleEn.length ?? 0) > 0);
  assert.ok((entry?.titleBg.length ?? 0) > 0);
});

test("marketing homepage lists HACCP records and newer store modules", () => {
  assert.match(t("home.description", undefined, "bg"), /НАССР/);
  assert.match(t("home.description", undefined, "en"), /HACCP/);
  assert.match(t("home.featureSafe", undefined, "bg"), /НАССР/);
  assert.equal(t("home.featureSafe", undefined, "en"), "HACCP records");
  assert.equal(t("home.haccpTitle", undefined, "bg"), "НАССР записи за проверки");
  assert.equal(t("home.capAssistantTitle", undefined, "bg"), "AI асистент");
  assert.equal(t("home.capAssistantTitle", undefined, "en"), "AI assistant");
  assert.match(t("home.faqHaccpA", undefined, "bg"), /Температурен дневник/);
  assert.match(t("metadata.keywords", undefined, "bg"), /НАССР/);
  assert.match(t("metadata.keywords", undefined, "en"), /HACCP/);

  const homePage = readFileSync(
    path.join(process.cwd(), "src/components/home-page.tsx"),
    "utf8",
  );
  assert.match(homePage, /data-testid="home-haccp"/);
  assert.match(homePage, /home\.haccpTempTitle/);
  assert.match(homePage, /home\.haccpHealthTitle/);
  assert.match(homePage, /home\.haccpIncomingTitle/);
  assert.match(homePage, /home\.haccpDddTitle/);
  assert.match(homePage, /home\.haccpPackTitle/);
  assert.match(homePage, /home\.capScheduleTitle/);
  assert.match(homePage, /home\.capAssistantTitle/);
  assert.match(homePage, /home\.faqHaccpQ/);
});

test("whats-new catalog includes the homepage HACCP features entry", () => {
  const entry = WHATS_NEW_CATALOG.find(
    (item) => item.key === "2027-01-homepage-haccp-features",
  );
  assert.ok(entry, "missing catalog key 2027-01-homepage-haccp-features");
  assert.equal(entry?.href, "/");
  assert.match(entry?.titleBg ?? "", /НАССР/);
  assert.match(entry?.titleEn ?? "", /HACCP/);
});

test("homepage landing screenshots exist and catalog notes the current screens", () => {
  for (const file of [
    "public/landing/preview-panel.png",
    "public/landing/shot-scan.webp",
    "public/landing/shot-document.webp",
    "public/landing/shot-expiry.webp",
  ]) {
    assert.equal(
      fsExists(file),
      true,
      `missing landing image ${file}`,
    );
  }
  const entry = WHATS_NEW_CATALOG.find(
    (item) => item.key === "2027-01-homepage-current-screens",
  );
  assert.ok(entry, "missing catalog key 2027-01-homepage-current-screens");
  assert.equal(entry?.href, "/");
  assert.equal(entry?.titleEn.includes("\u2014"), false);
  assert.equal(entry?.titleBg.includes("\u2014"), false);
});

function fsExists(rel: string) {
  return readFileSync(path.join(process.cwd(), rel)).byteLength > 1000;
}
