"use client";

import {
  HubDddNextIcon,
  HubDddPassedIcon,
} from "@/components/home-hub-icons";
import { useT } from "@/components/i18n-provider";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import type { DddStatus } from "@/lib/ddd-shared";
import { formatLocaleDay } from "@/lib/expiry";

type Props = {
  status: DddStatus;
  description: string;
  treatedOn: string | null;
  photoCount: number;
  onOpen: () => void;
};

export function DddListCard({
  status,
  description,
  treatedOn,
  photoCount,
  onOpen,
}: Props) {
  const { t, dateLocale } = useT();
  const upcoming = status === "upcoming";
  const title =
    description.trim() ||
    (upcoming ? t("ddd.nextVisit") : t("ddd.passedVisit"));
  const statusLabel = upcoming ? t("ddd.statusNext") : t("ddd.statusPassed");

  return (
    <article className="flex w-full touch-manipulation select-none overflow-hidden rounded-xl border app-ticket-gradient [-webkit-touch-callout:none]">
      <div
        className={`w-1 shrink-0 self-stretch ${
          upcoming ? "bg-primary/70" : "bg-primary"
        }`}
        aria-hidden
      />

      <button
        type="button"
        aria-label={title}
        className="flex min-w-0 flex-1 items-center gap-1.5 px-1 py-1 text-left"
        onClick={onOpen}
      >
        <span
          data-ddd-icon={status}
          data-card-icon=""
          className={`card-icon-tile flex size-12 shrink-0 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-primary`}
          aria-hidden
        >
          {upcoming ? <HubDddNextIcon /> : <HubDddPassedIcon />}
        </span>
        <div className="min-w-0 flex-1 overflow-hidden">
          <p
            title={title}
            className="line-clamp-2 break-words text-sm font-semibold leading-tight text-foreground"
          >
            {title}
          </p>
          <p className="mt-0.5 text-[12px] leading-tight text-primary">
            {treatedOn ? (
              <span className="font-bold tabular-nums text-primary">
                {formatLocaleDay(treatedOn, dateLocale)}
              </span>
            ) : (
              <span className="text-muted">{t("ddd.noDate")}</span>
            )}
          </p>
          <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
            {photoCount === 1
              ? t("ddd.photoCountOne")
              : t("ddd.photoCount", { count: photoCount })}
          </p>
        </div>

        <div
          className={`flex h-[2.375rem] min-w-9 shrink-0 flex-col items-center justify-center rounded-md border px-1 py-0.5 text-center ${
            upcoming
              ? "border-primary/45 bg-transparent text-primary"
              : "border-primary/30 bg-transparent text-primary"
          }`}
        >
          <p className="max-w-[3.25rem] truncate text-[10px] font-bold leading-tight">
            {statusLabel}
          </p>
        </div>
      </button>
    </article>
  );
}
