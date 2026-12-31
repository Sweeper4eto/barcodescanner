"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CameraCapture, uploadImage } from "@/components/camera-capture";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { DddListCard } from "@/components/ddd-list-card";
import {
  ExpiryDatePicker,
  type ExpiryDatePickerHandle,
} from "@/components/expiry-date-picker";
import {
  HubDddNextIcon,
  HubDddPassedIcon,
} from "@/components/home-hub-icons";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import { replaceApp } from "@/lib/app-navigation";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import {
  DDD_FEATURE_ENABLED,
  DDD_MAX_PHOTOS,
  dddCanMarkPassed,
  dddDraftDirty,
  type DddVisitDto,
} from "@/lib/ddd-shared";
import {
  appButtonDangerFull,
  appButtonNeutral,
  appButtonPrimary,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
  appFormInput,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
} from "@/lib/app-ui";
import { recordFormSaveEnabled } from "@/lib/record-form-save";
import { useBrowserBackStack } from "@/lib/browser-back";
import { useViewportInsets } from "@/hooks/use-viewport-insets";

type ListResponse = {
  visits: DddVisitDto[];
  error?: string;
};

type Draft = {
  treatedOn: string;
  description: string;
  photoPaths: string[];
  photoDataUrls: string[];
};

function draftFromVisit(visit: DddVisitDto): Draft {
  return {
    treatedOn: visit.treatedOn ?? "",
    description: visit.description,
    photoPaths: visit.photos.map((photo) => photo.imagePath),
    photoDataUrls: [],
  };
}

export default function DddPage() {
  const { t } = useT();
  const { ready: sessionReady, homeUser, user } = useAppSession();
  const { storeId, ready: storeReady } = useAppStoreId();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visits, setVisits] = useState<DddVisitDto[]>([]);
  const [sheet, setSheet] = useState<DddVisitDto | null>(null);
  const [draft, setDraft] = useState<Draft>({
    treatedOn: "",
    description: "",
    photoPaths: [],
    photoDataUrls: [],
  });
  const [removeVisit, setRemoveVisit] = useState<DddVisitDto | null>(null);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const datePickerRef = useRef<ExpiryDatePickerHandle>(null);

  const managerLike =
    user?.clientRole === "OWNER" || user?.clientRole === "STORE_MANAGER";

  const closeSheet = useCallback(() => {
    if (!saving) {
      setAddingPhoto(false);
      setSheet(null);
    }
  }, [saving]);

  useBrowserBackStack([
    { id: "ddd-photo", open: addingPhoto, close: () => setAddingPhoto(false) },
    { id: "ddd-sheet", open: sheet != null, close: closeSheet },
  ]);

  useEffect(() => {
    if (!DDD_FEATURE_ENABLED) {
      replaceApp("/app");
      return;
    }
    if (!sessionReady) return;
    if (homeUser || (user && !managerLike)) {
      replaceApp("/app");
    }
  }, [sessionReady, homeUser, user, managerLike]);

  const load = useCallback(async (silent = false) => {
    if (!DDD_FEATURE_ENABLED || !storeId) {
      setVisits([]);
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/ddd?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      if (res.status === 403 || res.status === 404) {
        replaceApp("/app");
        return;
      }
      const data = (await res.json().catch(() => null)) as ListResponse | null;
      if (!res.ok || !data) {
        setError(t("ddd.loadFailed"));
        setVisits([]);
        return;
      }
      setVisits(Array.isArray(data.visits) ? data.visits : []);
    } catch {
      setError(t("ddd.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [storeId, t]);

  useEffect(() => {
    if (!sessionReady || homeUser || !managerLike || !storeReady) return;
    void load();
  }, [sessionReady, homeUser, managerLike, storeReady, load]);

  function openVisit(visit: DddVisitDto) {
    setDraft(draftFromVisit(visit));
    setSheet(visit);
  }

  async function addNext() {
    if (!storeId || saving) return;
    const existing = visits.find((visit) => visit.status === "upcoming");
    if (existing) {
      openVisit(existing);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ddd", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId }),
      });
      const data = (await res.json().catch(() => null)) as {
        visit?: DddVisitDto;
      } | null;
      if (!res.ok || !data?.visit) {
        setError(t("ddd.saveFailed"));
        return;
      }
      await load(true);
      openVisit(data.visit);
    } catch {
      setError(t("ddd.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function persistDraft(markPassed: boolean) {
    if (!sheet || !storeId || saving) return;
    const flushed = datePickerRef.current?.flush() ?? null;
    const treatedOn = (flushed ?? draft.treatedOn).trim();
    if (flushed && flushed !== draft.treatedOn) {
      setDraft((prev) => ({ ...prev, treatedOn: flushed }));
    }
    setSaving(true);
    setError(null);
    try {
      const uploaded: string[] = [];
      for (const dataUrl of draft.photoDataUrls) {
        uploaded.push(await uploadImage(dataUrl));
      }
      const photoPaths = [...draft.photoPaths, ...uploaded].slice(
        0,
        DDD_MAX_PHOTOS,
      );
      const res = await fetch(`/api/ddd/${sheet.id}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          treatedOn: treatedOn || null,
          description: draft.description,
          photoPaths,
          markPassed,
        }),
      });
      if (!res.ok) {
        setError(markPassed ? t("ddd.markFailed") : t("ddd.saveFailed"));
        return;
      }
      setSheet(null);
      await load(true);
    } catch {
      setError(markPassed ? t("ddd.markFailed") : t("ddd.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!removeVisit || !storeId || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/ddd/${removeVisit.id}?storeId=${encodeURIComponent(storeId)}`,
        { method: "DELETE", credentials: "same-origin" },
      );
      if (!res.ok) {
        setError(t("ddd.saveFailed"));
        return;
      }
      setRemoveVisit(null);
      setSheet(null);
      await load(true);
    } catch {
      setError(t("ddd.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  if (!DDD_FEATURE_ENABLED || !sessionReady || !storeReady || loading) {
    return <LoadingSpinnerPage fullScreen />;
  }

  if (homeUser || !managerLike) {
    return <LoadingSpinnerPage fullScreen />;
  }

  const photoCount = draft.photoPaths.length + draft.photoDataUrls.length;
  const original = sheet ? draftFromVisit(sheet) : null;
  const canSave = recordFormSaveEnabled({
    mode: "edit",
    requiredReady: true,
    dirty: original ? dddDraftDirty(original, {
      treatedOn: draft.treatedOn,
      description: draft.description,
      photoPaths: [...draft.photoPaths, ...draft.photoDataUrls],
    }) : false,
  });
  const canMark =
    sheet != null &&
    dddCanMarkPassed({
      status: sheet.status,
      treatedOn: draft.treatedOn,
      photoCount,
    });
  const upcomingSheet = sheet?.status === "upcoming";
  const photoPreviews = [...draft.photoPaths, ...draft.photoDataUrls];

  return (
    <div className={`${appPageShell} relative ${appListInset} pb-24 pt-1`}>
      <div className={appPageTopGlowClass} aria-hidden />
      <MobilePageHeader className="mb-2" />

      <div className="mb-3 flex items-start justify-between gap-2">
        <h1 className="min-w-0 text-2xl font-semibold text-foreground">
          {t("ddd.titlePage")}
        </h1>
        <button
          type="button"
          className={appButtonPrimary}
          disabled={saving}
          onClick={() => void addNext()}
        >
          + {t("ddd.add")}
        </button>
      </div>

      {error ? (
        <p className="mb-3 rounded-2xl border border-danger-border bg-danger/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}

      {visits.length === 0 ? (
        <p className="text-sm text-muted">{t("ddd.empty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {visits.map((visit) => (
            <li key={visit.id}>
              <DddListCard
                status={visit.status}
                description={visit.description}
                treatedOn={visit.treatedOn}
                photoCount={visit.photos.length}
                onOpen={() => openVisit(visit)}
              />
            </li>
          ))}
        </ul>
      )}

      {sheet ? (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-background"
          style={{ paddingTop: offsetTop, paddingBottom: keyboardInset }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ddd-sheet-title"
        >
          <div
            className={`mx-auto flex min-h-0 w-full ${appContentMaxW} flex-1 flex-col px-4 pt-1`}
          >
            <MobilePageHeader className="mb-2" onBack={closeSheet} />
            <div className="mb-3 flex items-center gap-2">
              <div
                data-card-icon=""
                className={`card-icon-tile flex size-12 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-primary`}
              >
                {upcomingSheet ? <HubDddNextIcon /> : <HubDddPassedIcon />}
              </div>
              <h1
                id="ddd-sheet-title"
                className="text-2xl font-semibold text-foreground"
              >
                {upcomingSheet ? t("ddd.editNext") : t("ddd.editPassed")}
              </h1>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain pb-4 pr-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:h-0 [&::-webkit-scrollbar]:w-0">
              <ExpiryDatePicker
                ref={datePickerRef}
                value={draft.treatedOn}
                onChange={(treatedOn) =>
                  setDraft((prev) => ({ ...prev, treatedOn }))
                }
                allowPast
                showTypeHint={false}
                compact
                dateLabel={t("ddd.treatedOn")}
              />
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">
                  {t("ddd.description")}
                </span>
                <textarea
                  className={`${appFormInput} min-h-[5.5rem] resize-y`}
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
              <div>
                <p className="mb-1.5 text-sm font-semibold text-foreground">
                  {t("ddd.protocols")}
                </p>
                {photoPreviews.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {photoPreviews.map((src, index) => {
                      const isPending = index >= draft.photoPaths.length;
                      const pendingIndex = index - draft.photoPaths.length;
                      return (
                        <div
                          key={`${src.slice(0, 48)}-${index}`}
                          className="space-y-2"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt=""
                            className="aspect-[4/3] w-full rounded-xl object-cover"
                          />
                          <button
                            type="button"
                            className={appButtonNeutral}
                            disabled={saving}
                            onClick={() =>
                              setDraft((prev) => {
                                if (isPending) {
                                  return {
                                    ...prev,
                                    photoDataUrls: prev.photoDataUrls.filter(
                                      (_url, i) => i !== pendingIndex,
                                    ),
                                  };
                                }
                                return {
                                  ...prev,
                                  photoPaths: prev.photoPaths.filter(
                                    (_path, i) => i !== index,
                                  ),
                                };
                              })
                            }
                          >
                            {t("ddd.removePhoto")}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted">{t("ddd.noPhotos")}</p>
                )}
                {photoCount < DDD_MAX_PHOTOS ? (
                  <button
                    type="button"
                    className={`mt-2 ${appButtonNeutral}`}
                    disabled={saving}
                    onClick={() => setAddingPhoto(true)}
                  >
                    {t("ddd.addPhoto")}
                  </button>
                ) : null}
              </div>
            </div>
            <div className="shrink-0 space-y-2 border-t border-card-border pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              {upcomingSheet ? (
                <button
                  type="button"
                  className={appButtonPrimaryFull}
                  disabled={saving || !canMark}
                  onClick={() => void persistDraft(true)}
                >
                  {t("ddd.markPassed")}
                </button>
              ) : null}
              <div className={appFooterButtonGrid}>
                <CancelButton type="button" disabled={saving} onClick={closeSheet}>
                  {t("common.cancel")}
                </CancelButton>
                <ConfirmButton
                  type="button"
                  busy={saving}
                  disabled={saving || !canSave}
                  onClick={() => void persistDraft(false)}
                >
                  {t("common.save")}
                </ConfirmButton>
              </div>
              <button
                type="button"
                className={appButtonDangerFull}
                disabled={saving}
                onClick={() => setRemoveVisit(sheet)}
              >
                {t("common.delete")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {addingPhoto ? (
        <div className="fixed inset-0 z-[80] flex select-none flex-col overflow-y-auto bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="mx-auto flex w-full max-w-md flex-col gap-3">
            <p className="text-center text-sm font-medium text-foreground select-none">
              {t("ddd.addPhoto")}
            </p>
            <CameraCapture
              autoStart
              forceInAppCamera
              allowFileUpload
              allowMultipleFiles
              captureOnPreviewTap
              confirmMode="instant"
              keepOldPicture={photoPreviews.length > 0}
              onCapture={(dataUrl) => {
                setDraft((prev) => {
                  const total =
                    prev.photoPaths.length + prev.photoDataUrls.length;
                  if (total >= DDD_MAX_PHOTOS) return prev;
                  return {
                    ...prev,
                    photoDataUrls: [...prev.photoDataUrls, dataUrl],
                  };
                });
                setAddingPhoto(false);
                setError(null);
              }}
              onMultipleCapture={(pages) => {
                setDraft((prev) => {
                  const room =
                    DDD_MAX_PHOTOS -
                    prev.photoPaths.length -
                    prev.photoDataUrls.length;
                  if (room <= 0) return prev;
                  return {
                    ...prev,
                    photoDataUrls: [
                      ...prev.photoDataUrls,
                      ...pages.slice(0, room).map((page) => page.dataUrl),
                    ],
                  };
                });
                setAddingPhoto(false);
                setError(null);
              }}
              onCancel={() => setAddingPhoto(false)}
            />
          </div>
        </div>
      ) : null}

      {removeVisit ? (
        <RemoveConfirmDialog
          title={t("ddd.removeTitle")}
          message={t("ddd.removeMessage")}
          itemLabel={
            removeVisit.description.trim() ||
            (removeVisit.status === "upcoming"
              ? t("ddd.nextVisit")
              : t("ddd.passedVisit"))
          }
          cancelLabel={t("common.cancel")}
          removeLabel={t("common.delete")}
          busy={saving}
          onCancel={() => setRemoveVisit(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}
