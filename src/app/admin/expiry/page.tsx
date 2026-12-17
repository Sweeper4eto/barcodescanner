"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { DangerRemoveButton } from "@/components/danger-remove-button";
import {
  DEFAULT_DISCOUNT_PERCENT,
  DiscountPercentPicker,
} from "@/components/discount-percent-picker";
import {
  ExpiryEntryDetailSheet,
  type ExpiryDetailEntry,
} from "@/components/expiry-entry-detail-sheet";
import { ExpiryListCard } from "@/components/expiry-list-card";
import { ExpiryPeriodFilter } from "@/components/expiry-period-filter";
import { LoadingSpinnerBlock } from "@/components/loading-spinner";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { SearchField } from "@/components/search-field";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import { appFooterButtonGrid } from "@/lib/app-ui";
import {
  type ExpiryPeriod,
  DEFAULT_EXPIRY_PERIOD,
  expiryPeriodToApiParam,
} from "@/lib/expiry-period";
import { resolveEntryImagePath } from "@/lib/inventory-entry-display";

const PAGE_SIZE = 40;
const ADMIN_INVENTORY_API = "/api/admin/inventory";

type Entry = {
  id: string;
  barcode: string;
  articul: string | null;
  lot?: string | null;
  imagePath: string | null;
  quantity: number;
  enteredAt: string;
  expiryDate: string;
  priceReducedAt: string | null;
  priceDiscountPercent: number | null;
  product: { id: string; name: string; imagePath: string | null };
};

type StoreInfo = {
  id: string;
  name: string;
  active: boolean;
  client: { id: string; name: string } | null;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

function toDetailEntry(entry: Entry): ExpiryDetailEntry {
  return {
    id: entry.id,
    barcode: entry.barcode,
    articul: entry.articul,
    lot: entry.lot ?? null,
    imagePath: entry.imagePath,
    quantity: entry.quantity,
    expiryDate: entry.expiryDate,
    enteredAt: entry.enteredAt,
    priceReducedAt: entry.priceReducedAt,
    priceDiscountPercent: entry.priceDiscountPercent,
    product: entry.product,
  };
}

function AdminExpiryContent() {
  const { t } = useT();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const searchParams = useSearchParams();
  const storeId = searchParams.get("storeId") ?? "";
  const [store, setStore] = useState<StoreInfo | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<ExpiryPeriod>(DEFAULT_EXPIRY_PERIOD);
  const [loading, setLoading] = useState(() => Boolean(storeId));
  const [error, setError] = useState("");
  const [detailEntry, setDetailEntry] = useState<ExpiryDetailEntry | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [writeOffQty, setWriteOffQty] = useState(1);
  const [writeOffMode, setWriteOffMode] = useState(false);
  const [priceReduceConfirmId, setPriceReduceConfirmId] = useState<string | null>(
    null,
  );
  const [discountPercent, setDiscountPercent] = useState(DEFAULT_DISCOUNT_PERCENT);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const loadingMoreRef = useRef(false);
  const fetchGenerationRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadEntries = useCallback(
    async (nextPage: number, replace: boolean) => {
      if (!storeId) return;
      const generation = ++fetchGenerationRef.current;
      if (replace) setLoading(true);
      else loadingMoreRef.current = true;
      setError("");

      try {
        const params = new URLSearchParams({
          storeId,
          page: String(nextPage),
          limit: String(PAGE_SIZE),
          withinDays: expiryPeriodToApiParam(period),
        });
        if (debouncedSearch) params.set("q", debouncedSearch);

        const response = await fetch(`${ADMIN_INVENTORY_API}?${params}`);
        const data = await response.json().catch(() => null);
        if (generation !== fetchGenerationRef.current) return;

        if (!response.ok) {
          setError(data?.error ?? t("errors.pageLoadFailed"));
          if (replace) {
            setEntries([]);
            setStore(null);
          }
          return;
        }

        const nextEntries = (data.entries ?? []) as Entry[];
        setStore((data.store as StoreInfo | undefined) ?? null);
        setPagination(
          data.pagination ?? {
            page: nextPage,
            limit: PAGE_SIZE,
            total: nextEntries.length,
            totalPages: 1,
          },
        );
        setEntries((current) =>
          replace ? nextEntries : [...current, ...nextEntries],
        );
        setPage(nextPage);
      } finally {
        if (generation === fetchGenerationRef.current) {
          setLoading(false);
          loadingMoreRef.current = false;
        }
      }
    },
    [storeId, period, debouncedSearch, t],
  );

  useEffect(() => {
    void loadEntries(1, true);
  }, [loadEntries]);

  useEffect(() => {
    const node = loadMoreRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((observed) => {
      if (!observed[0]?.isIntersecting) return;
      if (loading || loadingMoreRef.current) return;
      if (page >= pagination.totalPages) return;
      void loadEntries(page + 1, false);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [loadEntries, loading, page, pagination.totalPages]);

  function handleEntryUpdated(
    updated: ExpiryDetailEntry,
    meta?: { merged?: boolean; removedId?: string },
  ) {
    setDetailEntry((current) => (current?.id === updated.id ? updated : current));
    setEntries((current) => {
      let next = current;

      if (meta?.removedId) {
        next = next.filter((entry) => entry.id !== meta.removedId);
      } else {
        next = next.map((entry) => {
          if (entry.id === updated.id) {
            return {
              ...entry,
              barcode: updated.barcode,
              articul: updated.articul ?? null,
              lot: updated.lot ?? null,
              imagePath: updated.imagePath ?? null,
              quantity: updated.quantity,
              expiryDate: updated.expiryDate,
              priceReducedAt: updated.priceReducedAt,
              priceDiscountPercent: updated.priceDiscountPercent ?? null,
              product: updated.product,
            };
          }
          if (entry.product.id === updated.product.id) {
            return { ...entry, product: updated.product };
          }
          return entry;
        });
      }

      const hasUpdated = next.some((entry) => entry.id === updated.id);
      if (!hasUpdated) {
        next = [
          ...next,
          {
            id: updated.id,
            barcode: updated.barcode,
            articul: updated.articul ?? null,
            lot: updated.lot ?? null,
            imagePath: updated.imagePath ?? null,
            quantity: updated.quantity,
            enteredAt: updated.enteredAt ?? new Date().toISOString(),
            expiryDate: updated.expiryDate,
            priceReducedAt: updated.priceReducedAt,
            priceDiscountPercent: updated.priceDiscountPercent ?? null,
            product: updated.product,
          },
        ];
      }

      return [...next].sort(
        (a, b) =>
          new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
      );
    });
  }

  async function removeEntry(entryId: string, writeOffQuantity: number) {
    try {
      const response = await fetch(ADMIN_INVENTORY_API, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, storeId, writeOffQuantity }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? t("errors.networkError"));
        return;
      }
      setConfirmId(null);
      setDetailEntry((current) => (current?.id === entryId ? null : current));
      setEntries((current) => current.filter((entry) => entry.id !== entryId));
      setPagination((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
      }));
    } catch {
      setError(t("errors.networkError"));
    }
  }

  async function reducePriceEntry(entryId: string, percent: number) {
    try {
      const response = await fetch(ADMIN_INVENTORY_API, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId,
          storeId,
          priceReduced: true,
          priceDiscountPercent: percent,
        }),
      });
      const data = (await response.json()) as {
        entry?: ExpiryDetailEntry;
        error?: string;
      };
      if (!response.ok || !data.entry) {
        setError(data.error ?? t("errors.networkError"));
        return;
      }
      setPriceReduceConfirmId(null);
      setDiscountPercent(DEFAULT_DISCOUNT_PERCENT);
      handleEntryUpdated(data.entry);
    } catch {
      setError(t("errors.networkError"));
    }
  }

  async function clearDiscountEntry(entryId: string) {
    try {
      const response = await fetch(ADMIN_INVENTORY_API, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId,
          storeId,
          priceReduced: false,
        }),
      });
      const data = (await response.json()) as {
        entry?: ExpiryDetailEntry;
        error?: string;
      };
      if (!response.ok || !data.entry) {
        setError(data.error ?? t("errors.networkError"));
        return;
      }
      setPriceReduceConfirmId(null);
      setDiscountPercent(DEFAULT_DISCOUNT_PERCENT);
      handleEntryUpdated(data.entry);
    } catch {
      setError(t("errors.networkError"));
    }
  }

  const isSearching = debouncedSearch.length > 0;
  const title = store
    ? t("admin.storeExpiryTitle", { name: store.name })
    : t("admin.storeExpiry");
  const confirmEntry = confirmId
    ? (entries.find((entry) => entry.id === confirmId) ?? null)
    : null;
  const priceReduceEntry = priceReduceConfirmId
    ? (entries.find((entry) => entry.id === priceReduceConfirmId) ?? null)
    : null;
  const isEditingDiscount = Boolean(priceReduceEntry?.priceReducedAt);

  return (
    <div className="mx-auto min-h-full w-full max-w-3xl px-4 py-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/admin"
            className="text-sm font-medium text-accent hover:underline"
          >
            {t("admin.backToPanel")}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-foreground">{title}</h1>
          {store?.client ? (
            <p className="mt-1 text-sm text-muted">
              {t("admin.clientRow", { name: store.client.name })}
            </p>
          ) : null}
        </div>
      </div>

      {!storeId ? (
        <p className="rounded-xl bg-transparent p-4 text-sm text-muted">
          {t("admin.selectStoreForExpiry")}
        </p>
      ) : (
        <div className="space-y-3">
          <ExpiryPeriodFilter
            value={period}
            onChange={(next) => {
              setPeriod(next);
              setPage(1);
            }}
          />
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder={t("expiry.searchPlaceholder")}
            aria-label={t("expiry.searchPlaceholder")}
            inputClassName="h-10 rounded-xl border border-input-border bg-input px-3 text-base text-foreground"
          />
          {error ? <p className="text-sm text-error">{error}</p> : null}
          <p className="text-xs text-muted">
            {pagination.total} {t("admin.storeExpiryCountUnit")}
          </p>

          <div className="space-y-1">
            {loading && page === 1 && entries.length === 0 ? (
              isSearching ? (
                <p className="rounded-xl bg-transparent p-4 text-center text-sm text-muted">
                  {t("expiry.searching")}
                </p>
              ) : (
                <LoadingSpinnerBlock wrapperClassName="flex justify-center rounded-xl bg-transparent p-4" />
              )
            ) : null}
            {!loading && entries.length === 0 ? (
              <p className="rounded-xl bg-transparent p-4 text-sm text-muted">
                {isSearching ? t("expiry.noResults") : t("expiry.empty")}
              </p>
            ) : null}
            {entries.map((entry) => (
              <ExpiryListCard
                key={entry.id}
                mode="full"
                name={entry.product.name.trim() || t("common.noName")}
                imagePath={resolveEntryImagePath(
                  entry.imagePath,
                  entry.product.imagePath,
                )}
                articul={entry.articul}
                expiryDate={entry.expiryDate}
                enteredAt={entry.enteredAt}
                quantity={entry.quantity}
                priceReduced={entry.priceReducedAt !== null}
                discountPercent={entry.priceDiscountPercent}
                onOpen={() => setDetailEntry(toDetailEntry(entry))}
                onRemove={() => {
                  setWriteOffQty(entry.quantity);
                  setWriteOffMode(false);
                  setConfirmId(entry.id);
                }}
                onReducePrice={() => {
                  setDiscountPercent(
                    entry.priceDiscountPercent ?? DEFAULT_DISCOUNT_PERCENT,
                  );
                  setPriceReduceConfirmId(entry.id);
                }}
              />
            ))}
            <div ref={loadMoreRef} className="h-4" aria-hidden />
          </div>
        </div>
      )}

      {detailEntry ? (
        <ExpiryEntryDetailSheet
          entry={detailEntry}
          storeId={storeId}
          patchUrl={ADMIN_INVENTORY_API}
          onClose={() => setDetailEntry(null)}
          onUpdated={handleEntryUpdated}
        />
      ) : null}

      {confirmId && confirmEntry ? (
        <RemoveConfirmDialog
          title={t("expiry.confirmTitle")}
          message={t("expiry.confirmMessage")}
          itemLabel={`${confirmEntry.product.name.trim() || t("common.noName")} (${confirmEntry.quantity} ${t("expiry.pieces")})`}
          cancelLabel={t("expiry.confirmCancel")}
          removeLabel={t("expiry.remove")}
          writeOff={{
            max: confirmEntry.quantity,
            value: writeOffQty,
            onChange: setWriteOffQty,
            mode: writeOffMode,
            onModeChange: setWriteOffMode,
            actionLabel: t("expiry.writeOffAction"),
            piecesLabel: t("expiry.pieces"),
          }}
          onCancel={() => setConfirmId(null)}
          onConfirm={() =>
            void removeEntry(confirmId, writeOffMode ? writeOffQty : 0)
          }
        />
      ) : null}

      {priceReduceConfirmId ? (
        <div
          className="fixed inset-x-0 z-[60] flex items-end justify-center bg-black/40"
          style={{ top: offsetTop, bottom: keyboardInset }}
        >
          <div className="w-full max-w-3xl px-3 pb-4">
            <div className="rounded-xl border border-card-border bg-background p-3">
              <p className="text-sm font-semibold">
                {isEditingDiscount
                  ? t("expiry.editDiscountTitle")
                  : t("expiry.reducePriceConfirmTitle")}
              </p>
              <p className="mt-1 text-xs text-muted">
                {isEditingDiscount
                  ? t("expiry.editDiscountMessage")
                  : t("expiry.reducePriceConfirmMessage")}
              </p>
              <div className="mt-3">
                <DiscountPercentPicker
                  value={discountPercent}
                  onChange={setDiscountPercent}
                />
              </div>
              {isEditingDiscount ? (
                <DangerRemoveButton
                  className="mt-3"
                  onClick={() => void clearDiscountEntry(priceReduceConfirmId)}
                >
                  {t("expiry.removeDiscount")}
                </DangerRemoveButton>
              ) : null}
              <div className={`mt-3 ${appFooterButtonGrid}`}>
                <CancelButton
                  fullWidth={false}
                  onClick={() => {
                    setPriceReduceConfirmId(null);
                    setDiscountPercent(DEFAULT_DISCOUNT_PERCENT);
                  }}
                >
                  {t("expiry.confirmCancel")}
                </CancelButton>
                <ConfirmButton
                  fullWidth={false}
                  onClick={() =>
                    void reducePriceEntry(priceReduceConfirmId, discountPercent)
                  }
                >
                  {isEditingDiscount
                    ? t("expiry.saveDiscount")
                    : t("expiry.reducePrice")}
                </ConfirmButton>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminExpiryPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-6 text-sm text-muted">…</div>
      }
    >
      <AdminExpiryContent />
    </Suspense>
  );
}
