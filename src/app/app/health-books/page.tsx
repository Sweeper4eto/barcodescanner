"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import {
  ExpiryDatePicker,
  type ExpiryDatePickerHandle,
} from "@/components/expiry-date-picker";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MenuSelect } from "@/components/menu-select";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { HealthBookListCard } from "@/components/health-book-list-card";
import { HubHealthBooksIcon } from "@/components/home-hub-icons";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { replaceApp } from "@/lib/app-navigation";
import { CARD_ICON_TILE_BORDER_CLASS } from "@/lib/card-icon";
import {
  appButtonDangerFull,
  appButtonPrimary,
  appContentMaxW,
  appFooterButtonGrid,
  appFormInput,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
} from "@/lib/app-ui";
import {
  formatHealthBookStoreCardLabel,
  formatHealthBookStoreNames,
  HEALTH_BOOKS_FEATURE_ENABLED,
  healthBookDraftCanSave,
  healthBookDraftDirty,
  isHealthBookDatePast,
  type HealthBookCandidateDto,
  type HealthBookPersonDto,
  type HealthBookStoreOption,
} from "@/lib/health-books-shared";
import { recordFormSaveEnabled } from "@/lib/record-form-save";
import { useBrowserBackStack } from "@/lib/browser-back";
import { useViewportInsets } from "@/hooks/use-viewport-insets";

type ListResponse = {
  people: HealthBookPersonDto[];
  candidates: HealthBookCandidateDto[];
  stores: HealthBookStoreOption[];
  error?: string;
};

type SheetState =
  | { mode: "create" }
  | { mode: "edit"; person: HealthBookPersonDto };

type Draft = {
  userId: string;
  name: string;
  expiresOn: string;
  storeIds: string[];
};

function emptyDraft(stores: HealthBookStoreOption[]): Draft {
  return {
    userId: "",
    name: "",
    expiresOn: "",
    storeIds: stores.map((store) => store.id),
  };
}

function draftFromPerson(person: HealthBookPersonDto): Draft {
  return {
    userId: person.userId ?? "",
    name: person.name,
    expiresOn: person.expiresOn ?? "",
    storeIds: [...person.storeIds],
  };
}

export default function HealthBooksPage() {
  const { t } = useT();
  const { ready: sessionReady, homeUser, user } = useAppSession();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<HealthBookPersonDto[]>([]);
  const [candidates, setCandidates] = useState<HealthBookCandidateDto[]>([]);
  const [stores, setStores] = useState<HealthBookStoreOption[]>([]);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft([]));
  const [removePerson, setRemovePerson] = useState<HealthBookPersonDto | null>(
    null,
  );
  const datePickerRef = useRef<ExpiryDatePickerHandle>(null);

  const managerLike =
    user?.clientRole === "OWNER" || user?.clientRole === "STORE_MANAGER";

  const closeSheet = useCallback(() => {
    if (!saving) setSheet(null);
  }, [saving]);

  useBrowserBackStack([
    { id: "health-books-sheet", open: sheet != null, close: closeSheet },
  ]);

  useEffect(() => {
    if (!HEALTH_BOOKS_FEATURE_ENABLED) {
      replaceApp("/app");
      return;
    }
    if (!sessionReady) return;
    if (homeUser || (user && !managerLike)) {
      replaceApp("/app");
    }
  }, [sessionReady, homeUser, user, managerLike]);

  const load = useCallback(async () => {
    if (!HEALTH_BOOKS_FEATURE_ENABLED) {
      setPeople([]);
      setCandidates([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/health-books", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (res.status === 403 || res.status === 404) {
        replaceApp("/app");
        return;
      }
      const data = (await res.json().catch(() => null)) as ListResponse | null;
      if (!res.ok || !data) {
        setError(t("healthBooks.loadFailed"));
        setPeople([]);
        setCandidates([]);
        return;
      }
      setPeople(Array.isArray(data.people) ? data.people : []);
      setCandidates(Array.isArray(data.candidates) ? data.candidates : []);
      setStores(Array.isArray(data.stores) ? data.stores : []);
    } catch {
      setError(t("healthBooks.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!sessionReady || homeUser || !managerLike) return;
    void load();
  }, [sessionReady, homeUser, managerLike, load]);

  function openCreate() {
    setDraft(emptyDraft(stores));
    setSheet({ mode: "create" });
  }

  function openEdit(person: HealthBookPersonDto) {
    setDraft(draftFromPerson(person));
    setSheet({ mode: "edit", person });
  }

  function selectCandidate(userId: string) {
    const candidate = candidates.find((row) => row.userId === userId);
    setDraft((prev) => ({
      ...prev,
      userId,
      name: candidate?.name ?? (userId ? prev.name : ""),
      storeIds: candidate?.storeIds.length
        ? [...candidate.storeIds]
        : stores.map((store) => store.id),
    }));
  }

  async function saveSheet() {
    if (!sheet || saving) return;
    const name = draft.name.trim();
    const flushed = datePickerRef.current?.flush() ?? null;
    const expiresOn = (flushed ?? draft.expiresOn).trim();
    if (flushed && flushed !== draft.expiresOn) {
      setDraft((prev) => ({ ...prev, expiresOn: flushed }));
    }
    const extraPersonNow =
      sheet.mode === "create" ? !draft.userId : !sheet.person.userId;
    if (
      !healthBookDraftCanSave({
        extraPerson: extraPersonNow,
        name,
        expiresOn,
        storeIds: draft.storeIds,
      })
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const body = {
        name,
        expiresOn,
        ...(sheet.mode === "create" && draft.userId
          ? { userId: draft.userId }
          : {}),
        ...(extraPersonNow ? { storeIds: draft.storeIds } : {}),
      };
      const res = await fetch(
        sheet.mode === "create"
          ? "/api/health-books"
          : `/api/health-books/${sheet.person.id}`,
        {
          method: sheet.mode === "create" ? "POST" : "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        setError(t("healthBooks.saveFailed"));
        return;
      }
      setSheet(null);
      await load();
    } catch {
      setError(t("healthBooks.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  async function confirmRemove() {
    if (!removePerson || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/health-books/${removePerson.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!res.ok) {
        setError(t("healthBooks.saveFailed"));
        return;
      }
      setRemovePerson(null);
      setSheet(null);
      await load();
    } catch {
      setError(t("healthBooks.saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  if (!HEALTH_BOOKS_FEATURE_ENABLED || !sessionReady || loading) {
    return <LoadingSpinnerPage fullScreen />;
  }

  if (homeUser || !managerLike) {
    return <LoadingSpinnerPage fullScreen />;
  }

  const extraPerson =
    sheet?.mode === "create" ? !draft.userId : Boolean(sheet && !sheet.person.userId);
  const requiredReady = healthBookDraftCanSave({
    extraPerson,
    name: draft.name,
    expiresOn: draft.expiresOn,
    storeIds: draft.storeIds,
  });
  const canSave = recordFormSaveEnabled({
    mode: sheet?.mode === "edit" ? "edit" : "create",
    requiredReady,
    dirty:
      sheet?.mode === "edit"
        ? healthBookDraftDirty(draftFromPerson(sheet.person), draft)
        : true,
  });
  const datePast = isHealthBookDatePast(draft.expiresOn);

  return (
    <div className={`${appPageShell} relative ${appListInset} pb-24 pt-1`}>
      <div className={appPageTopGlowClass} aria-hidden />
      <MobilePageHeader className="mb-2" />

      <div className="mb-3 flex items-start justify-between gap-2">
        <h1 className="min-w-0 text-2xl font-semibold text-foreground">
          {t("healthBooks.titlePage")}
        </h1>
        <button type="button" className={appButtonPrimary} onClick={openCreate}>
          + {t("healthBooks.add")}
        </button>
      </div>

      {error ? (
        <p className="mb-3 rounded-2xl border border-danger-border bg-danger/10 px-3 py-2 text-sm text-error">
          {error}
        </p>
      ) : null}

      {people.length === 0 ? (
        <p className="text-sm text-muted">{t("healthBooks.empty")}</p>
      ) : (
        <ul className="space-y-1.5">
          {people.map((person) => {
            const locationNames = formatHealthBookStoreNames(
              person.storeIds,
              stores,
            );
            const locationLabel =
              locationNames.length > 0
                ? formatHealthBookStoreCardLabel(locationNames)
                : t("team.noStores");
            return (
              <li key={person.id}>
                <HealthBookListCard
                  name={person.name}
                  locationLabel={locationLabel}
                  expiresOn={person.expiresOn}
                  onOpen={() => openEdit(person)}
                />
              </li>
            );
          })}
        </ul>
      )}

      {sheet ? (
        <div
          className="fixed inset-0 z-[70] flex flex-col bg-background"
          style={{ paddingTop: offsetTop, paddingBottom: keyboardInset }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="health-book-sheet-title"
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
                <HubHealthBooksIcon />
              </div>
              <h1
                id="health-book-sheet-title"
                className="text-2xl font-semibold text-foreground"
              >
                {sheet.mode === "create"
                  ? t("healthBooks.newPerson")
                  : t("healthBooks.editPerson")}
              </h1>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-y-contain pb-4 pr-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:h-0 [&::-webkit-scrollbar]:w-0">
              {sheet.mode === "create" ? (
                <MenuSelect
                  label={t("healthBooks.pickPerson")}
                  value={draft.userId}
                  options={[
                    { value: "", label: t("healthBooks.customPerson") },
                    ...candidates.map((candidate) => ({
                      value: candidate.userId,
                      label: candidate.name,
                    })),
                  ]}
                  onChange={selectCandidate}
                  sortByLabel
                  pinnedValues={[""]}
                  searchable={candidates.length > 6}
                  searchPlaceholder={t("healthBooks.personSearch")}
                />
              ) : null}
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-foreground">
                  {t("healthBooks.name")}
                </span>
                <input
                  className={appFormInput}
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((prev) => ({
                      ...prev,
                      name: event.target.value,
                    }))
                  }
                  onFocus={(event) => {
                    event.currentTarget.scrollIntoView({
                      block: "nearest",
                      inline: "nearest",
                    });
                  }}
                />
              </label>
              <ExpiryDatePicker
                ref={datePickerRef}
                value={draft.expiresOn}
                onChange={(expiresOn) =>
                  setDraft((prev) => ({ ...prev, expiresOn }))
                }
                allowPast
                showTypeHint={false}
                compact
                dateLabel={t("healthBooks.expiresOn")}
              />
              {datePast ? (
                <p className="text-sm text-muted">{t("healthBooks.datePast")}</p>
              ) : null}
              {extraPerson && stores.length > 1 ? (
                <div>
                  <p className="mb-1 text-sm font-semibold text-foreground">
                    {t("healthBooks.locations")}
                  </p>
                  <div className="space-y-2">
                    {stores.map((store) => {
                      const on = draft.storeIds.includes(store.id);
                      return (
                        <label
                          key={store.id}
                          className="flex items-center gap-2 rounded-xl border border-card-border px-3 py-2.5 text-sm font-semibold text-foreground"
                        >
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() =>
                              setDraft((prev) => ({
                                ...prev,
                                storeIds: on
                                  ? prev.storeIds.filter((id) => id !== store.id)
                                  : [...prev.storeIds, store.id],
                              }))
                            }
                            className="size-3.5 accent-[var(--primary)]"
                          />
                          {store.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
            <div className="shrink-0 space-y-2 border-t border-card-border pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className={appFooterButtonGrid}>
                <CancelButton type="button" disabled={saving} onClick={closeSheet}>
                  {t("common.cancel")}
                </CancelButton>
                <ConfirmButton
                  type="button"
                  busy={saving}
                  disabled={saving || !canSave}
                  onClick={() => void saveSheet()}
                >
                  {t("common.save")}
                </ConfirmButton>
              </div>
              {sheet.mode === "edit" ? (
                <button
                  type="button"
                  className={appButtonDangerFull}
                  disabled={saving}
                  onClick={() => setRemovePerson(sheet.person)}
                >
                  {t("common.delete")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {removePerson ? (
        <RemoveConfirmDialog
          title={t("healthBooks.removeTitle")}
          message={t("healthBooks.removeMessage")}
          itemLabel={removePerson.name}
          cancelLabel={t("common.cancel")}
          removeLabel={t("common.delete")}
          busy={saving}
          onCancel={() => setRemovePerson(null)}
          onConfirm={() => void confirmRemove()}
        />
      ) : null}
    </div>
  );
}
