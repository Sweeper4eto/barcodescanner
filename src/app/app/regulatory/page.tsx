"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { RegulatoryEntrySheet } from "@/components/regulatory-entry-sheet";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import { replaceApp } from "@/lib/app-navigation";
import { canViewRegulatoryPack } from "@/lib/client-roles";
import {
  currentRegulatoryMonth,
  shiftRegulatoryMonth,
  type RegulatoryEntryTarget,
  type RegulatoryPackDto,
} from "@/lib/regulatory-shared";
import {
  appButtonNeutral,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
} from "@/lib/app-ui";

function monthHeading(month: string, dateLocale: string): string {
  const date = new Date(`${month}-01T12:00:00`);
  if (Number.isNaN(date.getTime())) return month;
  return date.toLocaleDateString(dateLocale, {
    month: "long",
    year: "numeric",
  });
}

function Section({
  title,
  empty,
  children,
  hasRows,
}: {
  title: string;
  empty: string;
  children: ReactNode;
  hasRows: boolean;
}) {
  return (
    <section className="mb-4">
      <h2 className="mb-1.5 text-sm font-semibold text-foreground">{title}</h2>
      {hasRows ? (
        <ul className="space-y-1.5">{children}</ul>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </section>
  );
}

function Row({
  children,
  label,
  onOpen,
}: {
  children: ReactNode;
  label: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        aria-label={label}
        className="w-full rounded-xl border border-card-border px-2.5 py-2 text-left text-sm text-foreground"
        onClick={onOpen}
      >
        {children}
      </button>
    </li>
  );
}

export default function RegulatoryPage() {
  const { t, dateLocale } = useT();
  const { ready: sessionReady, homeUser, user } = useAppSession();
  const { storeId, ready: storeReady } = useAppStoreId();
  const [month, setMonth] = useState(currentRegulatoryMonth);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pack, setPack] = useState<RegulatoryPackDto | null>(null);
  const [openEntry, setOpenEntry] = useState<RegulatoryEntryTarget | null>(null);

  const allowed = canViewRegulatoryPack(user?.clientRole);

  useEffect(() => {
    if (!sessionReady) return;
    if (homeUser || (user && !allowed)) {
      replaceApp("/app");
    }
  }, [sessionReady, homeUser, user, allowed]);

  const load = useCallback(async () => {
    if (!storeId) {
      setPack(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/regulatory?storeId=${encodeURIComponent(storeId)}&month=${encodeURIComponent(month)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      if (res.status === 403 || res.status === 404) {
        replaceApp("/app");
        return;
      }
      const data = (await res.json().catch(() => null)) as
        | RegulatoryPackDto
        | { error?: string }
        | null;
      if (!res.ok || !data || !("month" in data)) {
        setError(t("regulatory.loadFailed"));
        setPack(null);
        return;
      }
      setPack(data);
    } catch {
      setError(t("regulatory.loadFailed"));
      setPack(null);
    } finally {
      setLoading(false);
    }
  }, [storeId, month, t]);

  useEffect(() => {
    if (!sessionReady || !storeReady || !allowed) return;
    void load();
  }, [sessionReady, storeReady, allowed, load]);

  if (!sessionReady || !storeReady || loading) {
    return <LoadingSpinnerPage fullScreen />;
  }

  if (homeUser || !allowed) {
    return <LoadingSpinnerPage fullScreen />;
  }

  return (
    <div className={`${appPageShell} relative ${appListInset} pb-24 pt-1`}>
      <div className={appPageTopGlowClass} aria-hidden />
      <MobilePageHeader className="mb-2" />

      <h1 className="mb-1 text-2xl font-semibold text-foreground">
        {t("regulatory.titlePage")}
      </h1>
      <p className="mb-3 text-sm text-muted">
        {pack?.storeName ?? t("regulatory.packHint")}
      </p>

      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          className={appButtonNeutral}
          onClick={() => setMonth((current) => shiftRegulatoryMonth(current, -1))}
        >
          {t("regulatory.prevMonth")}
        </button>
        <p className="min-w-0 flex-1 text-center text-sm font-semibold text-foreground">
          {monthHeading(month, dateLocale)}
        </p>
        <button
          type="button"
          className={appButtonNeutral}
          onClick={() => setMonth((current) => shiftRegulatoryMonth(current, 1))}
        >
          {t("regulatory.nextMonth")}
        </button>
      </div>

      {error ? (
        <p className="mb-3 rounded-2xl border border-danger-border bg-danger/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}

      {pack ? (
        <>
          <Section
            title={t("regulatory.temperatures")}
            empty={t("regulatory.emptySection")}
            hasRows={pack.temperatures.length > 0}
          >
            {pack.temperatures.map((row) => (
              <Row
                key={`${row.pointId}-${row.logDate}`}
                label={t("regulatory.openEntry", { name: row.title })}
                onOpen={() =>
                  setOpenEntry({
                    kind: "temperature",
                    id: row.pointId,
                    date: row.logDate,
                  })
                }
              >
                <span className="font-semibold">{row.title}</span>
                <span className="text-muted">
                  {" "}
                  {row.logDate}
                  {row.celsius == null ? "" : ` · ${row.celsius} °C`}
                </span>
              </Row>
            ))}
          </Section>

          <Section
            title={t("regulatory.tasks")}
            empty={t("regulatory.emptySection")}
            hasRows={pack.tasks.length > 0}
          >
            {pack.tasks.map((row) => (
              <Row
                key={`${row.taskId}-${row.dueDate}`}
                label={t("regulatory.openEntry", { name: row.title })}
                onOpen={() =>
                  setOpenEntry({
                    kind: "task",
                    id: row.taskId,
                    date: row.dueDate,
                  })
                }
              >
                <span className="font-semibold">{row.title}</span>
                <span className="text-muted"> {row.dueDate}</span>
              </Row>
            ))}
          </Section>

          <Section
            title={t("regulatory.writeOffs")}
            empty={t("regulatory.emptySection")}
            hasRows={pack.writeOffs.length > 0}
          >
            {pack.writeOffs.map((row) => (
              <Row
                key={row.id}
                label={t("regulatory.openEntry", { name: row.name })}
                onOpen={() => setOpenEntry({ kind: "writeOff", id: row.id })}
              >
                <span className="font-semibold">{row.name}</span>
                <span className="text-muted">
                  {" "}
                  {row.removedOn} · {row.quantity}
                </span>
              </Row>
            ))}
          </Section>

          <Section
            title={t("regulatory.incoming")}
            empty={t("regulatory.emptySection")}
            hasRows={pack.incoming.length > 0}
          >
            {pack.incoming.map((row) => {
              const name =
                row.supplierName?.trim() ||
                row.fileLabel?.trim() ||
                t("regulatory.incomingDoc");
              return (
                <Row
                  key={row.id}
                  label={t("regulatory.openEntry", { name })}
                  onOpen={() => setOpenEntry({ kind: "incoming", id: row.id })}
                >
                  <span className="font-semibold">{name}</span>
                  <span className="text-muted">
                    {" "}
                    {row.journalYmd}
                    {row.documentNumber ? ` · ${row.documentNumber}` : ""}
                  </span>
                </Row>
              );
            })}
          </Section>

          <Section
            title={t("regulatory.healthBooks")}
            empty={t("regulatory.emptyHealthBooks")}
            hasRows={pack.healthBooks.length > 0}
          >
            {pack.healthBooks.map((row) => (
              <Row
                key={row.id}
                label={t("regulatory.openEntry", { name: row.name })}
                onOpen={() => setOpenEntry({ kind: "healthBook", id: row.id })}
              >
                <span className="font-semibold">{row.name}</span>
                <span className="text-muted">
                  {" "}
                  {row.expiresOn ?? t("regulatory.noDate")}
                </span>
              </Row>
            ))}
          </Section>

          <Section
            title={t("regulatory.ddd")}
            empty={t("regulatory.emptySection")}
            hasRows={pack.ddd.length > 0}
          >
            {pack.ddd.map((row) => {
              const name = row.description.trim() || t("regulatory.dddVisit");
              return (
                <Row
                  key={row.id}
                  label={t("regulatory.openEntry", { name })}
                  onOpen={() => setOpenEntry({ kind: "ddd", id: row.id })}
                >
                  <span className="font-semibold">{name}</span>
                  <span className="text-muted">
                    {" "}
                    {row.treatedOn ?? t("regulatory.noDate")}
                    {row.status === "passed"
                      ? ` · ${t("regulatory.dddPassed")}`
                      : ` · ${t("regulatory.dddNext")}`}
                  </span>
                </Row>
              );
            })}
          </Section>
        </>
      ) : null}

      {openEntry && storeId ? (
        <RegulatoryEntrySheet
          storeId={storeId}
          target={openEntry}
          onClose={() => setOpenEntry(null)}
        />
      ) : null}
    </div>
  );
}
