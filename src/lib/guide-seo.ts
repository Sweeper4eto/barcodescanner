import type { Metadata } from "next";
import type { GuideDoc, GuideEntry, GuideLocale } from "@/content/guides";
import { getSiteUrl } from "@/lib/site-url";

export function guideLocalePath(
  locale: GuideLocale,
  slug?: string,
): string {
  const base = locale === "en" ? "/en/guides" : "/guides";
  return slug ? `${base}/${slug}` : base;
}

export function guideAlternateLanguages(slug?: string): Record<string, string> {
  return {
    bg: guideLocalePath("bg", slug),
    en: guideLocalePath("en", slug),
    "x-default": guideLocalePath("bg", slug),
  };
}

export function buildGuideMetadata(input: {
  locale: GuideLocale;
  title: string;
  description: string;
  path: string;
  slug?: string;
}): Metadata {
  const siteUrl = getSiteUrl();
  const ogLocale = input.locale === "bg" ? "bg_BG" : "en_US";
  const languages = guideAlternateLanguages(input.slug);
  return {
    title: input.title,
    description: input.description,
    keywords: input.title,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    alternates: {
      canonical: input.path,
      languages,
    },
    openGraph: {
      title: `${input.title} · expire365`,
      description: input.description,
      locale: ogLocale,
      url: `${siteUrl}${input.path}`,
      type: input.slug ? "article" : "website",
      siteName: "expire365",
    },
  };
}

export function guideBreadcrumbJsonLd(input: {
  locale: GuideLocale;
  slug?: string;
  pageTitle: string;
}) {
  const siteUrl = getSiteUrl();
  const homeLabel = input.locale === "bg" ? "Начало" : "Home";
  const guidesLabel = input.locale === "bg" ? "Ръководства" : "Guides";
  const items: Array<{ name: string; path: string }> = [
    { name: homeLabel, path: "/" },
    { name: guidesLabel, path: guideLocalePath(input.locale) },
  ];
  if (input.slug) {
    items.push({
      name: input.pageTitle,
      path: guideLocalePath(input.locale, input.slug),
    });
  }
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: `${siteUrl}${item.path}`,
    })),
  };
}

export function guideFaqJsonLd(doc: GuideDoc) {
  if (!doc.faqs.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: doc.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.a,
      },
    })),
  };
}

export function guideArticleJsonLd(input: {
  locale: GuideLocale;
  guide: GuideEntry;
  doc: GuideDoc;
}) {
  const siteUrl = getSiteUrl();
  const path = guideLocalePath(input.locale, input.guide.slug);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.doc.title,
    description: input.doc.description,
    inLanguage: input.locale,
    mainEntityOfPage: `${siteUrl}${path}`,
    author: {
      "@type": "Organization",
      name: "expire365",
      url: siteUrl,
    },
    publisher: {
      "@type": "Organization",
      name: "expire365",
      url: siteUrl,
      logo: {
        "@type": "ImageObject",
        url: `${siteUrl}/icons/icon-512.png`,
      },
    },
  };
}
