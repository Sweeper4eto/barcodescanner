"use client";

import { usePathname, useRouter } from "next/navigation";
import { useId, useRef, useState, useEffect } from "react";
import type { GuideLocale } from "@/content/guides";
import { guideLocalePath } from "@/lib/guide-seo";

function UkFlag({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 42" className={className} aria-hidden xmlns="http://www.w3.org/2000/svg">
      <rect width="60" height="42" rx="3" fill="#012169" />
      <path d="M0 0 L60 42 M60 0 L0 42" stroke="#fff" strokeWidth="9" />
      <path d="M0 0 L60 42 M60 0 L0 42" stroke="#C8102E" strokeWidth="5" />
      <path d="M30 0 V42 M0 21 H60" stroke="#fff" strokeWidth="14" />
      <path d="M30 0 V42 M0 21 H60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  );
}

function BgFlag({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 42" className={className} aria-hidden xmlns="http://www.w3.org/2000/svg">
      <rect width="60" height="14" y="0" fill="#fff" />
      <rect width="60" height="14" y="14" fill="#00966E" />
      <rect width="60" height="14" y="28" fill="#D62612" />
    </svg>
  );
}

const bgLabel = String.fromCodePoint(0x0411, 0x0413);

function slugFromPath(pathname: string): string | undefined {
  if (pathname.includes("/guides/search-console")) return undefined;
  const match = pathname.match(/\/guides\/([^/]+)$/);
  return match?.[1];
}

export function GuideLocaleSwitch({ locale }: { locale: GuideLocale }) {
  const pathname = usePathname() || "/guides";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const slug = slugFromPath(pathname);
  const Flag = locale === "bg" ? BgFlag : UkFlag;
  const label = locale === "bg" ? bgLabel : "EN";

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (!rootRef.current || !target) return;
      if (!rootRef.current.contains(target)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function go(next: GuideLocale) {
    setOpen(false);
    if (next === locale) return;
    router.push(guideLocalePath(next, slug));
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-card-border px-2 py-1.5 text-xs font-semibold text-foreground"
      >
        <Flag className="h-3.5 w-5 rounded-[2px]" />
        {label}
      </button>
      {open ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute right-0 z-20 mt-1 min-w-[6.5rem] overflow-hidden rounded-xl border border-card-border bg-background shadow-lg"
        >
          {(
            [
              { value: "bg" as const, label: bgLabel, Flag: BgFlag },
              { value: "en" as const, label: "EN", Flag: UkFlag },
            ] as const
          ).map((option) => (
            <li key={option.value} role="option" aria-selected={option.value === locale}>
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold hover:bg-selected"
                onClick={() => go(option.value)}
              >
                <option.Flag className="h-3.5 w-5 rounded-[2px]" />
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
