"use client";

import { useEffect, useState } from "react";
import { CameraCapture } from "@/components/camera-capture";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import {
  appButtonNeutralFull,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
  appFormInput,
} from "@/lib/app-ui";
import { formatLocaleDay, formatLocaleTime } from "@/lib/expiry";
import {
  incomingFilePreviewKind,
  type IncomingDocumentDetail,
} from "@/lib/incoming-shared";

type Props = {
  documentId: string;
  storeId: string;
  onClose: () => void;
  onSaved?: (document: IncomingDocumentDetail) => void;
};

export function IncomingDocumentSheet({
  documentId,
  storeId,
  onClose,
  onSaved,
}: Props) {
  const { t, dateLocale } = useT();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [doc, setDoc] = useState<IncomingDocumentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [supplierAddress, setSupplierAddress] = useState("");
  const [supplierTaxId, setSupplierTaxId] = useState("");
  const [documentKind, setDocumentKind] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [recipient, setRecipient] = useState("");

  function applyDoc(next: IncomingDocumentDetail) {
    setDoc(next);
    setComment(next.comment ?? "");
    setSupplierName(next.supplierName ?? "");
    setSupplierAddress(next.supplierAddress ?? "");
    setSupplierTaxId(next.supplierTaxId ?? "");
    setDocumentKind(next.documentKind ?? "");
    setDocumentNumber(next.documentNumber ?? "");
    setDocumentDate(next.documentDate ?? "");
    setRecipient(next.recipient ?? "");
  }

  useEffect(() => {
    let cancelled = false;
    let timer = 0;

    async function load(attempt: number) {
      try {
        const res = await fetch(
          `/api/incoming/${encodeURIComponent(documentId)}?storeId=${encodeURIComponent(storeId)}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          document?: IncomingDocumentDetail;
          error?: string;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.document) {
          setError(data?.error || t("incoming.loadFailed"));
          return;
        }
        applyDoc(data.document);
        if (data.document.headerOcrStatus === "pending" && attempt < 12) {
          timer = window.setTimeout(() => {
            void load(attempt + 1);
          }, 1500);
        }
      } catch {
        if (!cancelled) setError(t("incoming.loadFailed"));
      }
    }

    void load(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [documentId, storeId, t]);

  useEffect(() => {
    if (!viewerOpen || !doc) {
      setTextPreview(null);
      return;
    }
    if (incomingFilePreviewKind(doc.fileMime, doc.filePath) !== "text") {
      setTextPreview(null);
      return;
    }
    let cancelled = false;
    void fetch(doc.filePath, { credentials: "same-origin", cache: "no-store" })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("load"))))
      .then((text) => {
        if (!cancelled) setTextPreview(text);
      })
      .catch(() => {
        if (!cancelled) setTextPreview("");
      });
    return () => {
      cancelled = true;
    };
  }, [viewerOpen, doc]);

  async function save(extra?: { photoDataUrl?: string }) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/incoming/${encodeURIComponent(documentId)}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          comment,
          supplierName,
          supplierAddress,
          supplierTaxId,
          documentKind,
          documentNumber,
          documentDate,
          recipient,
          ...(extra?.photoDataUrl ? { photoDataUrl: extra.photoDataUrl } : {}),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        document?: IncomingDocumentDetail;
        error?: string;
      } | null;
      if (!res.ok || !data?.document) {
        setError(data?.error || t("incoming.saveFailed"));
        return;
      }
      applyDoc(data.document);
      onSaved?.(data.document);
    } catch {
      setError(t("incoming.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-x-0 z-[90] bg-background"
      style={{ top: offsetTop, bottom: keyboardInset }}
    >
      <div className={`mx-auto flex h-full w-full flex-col ${appContentMaxW}`}>
        <MobilePageHeader title={t("incoming.title")} onBack={onClose} />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {error ? (
            <p className="mb-3 text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          {doc ? (
            <>
              <p className="text-sm font-semibold text-foreground">
                {t("incoming.addedBy", {
                  name: doc.addedByName || t("incoming.unknownUser"),
                })}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {formatLocaleDay(doc.uploadedAt, dateLocale)}
                {" · "}
                {formatLocaleTime(doc.uploadedAt, dateLocale)}
              </p>

              <button
                type="button"
                className={`mt-3 ${appButtonPrimaryFull}`}
                onClick={() => {
                  if (
                    doc &&
                    incomingFilePreviewKind(doc.fileMime, doc.filePath) ===
                      "file"
                  ) {
                    window.open(doc.filePath, "_blank", "noopener,noreferrer");
                    return;
                  }
                  setViewerOpen(true);
                }}
              >
                {t("incoming.openDocument")}
              </button>

              <label className="mt-4 block text-sm font-semibold">
                {t("incoming.supplierName")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={supplierName}
                  onChange={(event) => setSupplierName(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.supplierAddress")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={supplierAddress}
                  onChange={(event) => setSupplierAddress(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.supplierTaxId")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={supplierTaxId}
                  onChange={(event) => setSupplierTaxId(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.documentKind")}
                <select
                  className={`mt-1 ${appFormInput}`}
                  value={documentKind}
                  onChange={(event) => setDocumentKind(event.target.value)}
                >
                  <option value=""></option>
                  <option value="invoice">{t("incoming.documentKindInvoice")}</option>
                  <option value="goods_receipt">
                    {t("incoming.documentKindReceipt")}
                  </option>
                  {documentKind &&
                  documentKind !== "invoice" &&
                  documentKind !== "goods_receipt" ? (
                    <option value={documentKind}>{documentKind}</option>
                  ) : null}
                </select>
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.documentNumber")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={documentNumber}
                  onChange={(event) => setDocumentNumber(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.documentDate")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={documentDate}
                  onChange={(event) => setDocumentDate(event.target.value)}
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.recipient")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                />
              </label>

              {doc.entries.length > 0 ? (
                <div className="mt-4">
                  <p className="text-sm font-semibold">{t("incoming.products")}</p>
                  <ul className="mt-2 space-y-1">
                    {doc.entries.map((entry) => (
                      <li key={entry.id} className="text-sm text-muted">
                        {entry.productName} · {entry.quantity} · {entry.expiryYmd}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <label className="mt-4 block text-sm font-semibold">
                {t("incoming.comment")}
                <textarea
                  className={`mt-1 min-h-24 ${appFormInput}`}
                  value={comment}
                  placeholder={t("incoming.commentPlaceholder")}
                  onChange={(event) => setComment(event.target.value)}
                />
              </label>

              <button
                type="button"
                className={`mt-3 ${appButtonNeutralFull}`}
                onClick={() => setCameraOpen(true)}
                disabled={saving}
              >
                {t("incoming.addPhoto")}
              </button>

              {doc.photos.length > 0 ? (
                <div className="mt-3">
                  <p className="text-sm font-semibold">
                    {t("incoming.extraPhotos")}
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {doc.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.imagePath}
                        alt=""
                        className="h-20 w-full rounded-lg object-cover"
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
        <div className="shrink-0 border-t border-card-border px-4 py-3">
          <div className={appFooterButtonGrid}>
            <CancelButton onClick={onClose} disabled={saving}>
              {t("incoming.close")}
            </CancelButton>
            <ConfirmButton
              busy={saving}
              disabled={!doc || saving}
              onClick={() => void save()}
            >
              {t("incoming.save")}
            </ConfirmButton>
          </div>
        </div>
      </div>

      {viewerOpen && doc ? (
        <div className="fixed inset-0 z-[90] bg-black/90 p-3">
          <button
            type="button"
            className={`mb-3 ${appButtonNeutralFull}`}
            onClick={() => setViewerOpen(false)}
          >
            {t("incoming.close")}
          </button>
          {incomingFilePreviewKind(doc.fileMime, doc.filePath) === "image" ? (
            <img
              src={doc.filePath}
              alt=""
              className="mx-auto max-h-[80vh] max-w-full object-contain"
            />
          ) : incomingFilePreviewKind(doc.fileMime, doc.filePath) === "pdf" ? (
            <iframe
              title={t("incoming.fileFallback")}
              src={doc.filePath}
              className="h-[80vh] w-full rounded-lg bg-white"
            />
          ) : incomingFilePreviewKind(doc.fileMime, doc.filePath) === "text" ? (
            <pre className="max-h-[80vh] overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-black">
              {textPreview ?? ""}
            </pre>
          ) : (
            <a
              href={doc.filePath}
              target="_blank"
              rel="noreferrer"
              className={appButtonPrimaryFull}
            >
              {t("incoming.openDocument")}
            </a>
          )}
        </div>
      ) : null}

      {cameraOpen ? (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-background px-4 py-4">
          <CameraCapture
            autoStart
            forceInAppCamera
            captureOnPreviewTap
            confirmMode="instant"
            onCapture={(dataUrl) => {
              setCameraOpen(false);
              void save({ photoDataUrl: dataUrl });
            }}
            onCancel={() => setCameraOpen(false)}
          />
        </div>
      ) : null}
    </div>
  );
}
