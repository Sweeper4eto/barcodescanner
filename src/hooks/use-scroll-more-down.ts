"use client";

import { useEffect, useState } from "react";
import { canScrollMoreDown } from "@/lib/scroll-more";

function pageContentPaddingBottom(): number {
  const pageRoot = document.querySelector("[data-scroll-page]")?.firstElementChild;
  if (!(pageRoot instanceof HTMLElement)) return 0;
  const padding = Number.parseFloat(getComputedStyle(pageRoot).paddingBottom);
  return Number.isFinite(padding) ? padding : 0;
}

function readWindowScroll() {
  const doc = document.documentElement;
  return {
    scrollTop: window.scrollY || doc.scrollTop,
    clientHeight: window.innerHeight,
    scrollHeight:
      Math.max(doc.scrollHeight, document.body.scrollHeight) -
      pageContentPaddingBottom(),
  };
}

export function useScrollMoreDown(enabled: boolean, resetKey = ""): boolean {
  const [more, setMore] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setMore(false);
      return;
    }

    const update = () => {
      setMore(canScrollMoreDown(readWindowScroll()));
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    observer.observe(document.documentElement);
    observer.observe(document.body);
    const pageRoot = document.querySelector("[data-scroll-page]");
    if (pageRoot) observer.observe(pageRoot);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [enabled, resetKey]);

  return more;
}
