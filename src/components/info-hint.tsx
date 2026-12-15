"use client";

import { useId, useState } from "react";
import { InfoHintIcon } from "@/components/app-nav-icons";
import { CancelButton } from "@/components/cancel-button";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";

type Props = {
  title: string;
  body: string;
  /** Accessible name for the hint button. Defaults to title. */
  ariaLabel?: string;
  className?: string;
};

/** Compact info control that opens a short explanation dialog. */
export function InfoHint({ title, body, ariaLabel, className = "" }: Props) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const { offsetTop, keyboardInset } = useViewportInsets();
  const titleId = useId();

  return (
    <>
      <button
        type="button"
        className={`inline-flex size-6 shrink-0 items-center justify-center rounded-full text-primary ${className}`.trim()}
        aria-label={ariaLabel ?? title}
        onClick={(event) => {
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <InfoHintIcon className="size-[1.05rem]" />
      </button>
      {open ? (
        <div
          className="fixed inset-x-0 z-[80] flex items-end justify-center bg-black/60 px-3 sm:items-center"
          style={{ top: offsetTop, bottom: keyboardInset }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onClick={() => setOpen(false)}
        >
          <div
            className="mb-3 w-full max-w-sm rounded-2xl border border-card-border bg-background px-4 pb-4 pt-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:mb-0"
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id={titleId}
              className="text-center text-lg font-semibold text-foreground"
            >
              {title}
            </h2>
            <p className="mt-3 text-sm text-muted whitespace-pre-wrap">{body}</p>
            <div className="mt-5">
              <CancelButton onClick={() => setOpen(false)}>
                {t("common.close")}
              </CancelButton>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
