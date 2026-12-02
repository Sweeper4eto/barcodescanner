import type { Metadata } from "next";
import Link from "next/link";
import { getSiteUrl } from "@/lib/site-url";
import {
  appButtonPrimary,
  appContentMaxW,
  appPageTopGlowClass,
} from "@/lib/app-ui";

export const metadata: Metadata = {
  title: "Google Search Console setup",
  description:
    "How to verify expire365.com in Google Search Console and request indexing for guides.",
  robots: { index: false, follow: true },
  alternates: { canonical: "/guides/search-console" },
};

export default function SearchConsoleSetupPage() {
  const siteUrl = getSiteUrl();
  const verified = Boolean(process.env.GOOGLE_SITE_VERIFICATION?.trim());

  return (
    <div
      className={`relative mx-auto flex min-h-svh w-full min-w-0 ${appContentMaxW} flex-col px-4 pb-10 pt-6`}
    >
      <div aria-hidden className={appPageTopGlowClass} />
      <div className="relative z-10">
        <p className="text-sm text-muted">
          <Link href="/guides" className="underline-offset-4 hover:underline">
            Guides
          </Link>
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-foreground">
          Google Search Console
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This page is for the expire365 operator. It is not indexed. Follow the
          steps once after deploy so Google can crawl{" "}
          <span className="text-foreground">{siteUrl}</span>.
        </p>

        <section className="mt-8 rounded-2xl border border-card-border/80 px-4 py-4">
          <h2 className="text-sm font-semibold text-foreground">
            Meta verification status
          </h2>
          <p className="mt-2 text-sm text-muted">
            Env <code className="text-foreground">GOOGLE_SITE_VERIFICATION</code>{" "}
            is {verified ? "set" : "not set"} on this server. When set,{" "}
            <code className="text-foreground">src/lib/seo.ts</code> already
            emits the Google site verification meta tag site-wide.
          </p>
        </section>

        <ol className="mt-8 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted">
          <li>
            Open{" "}
            <a
              href="https://search.google.com/search-console"
              className="font-medium text-primary underline-offset-4 hover:underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Search Console
            </a>{" "}
            and add property <strong className="text-foreground">{siteUrl}</strong>.
          </li>
          <li>
            Prefer Domain property, or URL-prefix. For HTML-tag verification, put
            the token in server env{" "}
            <code className="text-foreground">GOOGLE_SITE_VERIFICATION</code> and
            redeploy.
          </li>
          <li>
            Submit sitemap:{" "}
            <a
              href={`${siteUrl}/sitemap.xml`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              {siteUrl}/sitemap.xml
            </a>
          </li>
          <li>
            In Search Console → URL inspection, request indexing for{" "}
            <code className="text-foreground">/guides</code> and each guide URL
            (BG + EN).
          </li>
          <li>
            Ask 5–10 stores to place the partner HTML from{" "}
            <Link
              href="/guides/partners"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              /guides/partners
            </Link>
            .
          </li>
        </ol>

        <div className="mt-10 flex flex-wrap gap-2.5">
          <Link href="/sitemap.xml" className={`${appButtonPrimary} h-11 px-4`}>
            Open sitemap
          </Link>
          <Link href="/guides" className={`${appButtonPrimary} h-11 px-4`}>
            BG guides
          </Link>
          <Link href="/en/guides" className={`${appButtonPrimary} h-11 px-4`}>
            EN guides
          </Link>
        </div>
      </div>
    </div>
  );
}
