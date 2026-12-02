import Link from "next/link";
import type { ReactNode } from "react";
import { BrandName } from "@/components/brand-name";
import { GuideLocaleSwitch } from "@/components/guide-locale-switch";
import type { GuideDoc, GuideEntry, GuideLocale } from "@/content/guides";
import { guides } from "@/content/guides";
import {
  appButtonPrimary,
  appContentMaxW,
  appPageTopGlowClass,
} from "@/lib/app-ui";
import { guideLocalePath } from "@/lib/guide-seo";

function GuideShell({
  locale,
  children,
}: {
  locale: GuideLocale;
  children: ReactNode;
}) {
  const homeLabel = locale === "bg" ? "Начало" : "Home";
  return (
    <div
      className={`relative mx-auto flex min-h-svh w-full min-w-0 ${appContentMaxW} flex-col px-4 pb-10 pt-[max(0.75rem,env(safe-area-inset-top,0px))]`}
    >
      <div aria-hidden className={appPageTopGlowClass} />
      <div className="relative z-10 mb-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          aria-label={homeLabel}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/brand-mark.png?v=3"
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0 object-contain"
          />
          <BrandName className="text-xl leading-none" />
        </Link>
        <GuideLocaleSwitch locale={locale} />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}

function GuideCta({
  locale,
  doc,
}: {
  locale: GuideLocale;
  doc: Pick<GuideDoc, "ctaTitle" | "ctaBody">;
}) {
  const login = locale === "bg" ? "Вход" : "Log in";
  const register = locale === "bg" ? "Регистрация" : "Register";
  return (
    <section className="mt-10 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-transparent to-transparent px-5 py-6 text-center sm:px-8">
      <h2 className="text-xl font-semibold text-foreground">{doc.ctaTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{doc.ctaBody}</p>
      <div className="mx-auto mt-5 grid max-w-md grid-cols-2 gap-2.5">
        <Link href="/login" className={`${appButtonPrimary} h-11`}>
          {login}
        </Link>
        <Link href="/register" className={`${appButtonPrimary} h-11`}>
          {register}
        </Link>
      </div>
    </section>
  );
}

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export function GuideDocumentView({
  locale,
  guide,
  breadcrumbJsonLd,
  faqJsonLd,
  articleJsonLd,
}: {
  locale: GuideLocale;
  guide: GuideEntry;
  breadcrumbJsonLd: unknown;
  faqJsonLd: unknown | null;
  articleJsonLd: unknown;
}) {
  const doc = guide.byLocale[locale];
  const guidesLabel = locale === "bg" ? "Всички ръководства" : "All guides";
  const moreLabel = locale === "bg" ? "Още ръководства" : "More guides";
  const faqHeading = locale === "bg" ? "Въпроси" : "Questions";
  const sourcesHeading =
    locale === "bg" ? "Полезни външни източници" : "Useful external sources";

  return (
    <GuideShell locale={locale}>
      <JsonLd data={breadcrumbJsonLd} />
      <JsonLd data={articleJsonLd} />
      {faqJsonLd ? <JsonLd data={faqJsonLd} /> : null}

      <article>
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="underline-offset-4 hover:underline">
                {locale === "bg" ? "Начало" : "Home"}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link
                href={guideLocalePath(locale)}
                className="underline-offset-4 hover:underline"
              >
                {guidesLabel}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li className="text-foreground">{doc.title}</li>
          </ol>
        </nav>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
          {doc.title}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-foreground">{doc.lead}</p>

        {doc.sections.map((section) => (
          <section key={section.heading} className="mt-8">
            <h2 className="text-lg font-semibold text-foreground">
              {section.heading}
            </h2>
            {section.paragraphs?.map((p) => (
              <p
                key={p.slice(0, 48)}
                className="mt-2 text-sm leading-relaxed text-muted"
              >
                {p}
              </p>
            ))}
            {section.steps ? (
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted">
                {section.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : null}
            {section.bullets ? (
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted">
                {section.bullets.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}

        {doc.faqs.length > 0 ? (
          <section className="mt-10">
            <h2 className="text-lg font-semibold text-foreground">{faqHeading}</h2>
            <dl className="mt-4 space-y-4">
              {doc.faqs.map((faq) => (
                <div key={faq.q}>
                  <dt className="text-sm font-semibold text-foreground">{faq.q}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-muted">{faq.a}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <section className="mt-10">
          <h2 className="text-lg font-semibold text-foreground">{sourcesHeading}</h2>
          <ul className="mt-3 space-y-3">
            {doc.externalLinks.map((link) => (
              <li key={link.href} className="text-sm">
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-primary underline-offset-4 hover:underline"
                >
                  {link.label}
                </a>
                <p className="mt-0.5 text-muted">{link.note}</p>
              </li>
            ))}
          </ul>
        </section>

        <GuideCta locale={locale} doc={doc} />

        <nav className="mt-10 border-t border-card-border/70 pt-6">
          <p className="text-sm font-semibold text-foreground">{moreLabel}</p>
          <ul className="mt-3 space-y-2">
            {guides
              .filter((item) => item.slug !== guide.slug)
              .map((item) => (
                <li key={item.slug}>
                  <Link
                    href={guideLocalePath(locale, item.slug)}
                    className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {item.cardTitle[locale]}
                  </Link>
                </li>
              ))}
            <li>
              <Link
                href={guideLocalePath(locale, "partners")}
                className="text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                {locale === "bg"
                  ? "Линк за партньори (външни линкове към нас)"
                  : "Partner link kit (inbound links to us)"}
              </Link>
            </li>
          </ul>
        </nav>
      </article>
    </GuideShell>
  );
}

export function GuidesIndexView({
  locale,
  breadcrumbJsonLd,
}: {
  locale: GuideLocale;
  breadcrumbJsonLd: unknown;
}) {
  const title =
    locale === "bg"
      ? "Ръководства: срокове за магазини и дома"
      : "Guides: expiry dates for shops and homes";
  const intro =
    locale === "bg"
      ? "Кратки практически статии как да следиш срок на годност, да намалиш брак и да ползваш expire365."
      : "Short practical articles on tracking use-by dates, cutting waste, and using expire365.";
  const ctaTitle = locale === "bg" ? "Пробвай expire365" : "Try expire365";
  const ctaBody =
    locale === "bg"
      ? "Регистрирай се или влез от телефона."
      : "Register or log in on your phone.";

  return (
    <GuideShell locale={locale}>
      <JsonLd data={breadcrumbJsonLd} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/" className="underline-offset-4 hover:underline">
              {locale === "bg" ? "Начало" : "Home"}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li className="text-foreground">
            {locale === "bg" ? "Ръководства" : "Guides"}
          </li>
        </ol>
      </nav>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
        {title}
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted md:text-base">{intro}</p>
      <ul className="mt-8 space-y-3">
        {guides.map((guide) => (
          <li key={guide.slug}>
            <Link
              href={guideLocalePath(locale, guide.slug)}
              className="block rounded-2xl border border-card-border/80 px-4 py-4 transition-colors hover:border-primary/40 hover:bg-selected/40"
            >
              <p className="text-sm font-semibold text-foreground">
                {guide.cardTitle[locale]}
              </p>
              <p className="mt-1 text-sm text-muted">{guide.cardBlurb[locale]}</p>
            </Link>
          </li>
        ))}
        <li>
          <Link
            href={guideLocalePath(locale, "partners")}
            className="block rounded-2xl border border-card-border/80 px-4 py-4 transition-colors hover:border-primary/40 hover:bg-selected/40"
          >
            <p className="text-sm font-semibold text-foreground">
              {locale === "bg"
                ? "Линк за партньори"
                : "Partner link kit"}
            </p>
            <p className="mt-1 text-sm text-muted">
              {locale === "bg"
                ? "Готов HTML линк към expire365 за сайт или Facebook на обекта."
                : "Ready HTML link to expire365 for a store website or Facebook page."}
            </p>
          </Link>
        </li>
      </ul>
      <GuideCta locale={locale} doc={{ ctaTitle, ctaBody }} />
    </GuideShell>
  );
}
