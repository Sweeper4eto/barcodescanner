"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CameraCapture } from "@/components/camera-capture";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { MenuSelect } from "@/components/menu-select";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import { isStoreManagerLike } from "@/lib/client-roles";
import {
  appButtonDangerFull,
  appButtonNeutralFull,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
  appFormInput,
} from "@/lib/app-ui";
import { formatLocaleDay, formatLocaleTime } from "@/lib/expiry";
import {
  incomingDocumentFormDirty,
  incomingDocumentFormFields,
  incomingFilePreviewKind,
  type IncomingDocumentDetail,
  type IncomingDocumentFormFields,
} from "@/lib/incoming-shared";

type Props = {
  documentId: string;
  storeId: string;
  onClose: () => void;
  onSaved?: (document: IncomingDocumentDetail) => void;
  onDeleted?: () => void;
};

type ViewerTarget =
  | { kind: "document" }
  | { kind: "photo"; path: string };

export function IncomingDocumentSheet({
  documentId,
  storeId,
  onClose,
  onSaved,
  onDeleted,
}: Props) {
  const { t, dateLocale } = useT();
  const { user } = useAppSession();
  const canDelete = isStoreManagerLike(user?.clientRole);
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [doc, setDoc] = useState<IncomingDocumentDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [viewer, setViewer] = useState<ViewerTarget | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [form, setForm] = useState<IncomingDocumentFormFields>({
    comment: "",
    supplierName: "",
    supplierAddress: "",
    supplierTaxId: "",
    documentKind: "",
    documentNumber: "",
    documentDate: "",
    recipient: "",
  });
  const formRef = useRef(form);
  const docRef = useRef(doc);
  const onSavedRef = useRef(onSaved);

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    onSavedRef.current = onSaved;
  }, [onSaved]);

  function applyDoc(next: IncomingDocumentDetail) {
    setDoc(next);
    setForm(incomingDocumentFormFields(next));
  }

  function patchForm(patch: Partial<IncomingDocumentFormFields>) {
    setSavedNotice(false);
    setForm((current) => ({ ...current, ...patch }));
  }

  const dirty = useMemo(
    () => (doc ? incomingDocumentFormDirty(doc, form) : false),
    [doc, form],
  );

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
        const next = data.document;
        const current = docRef.current;
        const userEdited =
          Boolean(current) &&
          incomingDocumentFormDirty(current!, formRef.current);
        if (attempt === 0 || !userEdited) {
          applyDoc(next);
        } else {
          setDoc({
            ...next,
            comment: current!.comment,
            supplierName: current!.supplierName,
            supplierAddress: current!.supplierAddress,
            supplierTaxId: current!.supplierTaxId,
            documentKind: current!.documentKind,
            documentNumber: current!.documentNumber,
            documentDate: current!.documentDate,
            recipient: current!.recipient,
          });
        }
        if (
          next.headerOcrStatus !== "pending" &&
          (attempt === 0 || current?.headerOcrStatus === "pending")
        ) {
          onSavedRef.current?.(next);
        }
        if (next.headerOcrStatus === "pending" && attempt < 40) {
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

  const viewerPath =
    viewer?.kind === "photo" ? viewer.path : doc?.filePath ?? "";
  const viewerMime =
    viewer?.kind === "photo" ? "image/jpeg" : doc?.fileMime ?? "";

  useEffect(() => {
    if (!viewer || !doc) {
      setTextPreview(null);
      return;
    }
    if (incomingFilePreviewKind(viewerMime, viewerPath) !== "text") {
      setTextPreview(null);
      return;
    }
    let cancelled = false;
    void fetch(viewerPath, { credentials: "same-origin", cache: "no-store" })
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
  }, [viewer, doc, viewerMime, viewerPath]);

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
          comment: form.comment,
          supplierName: form.supplierName,
          supplierAddress: form.supplierAddress,
          supplierTaxId: form.supplierTaxId,
          documentKind: form.documentKind,
          documentNumber: form.documentNumber,
          documentDate: form.documentDate,
          recipient: form.recipient,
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
      setSavedNotice(true);
      onSaved?.(data.document);
    } catch {
      setError(t("incoming.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function deleteDocument() {
    if (!canDelete || !doc || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/incoming/${encodeURIComponent(documentId)}?storeId=${encodeURIComponent(storeId)}`,
        { method: "DELETE", credentials: "same-origin" },
      );
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        setError(data?.error || t("incoming.deleteFailed"));
        setConfirmDelete(false);
        return;
      }
      setConfirmDelete(false);
      onDeleted?.();
    } catch {
      setError(t("incoming.deleteFailed"));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  function openDocument() {
    if (!doc) return;
    if (incomingFilePreviewKind(doc.fileMime, doc.filePath) === "file") {
      window.open(doc.filePath, "_blank", "noopener,noreferrer");
      return;
    }
    setViewer({ kind: "document" });
  }

  const previewKind = doc
    ? incomingFilePreviewKind(doc.fileMime, doc.filePath)
    : "file";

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
              {doc.headerOcrStatus === "pending" ? (
                <p className="mt-2 text-sm text-muted" role="status">
                  {t("incoming.headerOcrPending")}
                </p>
              ) : null}

              <button
                type="button"
                className="mt-3 block w-full overflow-hidden rounded-xl border border-card-border"
                aria-label={t("incoming.openDocument")}
                onClick={openDocument}
              >
                {previewKind === "image" ? (
                  <img
                    src={doc.filePath}
                    alt=""
                    className="max-h-56 w-full object-contain bg-black"
                  />
                ) : (
                  <span className="flex h-28 items-center justify-center text-sm text-muted">
                    {doc.fileLabel || t("incoming.fileFallback")}
                  </span>
                )}
              </button>

              <label className="mt-4 block text-sm font-semibold">
                {t("incoming.supplierName")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.supplierName}
                  onChange={(event) =>
                    patchForm({ supplierName: event.target.value })
                  }
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.supplierAddress")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.supplierAddress}
                  onChange={(event) =>
                    patchForm({ supplierAddress: event.target.value })
                  }
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.supplierTaxId")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.supplierTaxId}
                  onChange={(event) =>
                    patchForm({ supplierTaxId: event.target.value })
                  }
                />
              </label>
              <div className="mt-3">
                <p className="text-sm font-semibold">{t("incoming.documentKind")}</p>
                <MenuSelect
                  label={t("incoming.documentKind")}
                  value={form.documentKind}
                  options={[
                    { value: "", label: "-" },
                    {
                      value: "invoice",
                      label: t("incoming.documentKindInvoice"),
                    },
                    {
                      value: "goods_receipt",
                      label: t("incoming.documentKindReceipt"),
                    },
                    ...(form.documentKind &&
                    form.documentKind !== "invoice" &&
                    form.documentKind !== "goods_receipt"
                      ? [{ value: form.documentKind, label: form.documentKind }]
                      : []),
                  ]}
                  onChange={(value) => patchForm({ documentKind: value })}
                />
              </div>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.documentNumber")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.documentNumber}
                  onChange={(event) =>
                    patchForm({ documentNumber: event.target.value })
                  }
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.documentDate")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.documentDate}
                  onChange={(event) =>
                    patchForm({ documentDate: event.target.value })
                  }
                />
              </label>
              <label className="mt-3 block text-sm font-semibold">
                {t("incoming.recipient")}
                <input
                  className={`mt-1 ${appFormInput}`}
                  value={form.recipient}
                  onChange={(event) =>
                    patchForm({ recipient: event.target.value })
                  }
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
                  value={form.comment}
                  placeholder={t("incoming.commentPlaceholder")}
                  onChange={(event) =>
                    patchForm({ comment: event.target.value })
                  }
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
                      <button
                        key={photo.id}
                        type="button"
                        className="overflow-hidden rounded-lg"
                        aria-label={t("incoming.openDocument")}
                        onClick={() =>
                          setViewer({ kind: "photo", path: photo.imagePath })
                        }
                      >
                        <img
                          src={photo.imagePath}
                          alt=""
                          className="h-20 w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
        <div className="shrink-0 border-t border-card-border px-4 py-3">
          {savedNotice && !dirty ? (
            <p className="mb-2 text-center text-sm text-primary" role="status">
              {t("incoming.saved")}
            </p>
          ) : null}
          <div className={appFooterButtonGrid}>
            <CancelButton onClick={onClose} disabled={saving}>
              {t("incoming.close")}
            </CancelButton>
            <ConfirmButton
              busy={saving}
              disabled={!doc || saving || !dirty}
              onClick={() => void save()}
            >
              {t("incoming.save")}
            </ConfirmButton>
          </div>
          {canDelete ? (
            <button
              type="button"
              className={`mt-2 ${appButtonDangerFull}`}
              disabled={!doc || saving || deleting}
              onClick={() => setConfirmDelete(true)}
            >
              {t("common.delete")}
            </button>
          ) : null}
        </div>
      </div>

      {viewer && doc ? (
        <div className="fixed inset-0 z-[100] flex flex-col bg-black/90 p-3">
          <div className="min-h-0 flex-1 overflow-auto">
            {incomingFilePreviewKind(viewerMime, viewerPath) === "image" ? (
              <img
                src={viewerPath}
                alt=""
                className="mx-auto max-h-full max-w-full object-contain"
              />
            ) : incomingFilePreviewKind(viewerMime, viewerPath) === "pdf" ? (
              <iframe
                title={t("incoming.fileFallback")}
                src={viewerPath}
                className="h-full min-h-[70vh] w-full rounded-lg bg-white"
              />
            ) : incomingFilePreviewKind(viewerMime, viewerPath) === "text" ? (
              <pre className="max-h-full overflow-auto whitespace-pre-wrap rounded-lg bg-white p-3 text-sm text-black">
                {textPreview ?? ""}
              </pre>
            ) : (
              <a
                href={viewerPath}
                target="_blank"
                rel="noreferrer"
                className={appButtonPrimaryFull}
              >
                {t("incoming.openDocument")}
              </a>
            )}
          </div>
          <button
            type="button"
            className={`mt-3 shrink-0 ${appButtonNeutralFull}`}
            onClick={() => setViewer(null)}
          >
            {t("incoming.close")}
          </button>
        </div>
      ) : null}

      {cameraOpen ? (
        <div className="fixed inset-0 z-[100] select-none overflow-y-auto bg-background px-4 py-4">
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

      {canDelete && confirmDelete && doc ? (
        <RemoveConfirmDialog
          overlayClassName="z-[110]"
          title={t("incoming.removeTitle")}
          message={t("incoming.removeMessage")}
          itemLabel={
            doc.supplierName || doc.fileLabel || t("incoming.title")
          }
          cancelLabel={t("common.cancel")}
          removeLabel={t("common.delete")}
          busy={deleting}
          onCancel={() => {
            if (!deleting) setConfirmDelete(false);
          }}
          onConfirm={() => void deleteDocument()}
        />
      ) : null}
    </div>
  );
}
