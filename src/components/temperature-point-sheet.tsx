"use client";

import { useEffect, useMemo, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { CameraCapture, uploadImage } from "@/components/camera-capture";
import { CelsiusStepper } from "@/components/celsius-stepper";
import { ConfirmButton } from "@/components/confirm-button";
import { CameraIcon, CheckIcon } from "@/components/app-nav-icons";
import { MenuSelect } from "@/components/menu-select";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { ProductImage } from "@/components/product-image";
import { TemperatureKindIcon } from "@/components/temperature-kind-icon";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import { useT } from "@/components/i18n-provider";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import {
  appButtonDangerFull,
  appButtonNeutral,
  appButtonNeutralFull,
  appButtonPrimaryFull,
  appContentMaxW,
  appFooterButtonGrid,
  appFormInput,
} from "@/lib/app-ui";
import {
  TEMPERATURE_MAX_COMMENT_IMAGES,
  TEMPERATURE_POINT_KIND_IDS,
  celsiusStepperBoundsForKind,
  coerceTemperaturePointKind,
  parseCommentImagePaths,
  serializeCommentImagePaths,
  temperaturePointKindDefaults,
  temperatureMeasureDraftDirty,
  temperatureOwnerDraftDirty,
  temperatureSetupDraftCanSave,
  type TemperaturePointDto,
  type TemperaturePointKindId,
} from "@/lib/temperature";
import { recordFormSaveEnabled } from "@/lib/record-form-save";

export type TemperatureDraft = {
  /** Display name (Наименование). */
  title: string;
  kind: TemperaturePointKindId | "";
  note: string;
  minCelsius: string;
  maxCelsius: string;
  comment: string;
  celsius: string;
  commentImagePaths: string[];
  commentImageDataUrls: string[];
};

type MeasureDraft = {
  comment: string;
  celsius: string;
  commentImagePaths: string[];
  commentImageDataUrls: string[];
};

type Props = {
  mode: "create" | "edit" | "view";
  isOwner: boolean;
  initial?: TemperaturePointDto | null;
  canComplete?: boolean;
  onClose: () => void;
  onSave?: (draft: TemperatureDraft) => Promise<void>;
  onSaveComment?: (draft: MeasureDraft) => Promise<void>;
  onToggleDone?: (draft: MeasureDraft) => Promise<void>;
  onRemove?: () => void;
};

function emptyDraft(): TemperatureDraft {
  return {
    title: "",
    kind: "",
    note: "",
    minCelsius: "",
    maxCelsius: "",
    comment: "",
    celsius: "",
    commentImagePaths: [],
    commentImageDataUrls: [],
  };
}

function draftFromPoint(point: TemperaturePointDto): TemperatureDraft {
  const paths =
    point.commentImagePaths?.length
      ? point.commentImagePaths
      : parseCommentImagePaths(point.commentImagePath);
  return {
    title: point.title,
    kind: coerceTemperaturePointKind(point.kind, point.title),
    note: point.note ?? "",
    minCelsius:
      point.minCelsius != null && Number.isFinite(point.minCelsius)
        ? String(point.minCelsius)
        : "",
    maxCelsius:
      point.maxCelsius != null && Number.isFinite(point.maxCelsius)
        ? String(point.maxCelsius)
        : "",
    comment: point.comment ?? "",
    celsius:
      point.celsius != null && Number.isFinite(point.celsius)
        ? String(point.celsius)
        : "",
    commentImagePaths: paths,
    commentImageDataUrls: [],
  };
}

function kindLabel(
  kind: TemperaturePointKindId,
  t: ReturnType<typeof useT>["t"],
): string {
  if (kind === "chilled_display") return t("temperature.kindChilledDisplay");
  if (kind === "hot_display") return t("temperature.kindHotDisplay");
  if (kind === "fridge") return t("temperature.kindFridge");
  if (kind === "freezer") return t("temperature.kindFreezer");
  return t("temperature.kindOther");
}

export function TemperaturePointSheet({
  mode,
  isOwner,
  initial,
  canComplete = true,
  onClose,
  onSave,
  onSaveComment,
  onToggleDone,
  onRemove,
}: Props) {
  const { t } = useT();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [draft, setDraft] = useState<TemperatureDraft>(() =>
    initial ? draftFromPoint(initial) : emptyDraft(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingPhoto, setAddingPhoto] = useState(false);

  useEffect(() => {
    setDraft(initial ? draftFromPoint(initial) : emptyDraft());
    setError(null);
    setAddingPhoto(false);
  }, [initial, mode]);

  const checked = Boolean(initial?.completed);
  const setupMode = mode === "create" || mode === "edit";
  const measureMode = mode !== "create";
  const canEditSetup = isOwner || mode === "create";
  const photoPreviews = [
    ...draft.commentImagePaths,
    ...draft.commentImageDataUrls,
  ];
  const canAddPhoto =
    photoPreviews.length < TEMPERATURE_MAX_COMMENT_IMAGES;

  const kindOptions = useMemo(
    () =>
      TEMPERATURE_POINT_KIND_IDS.map((id) => ({
        value: id as string,
        label: kindLabel(id, t),
      })),
    [t],
  );

  const celsiusBounds = useMemo(() => {
    const kind =
      draft.kind ||
      (initial
        ? coerceTemperaturePointKind(initial.kind, initial.title)
        : "");
    return celsiusStepperBoundsForKind(kind);
  }, [draft.kind, initial]);

  const headerKind = draft.kind || initial?.kind || "fridge";
  const baseline = initial ? draftFromPoint(initial) : null;
  const ownerCanSave = recordFormSaveEnabled({
    mode: mode === "create" ? "create" : "edit",
    requiredReady: temperatureSetupDraftCanSave(draft),
    dirty: baseline ? temperatureOwnerDraftDirty(baseline, draft) : true,
  });
  const commentCanSave = recordFormSaveEnabled({
    mode: "edit",
    requiredReady: true,
    dirty: baseline ? temperatureMeasureDraftDirty(baseline, draft) : false,
  });

  const title =
    mode === "create"
      ? t("temperature.newPoint")
      : mode === "edit"
        ? t("temperature.editPoint")
        : t("temperature.pointDetails");

  function applyKind(kind: TemperaturePointKindId) {
    const defaults = temperaturePointKindDefaults(kind);
    setDraft((prev) => ({
      ...prev,
      kind,
      minCelsius:
        defaults.minCelsius != null ? String(defaults.minCelsius) : "",
      maxCelsius:
        defaults.maxCelsius != null ? String(defaults.maxCelsius) : "",
    }));
  }

  async function handleSave() {
    if (!onSave) return;
    if (!draft.kind) {
      setError(t("temperature.kindRequired"));
      return;
    }
    if (!draft.title.trim()) {
      setError(t("temperature.nameRequired"));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errors.invalidData"));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveComment() {
    if (!onSaveComment) return;
    setSaving(true);
    setError(null);
    try {
      await onSaveComment({
        comment: draft.comment,
        celsius: draft.celsius,
        commentImagePaths: draft.commentImagePaths,
        commentImageDataUrls: draft.commentImageDataUrls,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errors.invalidData"));
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle() {
    if (!onToggleDone) return;
    setSaving(true);
    setError(null);
    try {
      await onToggleDone({
        comment: draft.comment,
        celsius: draft.celsius,
        commentImagePaths: draft.commentImagePaths,
        commentImageDataUrls: draft.commentImageDataUrls,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errors.invalidData"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      style={{ paddingTop: offsetTop, paddingBottom: keyboardInset }}
    >
      <div
        className={`mx-auto flex min-h-0 w-full ${appContentMaxW} flex-1 flex-col px-4 pt-1`}
      >
        <MobilePageHeader className="mb-2" onBack={onClose} />
        <div className="mb-3 flex items-center gap-2">
          <div
            data-card-icon=""
            className={`card-icon-tile flex size-12 items-center justify-center rounded-lg border ${CARD_ICON_TILE_BORDER_CLASS} bg-zinc-950/60 text-sky-300 [&_.home-hub-glyph]:text-sky-300`}
          >
            <TemperatureKindIcon kind={headerKind} />
          </div>
          <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pb-4">
          {canEditSetup && setupMode ? (
            <>
              <MenuSelect
                label={t("temperature.type")}
                value={draft.kind}
                options={kindOptions}
                placeholder={t("temperature.kindPlaceholder")}
                onChange={(value) => {
                  if (
                    value === "chilled_display" ||
                    value === "hot_display" ||
                    value === "fridge" ||
                    value === "freezer" ||
                    value === "other"
                  ) {
                    applyKind(value);
                  }
                }}
              />
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">
                  {t("temperature.name")}
                </span>
                <input
                  type="text"
                  className={appFormInput}
                  value={draft.title}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, title: e.target.value }))
                  }
                  maxLength={200}
                  placeholder={t("temperature.namePlaceholder")}
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">
                  {t("temperature.note")}
                </span>
                <textarea
                  className={`${appFormInput} min-h-20`}
                  value={draft.note}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, note: e.target.value }))
                  }
                  maxLength={2000}
                  placeholder={t("temperature.notePlaceholder")}
                />
              </label>
              <div className="rounded-2xl border border-card-border bg-zinc-950/40 p-3">
                <p className="mb-2 text-sm font-semibold text-foreground">
                  {t("temperature.rangeSection")}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-foreground">
                      {t("temperature.minCelsius")}
                    </p>
                    <CelsiusStepper
                      value={draft.minCelsius}
                      onChange={(minCelsius) =>
                        setDraft((prev) => ({ ...prev, minCelsius }))
                      }
                      min={celsiusBounds.min}
                      max={celsiusBounds.max}
                      aria-label={t("temperature.minCelsius")}
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <p className="mb-1.5 text-sm font-semibold text-foreground">
                      {t("temperature.maxCelsius")}
                    </p>
                    <CelsiusStepper
                      value={draft.maxCelsius}
                      onChange={(maxCelsius) =>
                        setDraft((prev) => ({ ...prev, maxCelsius }))
                      }
                      min={celsiusBounds.min}
                      max={celsiusBounds.max}
                      aria-label={t("temperature.maxCelsius")}
                      placeholder="4"
                    />
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted">
                  {t("temperature.rangeHint")}
                </p>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-card-border bg-zinc-950/40 p-3">
              <p className="text-sm font-semibold text-foreground">
                {initial?.title ?? ""}
              </p>
              {initial?.kind ? (
                <p className="mt-0.5 text-xs text-muted">
                  {kindLabel(
                    coerceTemperaturePointKind(initial.kind, initial.title),
                    t,
                  )}
                </p>
              ) : null}
              <p className="mt-1 text-sm text-muted">
                {initial?.note?.trim() || t("temperature.noDescription")}
              </p>
              {(initial?.minCelsius != null || initial?.maxCelsius != null) && (
                <p className="mt-1 text-sm text-muted">
                  {t("temperature.rangeLabel", {
                    min:
                      initial.minCelsius != null
                        ? String(initial.minCelsius)
                        : "–",
                    max:
                      initial.maxCelsius != null
                        ? String(initial.maxCelsius)
                        : "–",
                  })}
                </p>
              )}
            </div>
          )}

          {measureMode ? (
            <>
              <div>
                <p className="mb-1.5 text-sm font-semibold text-foreground">
                  {t("temperature.celsius")}
                </p>
                <CelsiusStepper
                  value={draft.celsius}
                  onChange={(celsius) =>
                    setDraft((prev) => ({ ...prev, celsius }))
                  }
                  min={celsiusBounds.min}
                  max={celsiusBounds.max}
                  aria-label={t("temperature.celsius")}
                  placeholder={t("temperature.celsiusPlaceholder")}
                  disabled={!canComplete && !checked}
                />
              </div>

              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">
                  {t("temperature.comment")}
                </span>
                <textarea
                  className={`${appFormInput} min-h-16`}
                  value={draft.comment}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, comment: e.target.value }))
                  }
                  maxLength={2000}
                  placeholder={t("temperature.commentPlaceholder")}
                />
              </label>
              {!isOwner ? (
                <p className="text-xs text-muted">
                  {t("temperature.commentStaffHint")}
                </p>
              ) : null}

              <div>
                <p className="mb-1.5 text-sm font-semibold text-foreground">
                  {t("temperature.photo")}
                </p>
                {photoPreviews.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    {photoPreviews.map((src, index) => {
                      const isPending =
                        index >= draft.commentImagePaths.length;
                      const pendingIndex =
                        index - draft.commentImagePaths.length;
                      return (
                        <div
                          key={`${src.slice(0, 48)}-${index}`}
                          className="space-y-2"
                        >
                          <ProductImage
                            src={src}
                            alt={t("temperature.commentPhoto")}
                            zoomOnDoubleTap
                            className="aspect-[4/3] w-full rounded-xl object-cover"
                            placeholderClassName="aspect-[4/3] w-full rounded-xl text-xs"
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
                                    commentImageDataUrls:
                                      prev.commentImageDataUrls.filter(
                                        (_url, i) => i !== pendingIndex,
                                      ),
                                  };
                                }
                                return {
                                  ...prev,
                                  commentImagePaths:
                                    prev.commentImagePaths.filter(
                                      (_path, i) => i !== index,
                                    ),
                                };
                              })
                            }
                          >
                            {t("temperature.removeCommentPhoto")}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {canAddPhoto ? (
                  <button
                    type="button"
                    className={`${appButtonNeutralFull} mt-2 border-dashed`}
                    disabled={saving}
                    onClick={() => setAddingPhoto(true)}
                  >
                    <CameraIcon className="size-4" />
                    {t("temperature.addCommentPhoto")}
                  </button>
                ) : null}
              </div>
            </>
          ) : null}

          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 space-y-2 border-t border-card-border pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {measureMode && canComplete ? (
            <button
              type="button"
              disabled={saving}
              className={`${appButtonPrimaryFull} inline-flex items-center justify-center gap-2`}
              onClick={() => void handleToggle()}
            >
              <CheckIcon className="size-4" />
              {checked
                ? t("temperature.markNotDone")
                : t("temperature.markDone")}
            </button>
          ) : null}

          {canEditSetup && setupMode ? (
            <div className={appFooterButtonGrid}>
              <CancelButton type="button" onClick={onClose} disabled={saving}>
                {t("common.cancel")}
              </CancelButton>
              <ConfirmButton
                type="button"
                className={appButtonPrimaryFull}
                busy={saving}
                disabled={!ownerCanSave}
                onClick={() => void handleSave()}
              >
                {t("common.save")}
              </ConfirmButton>
            </div>
          ) : (
            <div className={appFooterButtonGrid}>
              <CancelButton type="button" onClick={onClose} disabled={saving}>
                {t("common.cancel")}
              </CancelButton>
              <ConfirmButton
                type="button"
                className={appButtonPrimaryFull}
                busy={saving}
                disabled={!commentCanSave}
                onClick={() => void handleSaveComment()}
              >
                {t("common.save")}
              </ConfirmButton>
            </div>
          )}

          {isOwner && mode === "edit" && onRemove ? (
            <button
              type="button"
              className={appButtonDangerFull}
              disabled={saving}
              onClick={onRemove}
            >
              {t("temperature.remove")}
            </button>
          ) : null}
        </div>
      </div>

      {addingPhoto ? (
        <div className="fixed inset-0 z-[70] flex select-none flex-col overflow-y-auto bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="mx-auto flex w-full max-w-md flex-col gap-3">
            <p className="text-center text-sm font-medium text-foreground select-none">
              {t("temperature.addCommentPhoto")}
            </p>
            <CameraCapture
              autoStart
              forceInAppCamera
              captureOnPreviewTap
              confirmMode="instant"
              keepOldPicture={photoPreviews.length > 0}
              onCapture={(dataUrl) => {
                setDraft((prev) => {
                  const total =
                    prev.commentImagePaths.length +
                    prev.commentImageDataUrls.length;
                  if (total >= TEMPERATURE_MAX_COMMENT_IMAGES) return prev;
                  return {
                    ...prev,
                    commentImageDataUrls: [
                      ...prev.commentImageDataUrls,
                      dataUrl,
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
    </div>
  );
}

/** Upload pending photos; returns stored value (path, JSON array, or null). */
export async function resolveTemperatureCommentImagePath(draft: {
  commentImagePaths: string[];
  commentImageDataUrls: string[];
}): Promise<string | null> {
  const uploaded: string[] = [];
  for (const dataUrl of draft.commentImageDataUrls) {
    uploaded.push(await uploadImage(dataUrl));
  }
  return serializeCommentImagePaths([
    ...draft.commentImagePaths,
    ...uploaded,
  ]);
}
