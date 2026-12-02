import test from "node:test";
import assert from "node:assert/strict";
import {
  GUIDE_SLUGS,
  getGuideBySlug,
  guides,
  isGuideSlug,
} from "../src/content/guides";
import {
  buildGuideMetadata,
  guideAlternateLanguages,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
  guideLocalePath,
} from "../src/lib/guide-seo";

test("guide catalog has five SEO slugs with BG and EN bodies", () => {
  assert.equal(GUIDE_SLUGS.length, 5);
  assert.equal(guides.length, 5);
  for (const slug of GUIDE_SLUGS) {
    assert.equal(isGuideSlug(slug), true);
    const guide = getGuideBySlug(slug);
    assert.ok(guide);
    for (const locale of ["bg", "en"] as const) {
      const doc = guide!.byLocale[locale];
      assert.ok(doc.title.trim().length > 8);
      assert.ok(doc.lead.trim().length > 40);
      assert.ok(doc.description.trim().length > 20);
      assert.ok(doc.sections.length >= 2);
      assert.ok(doc.ctaTitle.trim());
      assert.ok(doc.externalLinks.length >= 1);
      assert.ok(doc.externalLinks[0]!.href.startsWith("http"));
    }
  }
  assert.equal(isGuideSlug("missing"), false);
  assert.equal(getGuideBySlug("missing"), undefined);
});

test("target consumer query guide exists", () => {
  const guide = getGuideBySlug("kak-da-sledish-srok-na-godnost");
  assert.ok(guide);
  assert.match(guide!.byLocale.bg.title, /срок на годност/i);
  assert.match(guide!.byLocale.bg.lead, /срок на годност/i);
});

test("hreflang paths differ for bg and en", () => {
  const slug = "kak-da-sledish-srok-na-godnost";
  assert.equal(guideLocalePath("bg", slug), `/guides/${slug}`);
  assert.equal(guideLocalePath("en", slug), `/en/guides/${slug}`);
  const languages = guideAlternateLanguages(slug);
  assert.equal(languages.bg, `/guides/${slug}`);
  assert.equal(languages.en, `/en/guides/${slug}`);
  assert.equal(languages["x-default"], `/guides/${slug}`);
});

test("guide metadata and JSON-LD include index + FAQ + breadcrumb", () => {
  const guide = getGuideBySlug("kak-da-sledish-srok-na-godnost")!;
  const doc = guide.byLocale.bg;
  const meta = buildGuideMetadata({
    locale: "bg",
    title: doc.title,
    description: doc.description,
    path: guideLocalePath("bg", guide.slug),
    slug: guide.slug,
  });
  assert.equal((meta.robots as { index?: boolean }).index, true);
  assert.ok(meta.alternates?.languages?.en?.includes("/en/guides/"));
  const faq = guideFaqJsonLd(doc);
  assert.equal(faq?.["@type"], "FAQPage");
  const crumbs = guideBreadcrumbJsonLd({
    locale: "bg",
    slug: guide.slug,
    pageTitle: doc.title,
  });
  assert.equal(crumbs["@type"], "BreadcrumbList");
  assert.ok(crumbs.itemListElement.length >= 3);
});
