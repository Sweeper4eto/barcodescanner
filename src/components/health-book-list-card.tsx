"use client";

import { HubHealthBooksIcon } from "@/components/home-hub-icons";
import { useT } from "@/components/i18n-provider";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import {
  daysUntilExpiry,
  expiryUrgencyBadgeClass,
  expiryUrgencyStripeClass,
  formatLocaleDay,
} from "@/lib/expiry";
import { parseYmdLocal } from "@/lib/expiry-date-input";

type Props = {
  name: string;
  locationLabel: string;
  expiresOn: string | null;
  onOpen: () => void;
};

export function HealthBookListCard({
  name,
  locationLabel,
  expiresOn,
  onOpen,
}: Props) {
  const { t, dateLocale } = useT();
  const expiry = expiresOn ? parseYmdLocal(expiresOn) : null;
  const days = expiry ? daysUntilExpiry(expiry) : null;
  const absDays = days === null ? 0 : Math.abs(days);
  const daysLabel =
    days === 0
      ? t("expiry.today")
      : absDays === 1
        ? t("expiry.day")
        : t("expiry.days");

  return (
    <article className="flex w-full touch-manipulation select-none overflow-hidden rounded-xl border app-ticket-gradient [-webkit-touch-callout:none]">
      <div
        className={`w-1 shrink-0 self-stretch ${
          expiry ? expiryUrgencyStripeClass(expiry) : "bg-card-border"
        }`}
        aria-hidden
      />

      <button
        type="button"
        aria-label={name}
        className="flex min-w-0 flex-1 items-center gap-1.5 px-1 py-1 text-left"
        onClick={onOpen}
      >
        <span
          data-health-book-icon=""
          data-card-icon=""
          className={`card-icon-tile flex size-12 shrink-0 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-primary`}
          aria-hidden
        >
          <HubHealthBooksIcon />
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p
            title={name}
            className="line-clamp-2 break-words text-sm font-semibold leading-tight text-foreground"
          >
            {name}
          </p>
          <p
            title={locationLabel}
            className="mt-0.5 block truncate whitespace-nowrap text-[10px] leading-tight text-muted"
          >
            {locationLabel}
          </p>
          {expiry ? (
            <p className="whitespace-nowrap text-[12px] leading-tight text-primary">
              <span className="text-[10px] font-semibold text-primary/80">
                {t("expiry.validUntil")}
              </span>{" "}
              <span className="font-bold tabular-nums text-primary">
                {formatLocaleDay(expiresOn!, dateLocale)}
              </span>
            </p>
          ) : (
            <p className="text-[12px] leading-tight text-muted">
              {t("healthBooks.noDate")}
            </p>
          )}
        </div>

        <div
          className={`flex h-[2.375rem] w-9 shrink-0 flex-col items-center justify-center rounded-md border px-0.5 py-0.5 text-center ${
            expiry
              ? expiryUrgencyBadgeClass(expiry)
              : "border-zinc-300/70 bg-transparent text-muted"
          }`}
        >
          {days === null ? (
            <p className="text-[10px] font-bold leading-tight">-</p>
          ) : days === 0 ? (
            <p className="text-[10px] font-bold leading-tight">{daysLabel}</p>
          ) : (
            <>
              <p className="text-base font-bold leading-none tabular-nums">
                {days}
              </p>
              <p className="max-w-full truncate text-[10px] font-semibold leading-none">
                {daysLabel}
              </p>
            </>
          )}
        </div>
      </button>
    </article>
  );
}
