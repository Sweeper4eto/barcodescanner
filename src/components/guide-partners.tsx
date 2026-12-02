import Link from "next/link";
import { GuideLocaleSwitch } from "@/components/guide-locale-switch";
import { BrandName } from "@/components/brand-name";
import type { GuideLocale } from "@/content/guides";
import {
  appButtonPrimary,
  appContentMaxW,
  appPageTopGlowClass,
} from "@/lib/app-ui";
import { guideLocalePath } from "@/lib/guide-seo";
import { getSiteUrl } from "@/lib/site-url";

function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

/** Helps partners place inbound links to expire365 (off-site SEO). */
export function GuidePartnersView({
  locale,
  breadcrumbJsonLd,
}: {
  locale: GuideLocale;
  breadcrumbJsonLd: unknown;
}) {
  const siteUrl = getSiteUrl();
  const title =
    locale === "bg"
      ? "Линк за партньори към expire365"
      : "Partner link kit for expire365";
  const intro =
    locale === "bg"
      ? "Копирай линка или HTML кода и го сложи в сайта, Facebook или Google Business на магазина. Така expire365 получава външни линкове, а клиентите стигат бързо до приложението."
      : "Copy the link or HTML and put it on the store website, Facebook, or Google Business profile. That creates inbound links to expire365 and a short path for customers.";
  const anchorText =
    locale === "bg"
      ? "expire365 – приложение за срок на годност"
      : "expire365 – expiry date tracking app";
  const snippet = `<a href="${siteUrl}/" rel="noopener">${anchorText}</a>`;
  const guidesHref = guideLocalePath(locale);

  return (
    <div
      className={`relative mx-auto flex min-h-svh w-full min-w-0 ${appContentMaxW} flex-col px-4 pb-10 pt-[max(0.75rem,env(safe-area-inset-top,0px))]`}
    >
      <div aria-hidden className={appPageTopGlowClass} />
      <JsonLd data={breadcrumbJsonLd} />
      <div className="relative z-10 mb-6 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5"
          aria-label={locale === "bg" ? "Начало" : "Home"}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/landing/brand-mark.png?v=3"
            alt=""
            width={40}
            height={40}
            className="size-10 object-contain"
          />
          <BrandName className="text-xl leading-none" />
        </Link>
        <GuideLocaleSwitch locale={locale} />
      </div>

      <div className="relative z-10">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="underline-offset-4 hover:underline">
                {locale === "bg" ? "Начало" : "Home"}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li>
              <Link href={guidesHref} className="underline-offset-4 hover:underline">
                {locale === "bg" ? "Ръководства" : "Guides"}
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li className="text-foreground">
              {locale === "bg" ? "Партньори" : "Partners"}
            </li>
          </ol>
        </nav>

        <h1 className="mt-4 text-2xl font-semibold text-foreground">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{intro}</p>

        <section className="mt-8 rounded-2xl border border-card-border/80 px-4 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            {locale === "bg" ? "Директен линк" : "Direct link"}
          </h2>
          <p className="mt-2 break-all text-sm text-primary">{siteUrl}/</p>
        </section>

        <section className="mt-4 rounded-2xl border border-card-border/80 px-4 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            {locale === "bg" ? "HTML за копиране" : "HTML to copy"}
          </h2>
          <pre className="mt-2 overflow-x-auto rounded-xl bg-selected/50 p-3 text-xs text-foreground">
            {snippet}
          </pre>
          <p className="mt-2 text-xs text-muted">
            {locale === "bg"
              ? "Изпрати този блок на управител/маркетинг на обекта."
              : "Send this block to the store manager or marketing contact."}
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold text-foreground">
            {locale === "bg" ? "Къде да се сложи" : "Where to place it"}
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted">
            <li>
              {locale === "bg"
                ? "Страница „Контакти“ или footer на сайта на веригата"
                : "Contacts page or footer of the chain website"}
            </li>
            <li>
              {locale === "bg"
                ? "Facebook / Instagram bio или пост „Как следим сроковете“"
                : "Facebook / Instagram bio or a post about expiry checks"}
            </li>
            <li>
              {locale === "bg"
                ? "Google Business профил (уебсайт / описание)"
                : "Google Business profile (website / description)"}
            </li>
          </ul>
        </section>

        <div className="mt-10 grid max-w-md grid-cols-2 gap-2.5">
          <Link href="/register" className={`${appButtonPrimary} h-11`}>
            {locale === "bg" ? "Регистрация" : "Register"}
          </Link>
          <Link href={guidesHref} className={`${appButtonPrimary} h-11`}>
            {locale === "bg" ? "Ръководства" : "Guides"}
          </Link>
        </div>
      </div>
    </div>
  );
}
