import { GuideIndexPage, guideIndexMetadata } from "@/lib/guide-pages";

export const metadata = guideIndexMetadata("bg");

export default function BgGuidesPage() {
  return <GuideIndexPage locale="bg" />;
}
