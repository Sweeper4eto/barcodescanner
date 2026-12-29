"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronBackIcon,
  ChevronRightIcon,
  SaveDiskIcon,
} from "@/components/app-nav-icons";
import { CameraCapture } from "@/components/camera-capture";
import { DayCalendarPicker } from "@/components/day-calendar-picker";
import { ExpirySelectionFooter } from "@/components/expiry-selection-chrome";
import { IncomingDocumentSheet } from "@/components/incoming-document-sheet";
import { IncomingListCard } from "@/components/incoming-list-card";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { SearchField } from "@/components/search-field";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import { replaceApp } from "@/lib/app-navigation";
import { isStoreManagerLike } from "@/lib/client-roles";
import {
  appButtonNeutral,
  appButtonNeutralFull,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
  appSearchInput,
} from "@/lib/app-ui";
import { downloadIncomingDocuments } from "@/lib/incoming-document-download";
import type { IncomingDocumentListItem } from "@/lib/incoming-shared";
import { incomingCalendarYmd } from "@/lib/incoming-shared";

type ListResponse = {
  todayYmd: string;
  date: string | null;
  documents: IncomingDocumentListItem[];
  error?: string;
};

function parseYmdLocal(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

function toYmdLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function weekDaysFromYmd(ymd: string): { ymd: string; date: Date }[] {
  const base = parseYmdLocal(ymd);
  const day = (base.getDay() + 6) % 7;
  const monday = new Date(base);
  monday.setDate(base.getDate() - day);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    return { ymd: toYmdLocal(date), date };
  });
}

function shiftYmd(ymd: string, days: number): string {
  const date = parseYmdLocal(ymd);
  date.setDate(date.getDate() + days);
  return toYmdLocal(date);
}

function formatWeekRange(startYmd: string, endYmd: string): string {
  const [sy, sm, sd] = startYmd.split("-");
  const [, em, ed] = endYmd.split("-");
  const startLabel = sy === endYmd.slice(0, 4) ? `${sd}.${sm}` : `${sd}.${sm}.${sy}`;
  return `${startLabel} – ${ed}.${em}.${endYmd.slice(0, 4)}`;
}

export default function IncomingPage() {
  const { t, dateLocale } = useT();
  const { ready: sessionReady, homeUser, user } = useAppSession();
  const { storeId, ready: storeReady } = useAppStoreId();
  const canDeleteIncoming = isStoreManagerLike(user?.clientRole);
  const [todayYmd, setTodayYmd] = useState(() => incomingCalendarYmd());
  const [selectedYmd, setSelectedYmd] = useState(() => incomingCalendarYmd());
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [documents, setDocuments] = useState<IncomingDocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, true>>({});
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadPreview, setDownloadPreview] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [downloadSaved, setDownloadSaved] = useState(false);

  const searching = Boolean(debouncedSearch.trim());
  const selectedCount = Object.keys(selectedIds).length;

  useEffect(() => {
    if (!sessionReady) return;
    if (homeUser) replaceApp("/app");
  }, [sessionReady, homeUser]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    if (!storeId) {
      setDocuments([]);
      setLoading(false);
      setError(t("errors.missingStoreId"));
      return;
    }
    if (!opts?.silent) setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ storeId });
      if (debouncedSearch) params.set("q", debouncedSearch);
      else params.set("date", selectedYmd);
      const res = await fetch(`/api/incoming?${params.toString()}`, {
        credentials: "same-origin",
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as ListResponse;
      if (!res.ok) {
        setError(data.error || t("incoming.loadFailed"));
        setDocuments([]);
        if (res.status === 403) replaceApp("/app");
        return;
      }
      setTodayYmd(data.todayYmd || incomingCalendarYmd());
      setDocuments(data.documents ?? []);
    } catch {
      setError(t("incoming.loadFailed"));
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedYmd, storeId, t]);

  useEffect(() => {
    if (!sessionReady || !storeReady) return;
    void load();
  }, [load, sessionReady, storeReady]);

  const week = weekDaysFromYmd(selectedYmd);

  function exitSelectionMode() {
    setSelectionMode(false);
    setSelectedIds({});
    setBulkConfirmOpen(false);
    setDownloadSaved(false);
  }

  function closeDownloadPreview() {
    setDownloadPreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }

  async function downloadSelected() {
    if (selectedCount === 0 || downloading) return;
    setDownloading(true);
    setError(null);
    setDownloadSaved(false);
    try {
      const selected = documents.filter((doc) => selectedIds[doc.id]);
      const result = await downloadIncomingDocuments(selected);
      if (result.status === "failed") {
        setError(t("incoming.downloadFailed"));
        return;
      }
      if (result.status === "preview") {
        setDownloadPreview(result);
        return;
      }
      setDownloadSaved(true);
    } catch {
      setError(t("incoming.downloadFailed"));
    } finally {
      setDownloading(false);
    }
  }

  function onDiskClick() {
    if (!selectionMode) {
      setSelectionMode(true);
      return;
    }
    void downloadSelected();
  }

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = { ...current };
      if (next[id]) delete next[id];
      else next[id] = true;
      return next;
    });
  }

  async function addPages(pages: Array<{ dataUrl: string; label?: string }>) {
    if (!storeId || savingAdd) return;
    setSavingAdd(true);
    setAddError(null);
    try {
      const res = await fetch("/api/incoming", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          date: selectedYmd,
          pages: pages.map((page) => ({
            dataUrl: page.dataUrl,
            label: page.label ?? null,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        documents?: IncomingDocumentListItem[];
        error?: string;
      };
      if (!res.ok || !data.documents?.length) {
        setAddError(data.error || t("incoming.addFailed"));
        return;
      }
      setAdding(false);
      await load();
      setOpenId(data.documents[0]!.id);
    } catch {
      setAddError(t("incoming.addFailed"));
    } finally {
      setSavingAdd(false);
    }
  }

  async function deleteSelected() {
    if (!canDeleteIncoming || !storeId || selectedCount === 0 || bulkDeleting) {
      return;
    }
    setBulkDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/incoming", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          ids: Object.keys(selectedIds),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || t("incoming.deleteFailed"));
        return;
      }
      exitSelectionMode();
      if (openId && selectedIds[openId]) setOpenId(null);
      await load({ silent: true });
    } catch {
      setError(t("incoming.deleteFailed"));
    } finally {
      setBulkDeleting(false);
    }
  }

  return (
    <div className={`relative ${appPageShell} ${appListInset} pb-24 pt-1`}>
      <div className={appPageTopGlowClass} aria-hidden />
      <MobilePageHeader className="mb-2" />
      <h1 className="text-2xl font-semibold text-foreground">
        {selectionMode
          ? t("incoming.selectedCount", { count: selectedCount })
          : t("incoming.title")}
      </h1>
      <p className="mt-0.5 text-sm capitalize text-muted">
        {parseYmdLocal(selectedYmd).toLocaleDateString(dateLocale, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-end gap-2">
          <DayCalendarPicker
            value={selectedYmd}
            onChange={setSelectedYmd}
            highlightWeekOf={selectedYmd}
            ariaLabel={t("incoming.pickDay")}
          />
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground disabled:opacity-50"
            aria-label={
              selectionMode
                ? t("incoming.downloadSelected")
                : t("incoming.selectToDownload")
            }
            title={
              selectionMode
                ? t("incoming.downloadSelected")
                : t("incoming.selectToDownload")
            }
            disabled={
              downloading ||
              loading ||
              (selectionMode ? selectedCount === 0 : documents.length === 0)
            }
            onClick={onDiskClick}
          >
            <SaveDiskIcon className="size-4" />
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground"
            aria-label={t("incoming.weekPrev")}
            onClick={() => setSelectedYmd(shiftYmd(selectedYmd, -7))}
          >
            <ChevronBackIcon className="size-4" />
          </button>
          <p className="min-w-0 flex-1 truncate whitespace-nowrap text-center text-xs font-semibold text-foreground">
            {formatWeekRange(week[0]!.ymd, week[6]!.ymd)}
          </p>
          <button
            type="button"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground"
            aria-label={t("incoming.weekNext")}
            onClick={() => setSelectedYmd(shiftYmd(selectedYmd, 7))}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {week.map((day) => {
          const selected = day.ymd === selectedYmd;
          const isToday = day.ymd === todayYmd;
          return (
            <button
              key={day.ymd}
              type="button"
              onClick={() => setSelectedYmd(day.ymd)}
              className={`rounded-xl border px-0.5 py-1.5 text-center ${
                selected
                  ? "border-primary bg-selected text-primary"
                  : "border-card-border text-foreground"
              }`}
            >
              <span className="block text-[10px] font-semibold uppercase text-muted">
                {day.date.toLocaleDateString(dateLocale, { weekday: "short" })}
              </span>
              <span
                className={`mt-0.5 block text-sm font-semibold tabular-nums ${
                  isToday && !selected ? "text-primary" : ""
                }`}
              >
                {day.date.getDate()}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("incoming.searchPlaceholder")}
          aria-label={t("incoming.searchPlaceholder")}
          inputClassName={appSearchInput}
        />
      </div>

      {!selectionMode ? (
        <button
          type="button"
          className={`mt-3 ${appButtonPrimaryFull}`}
          onClick={() => {
            setAddError(null);
            setAdding(true);
          }}
        >
          {t("incoming.addDocument")}
        </button>
      ) : null}

      {loading ? <LoadingSpinnerPage /> : null}
      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {downloadSaved ? (
        <p className="mt-4 text-sm text-muted" role="status">
          {t("incoming.downloadSaved")}
        </p>
      ) : null}
      {!loading && !error && documents.length === 0 ? (
        <p className="mt-4 text-sm text-muted">
          {searching ? t("incoming.searchEmpty") : t("incoming.empty")}
        </p>
      ) : null}
      <ul className="mt-4 space-y-1.5 select-none [-webkit-touch-callout:none]">
        {documents.map((doc) => (
          <li key={doc.id}>
            <IncomingListCard
              doc={doc}
              showJournalDay={searching}
              selectionMode={selectionMode}
              selected={Boolean(selectedIds[doc.id])}
              onOpen={() => setOpenId(doc.id)}
              onLongPressSelect={() => {
                setSelectionMode(true);
                setSelectedIds({ [doc.id]: true });
              }}
              onToggleSelected={() => toggleSelected(doc.id)}
            />
          </li>
        ))}
      </ul>

      {selectionMode ? <div className="h-16 shrink-0" aria-hidden /> : null}

      {openId && storeId ? (
        <IncomingDocumentSheet
          documentId={openId}
          storeId={storeId}
          onClose={() => setOpenId(null)}
          onSaved={() => void load({ silent: true })}
          onDeleted={() => {
            setOpenId(null);
            void load({ silent: true });
          }}
        />
      ) : null}

      {adding ? (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-background">
          <div className={`mx-auto w-full ${appContentMaxW} px-4 pb-6 pt-1`}>
            <MobilePageHeader
              title={t("incoming.addDocument")}
              onBack={() => {
                if (!savingAdd) setAdding(false);
              }}
            />
            {addError ? (
              <p className="mb-3 text-sm text-danger" role="alert">
                {addError}
              </p>
            ) : null}
            {savingAdd ? (
              <LoadingSpinnerPage />
            ) : (
              <CameraCapture
                variant="document"
                autoStart
                allowFileUpload
                allowMultipleFiles
                showViewfinder
                onCapture={(dataUrl) => {
                  void addPages([{ dataUrl }]);
                }}
                onMultipleCapture={(pagesBatch) => {
                  void addPages(
                    pagesBatch.map((page) => ({
                      dataUrl: page.dataUrl,
                      label: page.name,
                    })),
                  );
                }}
                onCancel={() => setAdding(false)}
              />
            )}
          </div>
        </div>
      ) : null}

      {canDeleteIncoming && selectionMode ? (
        <ExpirySelectionFooter
          selectedCount={selectedCount}
          busy={bulkDeleting}
          onCancel={exitSelectionMode}
          onRemove={() => setBulkConfirmOpen(true)}
        />
      ) : null}

      {!canDeleteIncoming && selectionMode ? (
        <div
          className={`fixed inset-x-0 z-50 mx-auto w-full ${appContentMaxW} border-t border-card-border bg-background/95 px-3 pb-2 pt-2 backdrop-blur-sm supports-[backdrop-filter]:bg-background/90`}
          style={{
            bottom:
              "calc(var(--app-bottom-nav-height) + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <button
            type="button"
            className={appButtonNeutralFull}
            onClick={exitSelectionMode}
            disabled={downloading}
          >
            {t("common.cancel")}
          </button>
        </div>
      ) : null}

      {downloadPreview ? (
        <div
          className={`fixed inset-0 z-[70] mx-auto flex w-full ${appContentMaxW} flex-col bg-background`}
        >
          <div className="min-h-0 flex-1 overflow-auto px-3 pt-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={downloadPreview.url} alt="" className="w-full" />
            <p className="mt-3 text-sm text-muted">
              {t("incoming.downloadSaveHint")}
            </p>
          </div>
          <div
            className={`${appFooterButtonGrid} border-t border-card-border px-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-2`}
          >
            <button
              type="button"
              className={appButtonNeutral}
              onClick={closeDownloadPreview}
            >
              {t("incoming.downloadClose")}
            </button>
            <a
              href={downloadPreview.url}
              download={downloadPreview.filename}
              className={appButtonPrimaryFull}
            >
              {t("incoming.downloadSavePhotos")}
            </a>
          </div>
        </div>
      ) : null}

      {canDeleteIncoming && bulkConfirmOpen ? (
        <RemoveConfirmDialog
          title={t("incoming.bulkRemoveTitle")}
          message={t("incoming.bulkRemoveMessage")}
          itemLabel={t("incoming.bulkRemoveItems", { count: selectedCount })}
          cancelLabel={t("common.cancel")}
          removeLabel={t("common.delete")}
          busy={bulkDeleting}
          onCancel={() => setBulkConfirmOpen(false)}
          onConfirm={() => void deleteSelected()}
        />
      ) : null}
    </div>
  );
}
