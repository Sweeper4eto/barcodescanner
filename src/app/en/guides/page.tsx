import { GuideIndexPage, guideIndexMetadata } from "@/lib/guide-pages";

export const metadata = guideIndexMetadata("en");

export default function EnGuidesPage() {
  return <GuideIndexPage locale="en" />;
}
