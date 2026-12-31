"use client";

import { useEffect, useState } from "react";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import { appButtonNeutralFull, appContentMaxW } from "@/lib/app-ui";
import { useBrowserBackStack } from "@/lib/browser-back";
import { formatLocaleDay, formatLocaleTime } from "@/lib/expiry";
import { incomingFilePreviewKind } from "@/lib/incoming-shared";
import type {
  RegulatoryEntryDetail,
  RegulatoryEntryTarget,
  RegulatoryPersonDto,
} from "@/lib/regulatory-shared";

type Props = {
  storeId: string;
  target: RegulatoryEntryTarget;
  onClose: () => void;
};

function personLabel(
  person: RegulatoryPersonDto | null,
  fallback: string,
): string {
  if (!person) return fallback;
  return person.displayName?.trim() || person.username;
}

function Field({
  label,
  value,
}: {
  label: string;
  value: string | number | null | undefined;
}) {
  if (value == null || value === "") return null;
  return (
    <div>
      <p className="text-sm font-semibold text-foreground">{label}</p>
      <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted">{value}</p>
    </div>
  );
}

function Photos({
  paths,
  label,
  onOpen,
}: {
  paths: string[];
  label: string;
  onOpen: (path: string) => void;
}) {
  if (paths.length === 0) return null;
  return (
    <div>
      <p className="mb-1.5 text-sm font-semibold text-foreground">{label}</p>
      <div className="flex flex-col gap-2">
        {paths.map((path) => (
          <button
            key={path}
            type="button"
            className="overflow-hidden rounded-xl border border-card-border"
            onClick={() => onOpen(path)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={path} alt="" className="w-full object-contain" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function RegulatoryEntrySheet({ storeId, target, onClose }: Props) {
  const { t, dateLocale } = useT();
  const { offsetTop } = useViewportInsets();
  const [detail, setDetail] = useState<RegulatoryEntryDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  useBrowserBackStack([
    { id: "regulatory-photo", open: Boolean(photo), close: () => setPhoto(null) },
    { id: "regulatory-entry", open: true, close: onClose },
  ]);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setError(null);
    const params = new URLSearchParams({
      storeId,
      kind: target.kind,
      id: target.id,
    });
    if (target.date) params.set("date", target.date);
    void (async () => {
      try {
        const res = await fetch(`/api/regulatory/entry?${params.toString()}`, {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as
          | RegulatoryEntryDetail
          | { error?: string }
          | null;
        if (cancelled) return;
        if (!res.ok || !data || !("kind" in data)) {
          setError(t("regulatory.detailLoadFailed"));
          return;
        }
        setDetail(data);
      } catch {
        if (!cancelled) setError(t("regulatory.detailLoadFailed"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeId, target.kind, target.id, target.date, t]);

  const unknown = t("incoming.unknownUser");

  function temperatureKindLabel(kind: string): string {
    if (kind === "chilled_display") return t("temperature.kindChilledDisplay");
    if (kind === "hot_display") return t("temperature.kindHotDisplay");
    if (kind === "fridge") return t("temperature.kindFridge");
    if (kind === "freezer") return t("temperature.kindFreezer");
    if (kind === "other") return t("temperature.kindOther");
    return kind;
  }

  function taskKindLabel(kind: string): string {
    if (kind === "personal_hygiene") return t("checklists.kindPersonalHygiene");
    if (kind === "store_hygiene") return t("checklists.kindStoreHygiene");
    if (kind === "training") return t("checklists.kindTraining");
    return t("checklists.kindGeneral");
  }

  function recurrenceLabel(recurrence: string): string {
    if (recurrence === "weekly") return t("checklists.recurrenceWeekly");
    if (recurrence === "monthly") return t("checklists.recurrenceMonthly");
    if (recurrence === "once") return t("checklists.recurrenceOnce");
    if (recurrence === "anytime") return t("checklists.recurrenceAnytime");
    return t("checklists.recurrenceDaily");
  }

  function documentKindLabel(kind: string | null): string | null {
    if (!kind) return null;
    if (kind === "invoice") return t("incoming.documentKindInvoice");
    if (kind === "goods_receipt") return t("incoming.documentKindReceipt");
    return kind;
  }

  function completedStamp(iso: string): string {
    return `${formatLocaleDay(iso, dateLocale)} ${formatLocaleTime(iso, dateLocale)}`.trim();
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[90] bg-background"
      style={{ top: offsetTop }}
    >
      <div className={`mx-auto flex h-full w-full flex-col ${appContentMaxW}`}>
        <MobilePageHeader title={t("regulatory.details")} onBack={onClose} />
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-4">
          {error ? (
            <p className="text-sm text-error" role="alert">
              {error}
            </p>
          ) : null}
          {!detail && !error ? (
            <p className="text-sm text-muted">{t("common.loading")}</p>
          ) : null}

          {detail?.kind === "temperature" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.title}
              </h2>
              <Field
                label={t("temperature.type")}
                value={temperatureKindLabel(detail.pointKind)}
              />
              <Field
                label={t("regulatory.logDate")}
                value={formatLocaleDay(detail.logDate, dateLocale)}
              />
              <Field
                label={t("temperature.celsius")}
                value={detail.celsius == null ? null : `${detail.celsius} °C`}
              />
              <Field label={t("temperature.note")} value={detail.note} />
              <Field
                label={t("temperature.rangeSection")}
                value={
                  detail.minCelsius != null && detail.maxCelsius != null
                    ? t("temperature.rangeLabel", {
                        min: detail.minCelsius,
                        max: detail.maxCelsius,
                      })
                    : null
                }
              />
              <Field label={t("temperature.comment")} value={detail.comment} />
              <Field
                label={t("regulatory.completedOn")}
                value={completedStamp(detail.completedAt)}
              />
              <p className="text-sm text-muted">
                {t("temperature.doneBy", {
                  name: personLabel(detail.completedBy, unknown),
                })}
              </p>
              <Photos
                paths={detail.commentImagePaths}
                label={t("temperature.commentPhoto")}
                onOpen={setPhoto}
              />
            </>
          ) : null}

          {detail?.kind === "task" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.title}
              </h2>
              <Field
                label={t("checklists.kind")}
                value={taskKindLabel(detail.taskKind)}
              />
              <Field
                label={t("checklists.recurrence")}
                value={recurrenceLabel(detail.recurrence)}
              />
              <Field
                label={t("regulatory.logDate")}
                value={formatLocaleDay(detail.dueDate, dateLocale)}
              />
              <Field label={t("checklists.note")} value={detail.note} />
              <Field label={t("checklists.trainer")} value={detail.trainer} />
              <Field
                label={t("checklists.assignee")}
                value={
                  detail.assignee
                    ? personLabel(detail.assignee, unknown)
                    : t("checklists.assigneeEveryone")
                }
              />
              <Field label={t("checklists.comment")} value={detail.comment} />
              <Field
                label={t("regulatory.completedOn")}
                value={completedStamp(detail.completedAt)}
              />
              <p className="text-sm text-muted">
                {t("checklists.doneBy", {
                  name: personLabel(detail.completedBy, unknown),
                })}
              </p>
              <Photos
                paths={detail.commentImagePaths}
                label={t("checklists.commentPhoto")}
                onOpen={setPhoto}
              />
            </>
          ) : null}

          {detail?.kind === "writeOff" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.name}
              </h2>
              {detail.imagePath ? (
                <Photos
                  paths={[detail.imagePath]}
                  label={t("temperature.photo")}
                  onOpen={setPhoto}
                />
              ) : null}
              <Field label={t("expiry.barcode")} value={detail.barcode} />
              <Field label={t("expiry.articul")} value={detail.articul} />
              <Field label={t("expiry.lot")} value={detail.lot} />
              <Field label={t("common.quantity")} value={detail.quantity} />
              <Field
                label={t("regulatory.writeOffQty")}
                value={detail.writeOffQuantity}
              />
              <Field
                label={t("expiry.expiryDateLabel")}
                value={formatLocaleDay(detail.expiryDate, dateLocale, {
                  utc: true,
                })}
              />
              <Field
                label={t("regulatory.removedOn")}
                value={completedStamp(detail.removedAt)}
              />
              <Field
                label={t("expiry.addedBy")}
                value={
                  detail.addedBy
                    ? personLabel(detail.addedBy, unknown)
                    : null
                }
              />
            </>
          ) : null}

          {detail?.kind === "incoming" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.supplierName?.trim() ||
                  detail.fileLabel?.trim() ||
                  t("regulatory.incomingDoc")}
              </h2>
              <p className="text-sm text-muted">
                {t("incoming.addedBy", {
                  name: personLabel(detail.addedBy, unknown),
                })}
              </p>
              <Field
                label={t("regulatory.logDate")}
                value={formatLocaleDay(detail.journalYmd, dateLocale)}
              />
              {incomingFilePreviewKind(detail.fileMime, detail.filePath) ===
              "image" ? (
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-xl border border-card-border"
                  aria-label={t("incoming.openDocument")}
                  onClick={() => setPhoto(detail.filePath)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={detail.filePath}
                    alt=""
                    className="max-h-56 w-full bg-black object-contain"
                  />
                </button>
              ) : (
                <a
                  href={detail.filePath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={appButtonNeutralFull}
                >
                  {detail.fileLabel || t("incoming.openDocument")}
                </a>
              )}
              <Field
                label={t("incoming.supplierName")}
                value={detail.supplierName}
              />
              <Field
                label={t("incoming.supplierAddress")}
                value={detail.supplierAddress}
              />
              <Field
                label={t("incoming.supplierTaxId")}
                value={detail.supplierTaxId}
              />
              <Field
                label={t("incoming.documentKind")}
                value={documentKindLabel(detail.documentKind)}
              />
              <Field
                label={t("incoming.documentNumber")}
                value={detail.documentNumber}
              />
              <Field
                label={t("incoming.documentDate")}
                value={detail.documentDate}
              />
              <Field label={t("incoming.recipient")} value={detail.recipient} />
              <Field label={t("incoming.comment")} value={detail.comment} />
              {detail.entries.length > 0 ? (
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {t("incoming.products")}
                  </p>
                  <ul className="mt-1 space-y-1">
                    {detail.entries.map((entry) => (
                      <li key={entry.id} className="text-sm text-muted">
                        {entry.productName} · {entry.quantity} ·{" "}
                        {formatLocaleDay(entry.expiryYmd, dateLocale)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <Photos
                paths={detail.photos.map((item) => item.imagePath)}
                label={t("incoming.extraPhotos")}
                onOpen={setPhoto}
              />
            </>
          ) : null}

          {detail?.kind === "healthBook" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.name}
              </h2>
              <Field label={t("healthBooks.name")} value={detail.name} />
              <Field
                label={t("healthBooks.expiresOn")}
                value={
                  detail.expiresOn
                    ? formatLocaleDay(detail.expiresOn, dateLocale)
                    : t("healthBooks.noDate")
                }
              />
              <Field
                label={t("healthBooks.locations")}
                value={detail.locations.join(", ")}
              />
            </>
          ) : null}

          {detail?.kind === "ddd" ? (
            <>
              <h2 className="text-2xl font-semibold text-foreground">
                {detail.description.trim() || t("regulatory.dddVisit")}
              </h2>
              <Field
                label={t("regulatory.ddd")}
                value={
                  detail.status === "passed"
                    ? t("regulatory.dddPassed")
                    : t("regulatory.dddNext")
                }
              />
              <Field
                label={t("ddd.treatedOn")}
                value={
                  detail.treatedOn
                    ? formatLocaleDay(detail.treatedOn, dateLocale)
                    : t("regulatory.noDate")
                }
              />
              <Field
                label={t("ddd.description")}
                value={detail.description.trim() || null}
              />
              <Field
                label={t("regulatory.passedAt")}
                value={
                  detail.passedAt ? completedStamp(detail.passedAt) : null
                }
              />
              <Photos
                paths={detail.photos.map((item) => item.imagePath)}
                label={t("ddd.protocols")}
                onOpen={setPhoto}
              />
            </>
          ) : null}
        </div>
        <div className="shrink-0 border-t border-card-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            className={appButtonNeutralFull}
            onClick={onClose}
          >
            {t("common.close")}
          </button>
        </div>
      </div>

      {photo ? (
        <button
          type="button"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setPhoto(null)}
          aria-label={t("common.close")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" className="max-h-full max-w-full object-contain" />
        </button>
      ) : null}
    </div>
  );
}
