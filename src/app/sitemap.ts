import type { MetadataRoute } from "next";
import { GUIDE_SLUGS } from "@/content/guides";
import { guideLocalePath } from "@/lib/guide-seo";
import { getSiteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();
  const guidePaths = [
    guideLocalePath("bg"),
    guideLocalePath("en"),
    guideLocalePath("bg", "partners"),
    guideLocalePath("en", "partners"),
    ...GUIDE_SLUGS.flatMap((slug) => [
      guideLocalePath("bg", slug),
      guideLocalePath("en", slug),
    ]),
  ];

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 1,
    },
    ...guidePaths.map((path) => ({
      url: `${siteUrl}${path}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: path.endsWith("/guides") ? 0.9 : 0.85,
    })),
    {
      url: `${siteUrl}/register`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/login`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${siteUrl}/terms`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
