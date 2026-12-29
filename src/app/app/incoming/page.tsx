"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronBackIcon,
  ChevronRightIcon,
} from "@/components/app-nav-icons";
import { CameraCapture } from "@/components/camera-capture";
import { DayCalendarPicker } from "@/components/day-calendar-picker";
import { IncomingDocumentSheet } from "@/components/incoming-document-sheet";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import { replaceApp } from "@/lib/app-navigation";
import {
  appButtonPrimaryFull,
  appContentMaxW,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
} from "@/lib/app-ui";
import { formatLocaleDay, formatLocaleTime } from "@/lib/expiry";
import type { IncomingDocumentListItem } from "@/lib/incoming-shared";
import { incomingCalendarYmd } from "@/lib/incoming-shared";

type ListResponse = {
  todayYmd: string;
  date: string;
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
  const { ready: sessionReady, homeUser } = useAppSession();
  const { storeId, ready: storeReady } = useAppStoreId();
  const [todayYmd, setTodayYmd] = useState(() => incomingCalendarYmd());
  const [selectedYmd, setSelectedYmd] = useState(() => incomingCalendarYmd());
  const [documents, setDocuments] = useState<IncomingDocumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);

  useEffect(() => {
    if (!sessionReady) return;
    if (homeUser) replaceApp("/app");
  }, [sessionReady, homeUser]);

  const load = useCallback(async () => {
    if (!storeId) {
      setDocuments([]);
      setLoading(false);
      setError(t("errors.missingStoreId"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/incoming?storeId=${encodeURIComponent(storeId)}&date=${encodeURIComponent(selectedYmd)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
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
  }, [selectedYmd, storeId, t]);

  useEffect(() => {
    if (!sessionReady || !storeReady) return;
    void load();
  }, [load, sessionReady, storeReady]);

  const week = weekDaysFromYmd(selectedYmd);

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

  return (
    <div className={`relative ${appPageShell} ${appListInset} pb-24 pt-1`}>
      <div className={appPageTopGlowClass} aria-hidden />
      <MobilePageHeader className="mb-2" />
      <h1 className="text-2xl font-semibold text-foreground">
        {t("incoming.title")}
      </h1>
      <p className="mt-0.5 text-sm capitalize text-muted">
        {parseYmdLocal(selectedYmd).toLocaleDateString(dateLocale, {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground"
          aria-label={t("incoming.weekPrev")}
          onClick={() => setSelectedYmd(shiftYmd(selectedYmd, -7))}
        >
          <ChevronBackIcon className="size-4" />
        </button>
        <DayCalendarPicker
          value={selectedYmd}
          onChange={setSelectedYmd}
          highlightWeekOf={selectedYmd}
          ariaLabel={t("incoming.pickDay")}
        />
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

      {loading ? <LoadingSpinnerPage /> : null}
      {error ? (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && documents.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{t("incoming.empty")}</p>
      ) : null}
      <ul className="mt-4 space-y-2">
        {documents.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => setOpenId(doc.id)}
              className="flex w-full items-center gap-3 rounded-2xl border border-card-border px-3 py-3 text-left"
            >
              {doc.fileMime.startsWith("image/") ? (
                <img
                  src={doc.filePath}
                  alt=""
                  className="size-14 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <span className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-card-border text-xs text-muted">
                  {t("incoming.fileFallback")}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {doc.supplierName || doc.fileLabel || t("incoming.title")}
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  {t("incoming.addedBy", {
                    name: doc.addedByName || t("incoming.unknownUser"),
                  })}
                  {" · "}
                  {formatLocaleDay(doc.uploadedAt, dateLocale)}
                  {" · "}
                  {formatLocaleTime(doc.uploadedAt, dateLocale)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {openId && storeId ? (
        <IncomingDocumentSheet
          documentId={openId}
          storeId={storeId}
          onClose={() => setOpenId(null)}
          onSaved={() => void load()}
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
    </div>
  );
}
