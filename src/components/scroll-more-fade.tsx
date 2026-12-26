"use client";

import { usePathname } from "next/navigation";
import { useScrollMoreDown } from "@/hooks/use-scroll-more-down";
import { shouldShowScrollMoreFade } from "@/lib/app-navigation";

export function ScrollMoreFade() {
  const pathname = usePathname();
  const enabled = shouldShowScrollMoreFade(pathname);
  const show = useScrollMoreDown(enabled, pathname);

  if (!show) return null;

  return (
    <div
      data-testid="scroll-more-fade"
      aria-hidden
      className="pointer-events-none fixed inset-x-0 z-30 h-24 bg-gradient-to-b from-transparent via-background/70 to-background backdrop-blur-[4px]"
      style={{
        bottom: "env(safe-area-inset-bottom, 0px)",
      }}
    />
  );
}
