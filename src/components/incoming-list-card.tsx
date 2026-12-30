"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { HubIncomingIcon } from "@/components/home-hub-icons";
import { useT } from "@/components/i18n-provider";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import { formatLocaleDay, formatLocaleTime } from "@/lib/expiry";
import {
  incomingCalendarYmd,
  type IncomingDocumentListItem,
} from "@/lib/incoming-shared";

const LONG_PRESS_MS = 450;

type Props = {
  doc: IncomingDocumentListItem;
  showJournalDay?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onOpen: () => void;
  onLongPressSelect?: () => void;
  onToggleSelected?: () => void;
};

export function IncomingListCard({
  doc,
  showJournalDay = false,
  selectionMode = false,
  selected = false,
  onOpen,
  onLongPressSelect,
  onToggleSelected,
}: Props) {
  const { t, dateLocale } = useT();
  const [brokenImage, setBrokenImage] = useState(false);
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const title = doc.supplierName || doc.fileLabel || t("incoming.title");
  const showPhoto = doc.fileMime.startsWith("image/") && !brokenImage;

  useEffect(() => {
    setBrokenImage(false);
  }, [doc.filePath, doc.fileMime]);
  const addedBy = t("incoming.addedBy", {
    name: doc.addedByName || t("incoming.unknownUser"),
  });

  function clearLongPress() {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }

  function handlePointerDown(event: ReactPointerEvent) {
    if (selectionMode || !onLongPressSelect) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    longPressTriggered.current = false;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      longPressTimer.current = null;
      window.getSelection()?.removeAllRanges();
      onLongPressSelect();
    }, LONG_PRESS_MS);
  }

  function handlePointerMove(event: ReactPointerEvent) {
    if (!pointerStart.current || longPressTimer.current === null) return;
    const dx = Math.abs(event.clientX - pointerStart.current.x);
    const dy = Math.abs(event.clientY - pointerStart.current.y);
    if (dx > 10 || dy > 10) clearLongPress();
  }

  function handlePointerEnd() {
    clearLongPress();
    pointerStart.current = null;
  }

  function handleClick() {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    if (selectionMode) {
      onToggleSelected?.();
      return;
    }
    onOpen();
  }

  return (
    <article
      className={`flex w-full touch-manipulation select-none overflow-hidden rounded-xl border transition-colors [-webkit-touch-callout:none] ${
        selected
          ? "border-primary bg-selected ring-1 ring-primary/50"
          : "app-ticket-gradient"
      }`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onPointerLeave={handlePointerEnd}
      onContextMenu={(event) => {
        if (onLongPressSelect) event.preventDefault();
      }}
    >
      <div className="w-1 shrink-0 self-stretch bg-primary/70" aria-hidden />
      <button
        type="button"
        className="flex min-w-0 flex-1 items-center gap-1.5 px-1 py-1 text-left"
        aria-pressed={selectionMode ? selected : undefined}
        onClick={handleClick}
      >
        {showPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={doc.filePath}
            alt=""
            className="size-12 shrink-0 rounded-lg object-cover"
            onError={() => setBrokenImage(true)}
          />
        ) : (
          <span
            data-card-icon=""
            className={`card-icon-tile flex size-12 shrink-0 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-primary`}
            title={t("incoming.fileFallback")}
          >
            <HubIncomingIcon />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold leading-tight text-foreground">
            {title}
          </span>
          <span className="mt-0.5 block text-sm font-semibold tabular-nums leading-tight text-primary">
            {showJournalDay &&
            doc.journalYmd !== incomingCalendarYmd(new Date(doc.uploadedAt)) ? (
              <>
                {formatLocaleDay(doc.journalYmd, dateLocale)}
                {" · "}
              </>
            ) : null}
            {formatLocaleDay(doc.uploadedAt, dateLocale)}
            {" · "}
            {formatLocaleTime(doc.uploadedAt, dateLocale)}
          </span>
          <span className="mt-0.5 block truncate text-sm font-semibold leading-tight text-foreground">
            {addedBy}
          </span>
        </span>
      </button>
    </article>
  );
}
