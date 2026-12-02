import { notFound } from "next/navigation";
import { GuideDocumentView, GuidesIndexView } from "@/components/guide-document";
import { GuidePartnersView } from "@/components/guide-partners";
import {
  getGuideBySlug,
  isGuideSlug,
  type GuideLocale,
} from "@/content/guides";
import {
  buildGuideMetadata,
  guideArticleJsonLd,
  guideBreadcrumbJsonLd,
  guideFaqJsonLd,
  guideLocalePath,
} from "@/lib/guide-seo";

export function guideIndexMetadata(locale: GuideLocale) {
  const title =
    locale === "bg"
      ? "Ръководства: срокове за магазини и дома"
      : "Guides: expiry dates for shops and homes";
  const description =
    locale === "bg"
      ? "Кратки практически статии как да следиш срок на годност, да намалиш брак и да ползваш expire365."
      : "Short practical articles on tracking use-by dates, cutting waste, and using expire365.";
  return buildGuideMetadata({
    locale,
    title,
    description,
    path: guideLocalePath(locale),
  });
}

export function guideSlugMetadata(locale: GuideLocale, slug: string) {
  if (!isGuideSlug(slug)) return {};
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  const doc = guide.byLocale[locale];
  return buildGuideMetadata({
    locale,
    title: doc.title,
    description: doc.description,
    path: guideLocalePath(locale, slug),
    slug,
  });
}

export function GuideIndexPage({ locale }: { locale: GuideLocale }) {
  const title =
    locale === "bg" ? "Ръководства" : "Guides";
  return (
    <GuidesIndexView
      locale={locale}
      breadcrumbJsonLd={guideBreadcrumbJsonLd({
        locale,
        pageTitle: title,
      })}
    />
  );
}

export function GuideSlugPage({
  locale,
  slug,
}: {
  locale: GuideLocale;
  slug: string;
}) {
  if (slug === "partners") {
    return (
      <GuidePartnersView
        locale={locale}
        breadcrumbJsonLd={guideBreadcrumbJsonLd({
          locale,
          slug: "partners",
          pageTitle: locale === "bg" ? "Партньори" : "Partners",
        })}
      />
    );
  }
  if (!isGuideSlug(slug)) notFound();
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();
  const doc = guide.byLocale[locale];
  return (
    <GuideDocumentView
      locale={locale}
      guide={guide}
      breadcrumbJsonLd={guideBreadcrumbJsonLd({
        locale,
        slug,
        pageTitle: doc.title,
      })}
      faqJsonLd={guideFaqJsonLd(doc)}
      articleJsonLd={guideArticleJsonLd({ locale, guide, doc })}
    />
  );
}

export function partnersMetadata(locale: GuideLocale) {
  const title =
    locale === "bg"
      ? "Линк за партньори към expire365"
      : "Partner link kit for expire365";
  const description =
    locale === "bg"
      ? "Готов линк и HTML към expire365 за сайт или социални мрежи на магазина."
      : "Ready link and HTML to expire365 for a store website or social profile.";
  return buildGuideMetadata({
    locale,
    title,
    description,
    path: guideLocalePath(locale, "partners"),
    slug: "partners",
  });
}
