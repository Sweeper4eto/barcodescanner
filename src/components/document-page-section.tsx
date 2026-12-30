"use client";

import { CameraIcon } from "@/components/app-nav-icons";
import { HubDocumentIcon } from "@/components/home-hub-icons";
import { DocumentDraftListCard } from "@/components/document-draft-list-card";
import { LoadingSpinnerBlock } from "@/components/loading-spinner";
import { useT } from "@/components/i18n-provider";
import {
  type DocumentDraftItem,
  type DocumentPageDraft,
  draftMatchesSearch,
  draftMissingExpiry,
} from "@/lib/document-draft";
import { isImageDataUrl } from "@/lib/document-upload-types";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import { appButtonNeutral, appButtonPrimary } from "@/lib/app-ui";

type Props = {
  page: DocumentPageDraft;
  pageIndex: number;
  search: string;
  busy: boolean;
  selectionMode?: boolean;
  selectedIds?: Record<string, true>;
  onRetake: () => void;
  onSetDate: () => void;
  canSetDate: boolean;
  onRemoveNoExpiry: () => void;
  onOpenItem: (key: string) => void;
  onRemoveItem: (key: string) => void;
  onLongPressSelectItem?: (key: string) => void;
  onToggleSelectedItem?: (key: string) => void;
};

export function DocumentPageSection({
  page,
  pageIndex,
  search,
  busy,
  selectionMode = false,
  selectedIds = {},
  onRetake,
  onSetDate,
  canSetDate,
  onRemoveNoExpiry,
  onOpenItem,
  onRemoveItem,
  onLongPressSelectItem,
  onToggleSelectedItem,
}: Props) {
  const { t } = useT();
  const filtered = page.items.filter((item) => draftMatchesSearch(item, search));
  const processing = page.status === "processing";
  const noExpiryCount = page.items.filter((item) => draftMissingExpiry(item)).length;
  const title = t("addDocument.pageSectionTitle", {
    n: pageIndex + 1,
    count: page.items.length,
  });

  return (
    <section
      id={`doc-review-page-${page.id}`}
      className="overflow-hidden rounded-2xl border border-card-border scroll-mt-2"
    >
      <div className="flex items-center gap-2 border-b border-card-border px-2 py-2">
        {isImageDataUrl(page.imageDataUrl) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={page.imageDataUrl}
            alt=""
            className="size-12 shrink-0 rounded-lg border border-card-border object-cover"
          />
        ) : (
          <div
            data-card-icon=""
            className={`card-icon-tile flex size-12 shrink-0 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-primary`}
            title={t("addDocument.fileThumb")}
            aria-hidden
          >
            <HubDocumentIcon />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{title}</p>
          {page.label.trim() ? (
            <p className="truncate text-xs text-muted">{page.label}</p>
          ) : null}
        </div>
      </div>

      {!selectionMode ? (
        <div className="flex items-center gap-2 px-2 py-2">
          <button
            type="button"
            disabled={busy || processing}
            onClick={onRetake}
            className={`${appButtonPrimary} min-w-0 flex-1`}
          >
            <CameraIcon className="size-4 shrink-0" />
            <span className="truncate">{t("addDocument.retakePage")}</span>
          </button>
          <button
            type="button"
            disabled={busy || processing || !canSetDate}
            onClick={onSetDate}
            title={t("addDocument.bulkSetDateHint")}
            className={`${appButtonNeutral} min-w-0 flex-1`}
          >
            <span className="truncate">{t("addDocument.bulkSetDate")}</span>
          </button>
          <button
            type="button"
            disabled={busy || processing || noExpiryCount === 0}
            onClick={onRemoveNoExpiry}
            title={t("addDocument.removeNoExpiryPageHint", { count: noExpiryCount })}
            aria-label={t("addDocument.removeNoExpiryPageHint", {
              count: noExpiryCount,
            })}
            className={`${appButtonPrimary} shrink-0 whitespace-nowrap`}
          >
            {t("addDocument.removeNoExpiry")}
            {noExpiryCount > 0 ? (
              <span className="tabular-nums">({noExpiryCount})</span>
            ) : null}
          </button>
        </div>
      ) : null}

      {page.error ? (
        <p className="px-2 pb-2 text-sm text-error">{page.error}</p>
      ) : null}

      {processing ? (
        <div className="px-2 pb-3">
          <LoadingSpinnerBlock wrapperClassName="flex justify-center py-4" />
          <p className="text-center text-sm text-muted">
            {t("addDocument.processingPage")}
          </p>
        </div>
      ) : (
        <div className="space-y-1.5 px-1.5 pb-2">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted">
              {page.items.length === 0
                ? t("addDocument.emptyPageReview")
                : t("addDocument.noResults")}
            </p>
          ) : (
            filtered.map((item: DocumentDraftItem) => (
              <DocumentDraftListCard
                key={item.key}
                item={item}
                selectionMode={selectionMode}
                selected={Boolean(selectedIds[item.key])}
                onOpen={() => onOpenItem(item.key)}
                onRemove={() => onRemoveItem(item.key)}
                onLongPressSelect={
                  onLongPressSelectItem
                    ? () => onLongPressSelectItem(item.key)
                    : undefined
                }
                onToggleSelected={
                  onToggleSelectedItem
                    ? () => onToggleSelectedItem(item.key)
                    : undefined
                }
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}
