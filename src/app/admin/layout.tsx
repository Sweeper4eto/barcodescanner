import type { Metadata } from "next";
import { MobileI18nProvider } from "@/components/mobile-i18n-provider";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <MobileI18nProvider>{children}</MobileI18nProvider>;
}
