import type { Metadata } from "next";
import { GUIDE_SLUGS } from "@/content/guides";
import {
  GuideSlugPage,
  guideSlugMetadata,
  partnersMetadata,
} from "@/lib/guide-pages";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return [...GUIDE_SLUGS.map((slug) => ({ slug })), { slug: "partners" }];
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  if (slug === "partners") return partnersMetadata("bg");
  return guideSlugMetadata("bg", slug);
}

export default async function BgGuideSlugPage({ params }: PageProps) {
  const { slug } = await params;
  return <GuideSlugPage locale="bg" slug={slug} />;
}
