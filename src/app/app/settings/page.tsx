"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import { PrimaryButton } from "@/components/auth-forms";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { MenuSelect } from "@/components/menu-select";
import { RemoveConfirmDialog } from "@/components/remove-confirm-dialog";
import { InfoHint } from "@/components/info-hint";
import { ScheduleHoursFields } from "@/components/schedule-hours-fields";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/components/store-selection-provider";
import {
  HubAnalyticsIcon,
  HubChecklistsIcon,
  HubDddIcon,
  HubHealthBooksIcon,
  HubIncomingIcon,
  HubScheduleIcon,
  HubTemperatureIcon,
} from "@/components/home-hub-icons";
import { AddNavIcon, TrashIcon } from "@/components/app-nav-icons";
import {
  appFooterButtonGrid,
  appListInset,
  appPageShell,
  appPageTopGlowClass,
  appToggleKnobOff,
  appToggleKnobOn,
  appToggleTrackOff,
  appToggleTrackOn,
} from "@/lib/app-ui";
import { useBrowserBackStack } from "@/lib/browser-back";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import {
  isValidScheduleHoursPair,
  SCHEDULE_ACCESS_OPTIONS,
  SCHEDULE_CLOSE_MIN,
  SCHEDULE_OPEN_MIN,
  type ScheduleAccess,
} from "@/lib/schedule";
import {
  scheduleCustomHoursAvailable,
  scheduleCustomHoursConfigured,
} from "@/lib/schedule-custom-hours-ui";
import {
  areAllModuleStoresOn,
  settingsActiveModuleIds,
  type ModuleStoreRow,
  type SettingsActiveModuleId,
  type StoreModuleKey,
} from "@/lib/store-modules";

type HoursStoreRow = {
  id: string;
  name: string;
  scheduleOpenMin: number | null;
  scheduleCloseMin: number | null;
  customHours: boolean;
};

type ModulesState = {
  scheduleEnabled: boolean;
  scheduleAccess: ScheduleAccess;
  scheduleSeeAllStores: boolean;
  scheduleDefaultOpenMin: number;
  scheduleDefaultCloseMin: number;
  scheduleHoursStores: HoursStoreRow[];
  checklists: boolean;
  temperature: boolean;
  analytics: boolean;
  healthBooks: boolean;
  ddd: boolean;
  checklistsAccount: boolean;
  temperatureAccount: boolean;
  analyticsAccount: boolean;
  healthBooksAccount: boolean;
  dddAccount: boolean;
  moduleStores: ModuleStoreRow[];
  incoming: boolean;
};

const SCHEDULE_ORDER = SCHEDULE_ACCESS_OPTIONS;

function Toggle({
  on,
  disabled,
  onClick,
  ariaLabel,
}: {
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className={on ? appToggleTrackOn : appToggleTrackOff}
    >
      <span className={on ? appToggleKnobOn : appToggleKnobOff} />
    </button>
  );
}

function ScheduleTri({
  value,
  disabled,
  onCycle,
  cap,
  ariaLabel,
}: {
  value: ScheduleAccess;
  disabled?: boolean;
  onCycle: () => void;
  cap: string;
  ariaLabel: string;
}) {
  const pos = SCHEDULE_ORDER.indexOf(value);
  const left =
    pos <= 0
      ? "left-0.5"
      : pos === 1
        ? "left-[calc(50%-0.625rem)]"
        : "left-[calc(100%-1.375rem)]";
  const active = pos > 0;

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <button
        type="button"
        role="slider"
        aria-valuemin={0}
        aria-valuemax={2}
        aria-valuenow={Math.max(0, pos)}
        aria-valuetext={cap}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={onCycle}
        className={`relative h-6 w-[3.75rem] rounded-full border p-0 ${
          active
            ? "border-primary bg-selected"
            : "border-card-border bg-transparent"
        } disabled:opacity-50`}
      >
        <span
          aria-hidden
          className={`absolute top-0.5 size-5 rounded-full bg-white transition-[left] duration-150 ${left}`}
        />
      </button>
      <span
        className={`max-w-[4.5rem] text-center text-[0.65rem] font-semibold leading-tight ${
          active ? "text-primary" : "text-muted"
        }`}
      >
        {cap}
      </span>
    </div>
  );
}

function MiniIcon({
  children,
  who,
  ownerOnly,
  moduleId,
}: {
  children: ReactNode;
  who: string;
  ownerOnly?: boolean;
  moduleId: SettingsActiveModuleId;
}) {
  return (
    <div
      className="flex w-14 flex-col items-center gap-1.5"
      data-active-module={moduleId}
    >
      <div
        data-card-icon=""
        className={`card-icon-tile flex size-12 items-center justify-center rounded-2xl border shadow-[0_6px_16px_rgb(0_0_0/0.45)] ${
          ownerOnly ? "border-primary/55" : "border-white/14"
        }`}
        style={{
          backgroundImage:
            "linear-gradient(165deg, rgb(52 211 153 / 0.28) 0%, rgb(24 24 27 / 0.98) 55%, rgb(9 9 11) 100%)",
        }}
      >
        <span className="flex h-full w-full items-center justify-center text-primary">
          {children}
        </span>
      </div>
      <span
        className={`max-w-[3.5rem] text-center text-[0.65rem] font-semibold leading-tight ${
          ownerOnly ? "text-primary" : "text-foreground/80"
        }`}
      >
        {who}
      </span>
    </div>
  );
}

export default function SettingsPage() {
  const { t } = useT();
  const { storeId, ready: storeReady } = useAppStoreId();
  const { offsetTop, keyboardInset } = useViewportInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAccountOwner, setIsAccountOwner] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [moduleDetails, setModuleDetails] = useState<StoreModuleKey | null>(
    null,
  );
  const [draftDefaultOpenMin, setDraftDefaultOpenMin] =
    useState(SCHEDULE_OPEN_MIN);
  const [draftDefaultCloseMin, setDraftDefaultCloseMin] =
    useState(SCHEDULE_CLOSE_MIN);
  const [customHoursOpen, setCustomHoursOpen] = useState(false);
  const [addStoreId, setAddStoreId] = useState("");
  const [addOpenMin, setAddOpenMin] = useState(SCHEDULE_OPEN_MIN);
  const [addCloseMin, setAddCloseMin] = useState(SCHEDULE_CLOSE_MIN);
  const [customDrafts, setCustomDrafts] = useState<
    Record<string, { openMin: number; closeMin: number }>
  >({});
  const [removeCustomStoreId, setRemoveCustomStoreId] = useState<string | null>(
    null,
  );
  const [incomingConsentOpen, setIncomingConsentOpen] = useState(false);
  const [mods, setMods] = useState<ModulesState>({
    scheduleEnabled: true,
    scheduleAccess: "private",
    scheduleSeeAllStores: false,
    scheduleDefaultOpenMin: SCHEDULE_OPEN_MIN,
    scheduleDefaultCloseMin: SCHEDULE_CLOSE_MIN,
    scheduleHoursStores: [],
    checklists: true,
    temperature: true,
    analytics: true,
    healthBooks: false,
    ddd: false,
    checklistsAccount: true,
    temperatureAccount: true,
    analyticsAccount: true,
    healthBooksAccount: false,
    dddAccount: false,
    moduleStores: [],
    incoming: false,
  });
  const closeDetails = useCallback(() => {
    setDetailsOpen(false);
    setCustomHoursOpen(false);
    setRemoveCustomStoreId(null);
  }, []);
  const closeModuleDetails = useCallback(() => {
    setModuleDetails(null);
  }, []);
  useBrowserBackStack([
    { id: "settings-schedule-details", open: detailsOpen, close: closeDetails },
    {
      id: "settings-module-details",
      open: moduleDetails != null,
      close: closeModuleDetails,
    },
    {
      id: "settings-schedule-custom-remove",
      open: removeCustomStoreId != null,
      close: () => setRemoveCustomStoreId(null),
    },
    {
      id: "settings-incoming-consent",
      open: incomingConsentOpen,
      close: () => {
        if (!saving) setIncomingConsentOpen(false);
      },
    },
  ]);

  const applyModules = useCallback((data: Partial<ModulesState>) => {
    setMods({
      scheduleEnabled: Boolean(data.scheduleEnabled),
      scheduleAccess: data.scheduleAccess ?? "private",
      scheduleSeeAllStores: Boolean(data.scheduleSeeAllStores),
      scheduleDefaultOpenMin:
        typeof data.scheduleDefaultOpenMin === "number"
          ? data.scheduleDefaultOpenMin
          : SCHEDULE_OPEN_MIN,
      scheduleDefaultCloseMin:
        typeof data.scheduleDefaultCloseMin === "number"
          ? data.scheduleDefaultCloseMin
          : SCHEDULE_CLOSE_MIN,
      scheduleHoursStores: Array.isArray(data.scheduleHoursStores)
        ? data.scheduleHoursStores
        : [],
      checklists: Boolean(data.checklists),
      temperature: Boolean(data.temperature),
      analytics: data.analytics !== false,
      healthBooks: Boolean(data.healthBooks),
      ddd: Boolean(data.ddd),
      checklistsAccount: data.checklistsAccount !== false,
      temperatureAccount: data.temperatureAccount !== false,
      analyticsAccount: data.analyticsAccount !== false,
      healthBooksAccount: data.healthBooksAccount === true,
      dddAccount: data.dddAccount === true,
      moduleStores: Array.isArray(data.moduleStores) ? data.moduleStores : [],
      incoming: data.incoming === true,
    });
  }, []);

  const load = useCallback(async () => {
    if (!storeReady) return;
    if (!storeId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const meRes = await fetch("/api/auth/me", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const meData = await meRes.json().catch(() => null);
      const role = meData?.user?.clientRole as string | undefined;
      const canEdit = role === "OWNER" || role === "STORE_MANAGER";
      setIsAccountOwner(role === "OWNER");
      if (!canEdit) {
        setForbidden(true);
        setLoading(false);
        return;
      }

      const res = await fetch(
        `/api/settings/modules?storeId=${encodeURIComponent(storeId)}`,
        { credentials: "same-origin", cache: "no-store" },
      );
      if (res.status === 403) {
        setForbidden(true);
        setLoading(false);
        return;
      }
      if (!res.ok) {
        setError(t("settings.loadFailed"));
        setLoading(false);
        return;
      }
      const data = (await res.json()) as ModulesState & { homeUser?: boolean };
      applyModules(data);
      setForbidden(false);
    } catch {
      setError(t("settings.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [storeId, storeReady, t, applyModules]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(body: Record<string, unknown>) {
    if (!storeId || saving) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/modules", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, ...body }),
      });
      if (res.status === 403) {
        setForbidden(true);
        return;
      }
      if (!res.ok) {
        setError(t("settings.saveFailed"));
        return;
      }
      const data = (await res.json()) as ModulesState;
      applyModules(data);
      return data;
    } catch {
      setError(t("settings.saveFailed"));
      return null;
    } finally {
      setSaving(false);
    }
  }

  const allHoursStores = useMemo((): HoursStoreRow[] => {
    if (mods.scheduleHoursStores.length > 0) return mods.scheduleHoursStores;
    if (!storeId) return [];
    return [
      {
        id: storeId,
        name: t("settings.scheduleCustomStore"),
        scheduleOpenMin: null,
        scheduleCloseMin: null,
        customHours: false,
      },
    ];
  }, [mods.scheduleHoursStores, storeId, t]);

  const configuredCustomStores = useMemo(
    () => scheduleCustomHoursConfigured(allHoursStores),
    [allHoursStores],
  );

  const availableCustomStores = useMemo(
    () => scheduleCustomHoursAvailable(allHoursStores),
    [allHoursStores],
  );

  const addStoreOptions = useMemo(
    () =>
      availableCustomStores.map((store) => ({
        value: store.id,
        label: store.name,
      })),
    [availableCustomStores],
  );

  const removeCustomStore = useMemo(
    () =>
      allHoursStores.find((store) => store.id === removeCustomStoreId) ?? null,
    [allHoursStores, removeCustomStoreId],
  );

  function resetAddDraft(defaults?: {
    openMin: number;
    closeMin: number;
  }) {
    setAddStoreId("");
    setAddOpenMin(defaults?.openMin ?? mods.scheduleDefaultOpenMin);
    setAddCloseMin(defaults?.closeMin ?? mods.scheduleDefaultCloseMin);
  }

  function syncCustomDrafts(stores: HoursStoreRow[]) {
    const next: Record<string, { openMin: number; closeMin: number }> = {};
    for (const store of scheduleCustomHoursConfigured(stores)) {
      next[store.id] = {
        openMin: store.scheduleOpenMin!,
        closeMin: store.scheduleCloseMin!,
      };
    }
    setCustomDrafts(next);
  }

  function openCustomHours() {
    resetAddDraft({
      openMin: mods.scheduleDefaultOpenMin,
      closeMin: mods.scheduleDefaultCloseMin,
    });
    syncCustomDrafts(allHoursStores);
    setCustomHoursOpen(true);
  }

  async function addCustomHours() {
    if (!addStoreId) return;
    if (!isValidScheduleHoursPair(addOpenMin, addCloseMin)) return;
    const saved = await patch({
      scheduleHoursStoreId: addStoreId,
      scheduleStoreOpenMin: addOpenMin,
      scheduleStoreCloseMin: addCloseMin,
    });
    if (!saved) return;
    setCustomDrafts((prev) => ({
      ...prev,
      [addStoreId]: { openMin: addOpenMin, closeMin: addCloseMin },
    }));
    resetAddDraft({
      openMin: mods.scheduleDefaultOpenMin,
      closeMin: mods.scheduleDefaultCloseMin,
    });
  }

  async function confirmRemoveCustomHours() {
    if (!removeCustomStoreId) return;
    const targetId = removeCustomStoreId;
    const saved = await patch({
      scheduleHoursStoreId: targetId,
      scheduleStoreOpenMin: null,
      scheduleStoreCloseMin: null,
    });
    if (!saved) return;
    setCustomDrafts((prev) => {
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    setRemoveCustomStoreId(null);
  }

  function customHoursDirty(
    store: HoursStoreRow,
    draft: { openMin: number; closeMin: number },
  ): boolean {
    return (
      draft.openMin !== store.scheduleOpenMin ||
      draft.closeMin !== store.scheduleCloseMin
    );
  }

  async function saveCustomHoursEdit(storeIdValue: string) {
    const draft = customDrafts[storeIdValue];
    if (!draft) return;
    if (!isValidScheduleHoursPair(draft.openMin, draft.closeMin)) return;
    await patch({
      scheduleHoursStoreId: storeIdValue,
      scheduleStoreOpenMin: draft.openMin,
      scheduleStoreCloseMin: draft.closeMin,
    });
  }

  function cycleSchedule() {
    if (!mods.scheduleEnabled || saving) return;
    const cur = SCHEDULE_ORDER.indexOf(mods.scheduleAccess);
    const next = SCHEDULE_ORDER[(cur + 1) % SCHEDULE_ORDER.length]!;
    void patch({ scheduleAccess: next });
  }

  const scheduleCap =
    mods.scheduleAccess === "disabled"
      ? t("settings.schedOff")
      : mods.scheduleAccess === "private"
        ? t("settings.schedPrivate")
        : t("settings.schedPublic");

  if (loading) {
    return <LoadingSpinnerPage />;
  }

  return (
    <div className={`relative ${appPageShell} px-3 pb-8 pt-1`}>
      <div className={appPageTopGlowClass} />
      <MobilePageHeader className="mb-2" />

      <div className={`relative ${appListInset}`}>
        <h1 className="text-2xl font-semibold text-foreground">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("settings.scope")}</p>
      </div>

      {forbidden ? (
        <p className={`relative mt-6 text-sm text-muted ${appListInset}`}>
          {t("settings.managersOnly")}
        </p>
      ) : (
        <>
          {error ? (
            <p className={`relative mt-3 text-sm text-danger ${appListInset}`}>
              {error}
            </p>
          ) : null}

          <div className={`relative mt-4 ${appListInset}`}>
            <div className="overflow-hidden rounded-2xl border border-card-border">
              <div className="flex items-start justify-between gap-3 border-b border-card-border px-3.5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-semibold text-foreground">
                      {t("settings.modSchedule")}
                    </p>
                    <InfoHint
                      title={t("settings.modScheduleInfoTitle")}
                      body={t("settings.modScheduleInfoBody")}
                    />
                  </div>
                  {mods.scheduleEnabled &&
                  mods.scheduleAccess !== "disabled" ? (
                    <button
                      type="button"
                      className="mt-1.5 text-sm font-semibold text-primary disabled:opacity-50"
                      disabled={saving}
                      onClick={() => {
                        setModuleDetails(null);
                        setDraftDefaultOpenMin(mods.scheduleDefaultOpenMin);
                        setDraftDefaultCloseMin(mods.scheduleDefaultCloseMin);
                        setCustomHoursOpen(false);
                        setDetailsOpen(true);
                      }}
                    >
                      {t("settings.scheduleDetails")}
                    </button>
                  ) : null}
                </div>
                <ScheduleTri
                  value={
                    mods.scheduleEnabled ? mods.scheduleAccess : "disabled"
                  }
                  disabled={!mods.scheduleEnabled || saving}
                  onCycle={cycleSchedule}
                  cap={
                    mods.scheduleEnabled
                      ? scheduleCap
                      : t("settings.schedOff")
                  }
                  ariaLabel={t("settings.modSchedule")}
                />
              </div>

              {/* Account master + Details. Extra settings go above the store list. Stores stay last. */}
              {(
                [
                  {
                    key: "analytics" as const,
                    title: t("settings.modAnalytics"),
                    hint: t("settings.modAnalyticsHint"),
                    infoTitle: t("settings.modAnalyticsInfoTitle"),
                    infoBody: t("settings.modAnalyticsInfoBody"),
                    accountOn: mods.analyticsAccount,
                    accountField: "analyticsAccount",
                  },
                  {
                    key: "checklists" as const,
                    title: t("settings.modChecklists"),
                    hint: t("settings.modChecklistsHint"),
                    infoTitle: t("settings.modChecklistsInfoTitle"),
                    infoBody: t("settings.modChecklistsInfoBody"),
                    accountOn: mods.checklistsAccount,
                    accountField: "checklistsAccount",
                  },
                  {
                    key: "temperature" as const,
                    title: t("settings.modTemp"),
                    hint: t("settings.modTempHint"),
                    infoTitle: t("settings.modTempInfoTitle"),
                    infoBody: t("settings.modTempInfoBody"),
                    accountOn: mods.temperatureAccount,
                    accountField: "temperatureAccount",
                  },
                  {
                    key: "healthBooks" as const,
                    title: t("settings.modHealthBooks"),
                    hint: t("settings.modHealthBooksHint"),
                    infoTitle: t("settings.modHealthBooksInfoTitle"),
                    infoBody: t("settings.modHealthBooksInfoBody"),
                    accountOn: mods.healthBooksAccount,
                    accountField: "healthBooksAccount",
                  },
                  {
                    key: "ddd" as const,
                    title: t("settings.modDdd"),
                    hint: t("settings.modDddHint"),
                    infoTitle: t("settings.modDddInfoTitle"),
                    infoBody: t("settings.modDddInfoBody"),
                    accountOn: mods.dddAccount,
                    accountField: "dddAccount",
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 border-b border-card-border px-3.5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-foreground">
                        {row.title}
                      </p>
                      <InfoHint title={row.infoTitle} body={row.infoBody} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{row.hint}</p>
                    {row.accountOn ? (
                      <button
                        type="button"
                        className="mt-1.5 text-sm font-semibold text-primary disabled:opacity-50"
                        disabled={saving}
                        onClick={() => {
                          closeDetails();
                          setModuleDetails(row.key);
                        }}
                      >
                        {t("settings.scheduleDetails")}
                      </button>
                    ) : null}
                  </div>
                  <Toggle
                    on={row.accountOn}
                    disabled={saving || !isAccountOwner}
                    ariaLabel={row.title}
                    onClick={() =>
                      void patch({ [row.accountField]: !row.accountOn })
                    }
                  />
                </div>
              ))}

              <div className="flex items-center justify-between gap-3 px-3.5 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-semibold text-foreground">
                      {t("settings.modIncoming")}
                    </p>
                    <InfoHint
                      title={t("settings.modIncomingInfoTitle")}
                      body={t("settings.modIncomingInfoBody")}
                    />
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    {t("settings.modIncomingHint")}
                  </p>
                </div>
                <Toggle
                  on={mods.incoming}
                  disabled={saving || !isAccountOwner}
                  ariaLabel={t("settings.modIncoming")}
                  onClick={() => {
                    if (mods.incoming) {
                      void patch({ incomingAccount: false });
                      return;
                    }
                    setIncomingConsentOpen(true);
                  }}
                />
              </div>
            </div>
          </div>

          <div
            className={`relative mt-4 rounded-2xl border border-dashed border-card-border px-3 py-3 ${appListInset}`}
          >
            <p className="mb-2.5 text-[0.7rem] font-semibold uppercase tracking-wide text-muted">
              {t("settings.activeTitle")}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {settingsActiveModuleIds({
                scheduleEnabled: mods.scheduleEnabled,
                scheduleAccess: mods.scheduleAccess,
                analyticsAccount: mods.analyticsAccount,
                checklistsAccount: mods.checklistsAccount,
                temperatureAccount: mods.temperatureAccount,
                healthBooksAccount: mods.healthBooksAccount,
                dddAccount: mods.dddAccount,
                incoming: mods.incoming,
              }).map((moduleId) => {
                if (moduleId === "schedule") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={
                        mods.scheduleAccess === "public"
                          ? t("settings.whoAll")
                          : t("settings.whoOwners")
                      }
                      ownerOnly={mods.scheduleAccess === "private"}
                    >
                      <HubScheduleIcon />
                    </MiniIcon>
                  );
                }
                if (moduleId === "analytics") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={t("settings.whoOwners")}
                      ownerOnly
                    >
                      <HubAnalyticsIcon />
                    </MiniIcon>
                  );
                }
                if (moduleId === "checklists") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={t("settings.whoAll")}
                    >
                      <HubChecklistsIcon />
                    </MiniIcon>
                  );
                }
                if (moduleId === "temperature") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={t("settings.whoAll")}
                    >
                      <HubTemperatureIcon />
                    </MiniIcon>
                  );
                }
                if (moduleId === "healthBooks") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={t("settings.whoOwnersManagers")}
                      ownerOnly
                    >
                      <HubHealthBooksIcon />
                    </MiniIcon>
                  );
                }
                if (moduleId === "ddd") {
                  return (
                    <MiniIcon
                      key={moduleId}
                      moduleId={moduleId}
                      who={t("settings.whoOwnersManagers")}
                      ownerOnly
                    >
                      <HubDddIcon />
                    </MiniIcon>
                  );
                }
                return (
                  <MiniIcon
                    key={moduleId}
                    moduleId={moduleId}
                    who={t("settings.whoAll")}
                  >
                    <HubIncomingIcon />
                  </MiniIcon>
                );
              })}
            </div>
          </div>

          {detailsOpen ? (
            <div
              className="fixed inset-x-0 z-[70] flex items-end justify-center bg-black/60 px-3 sm:items-center"
              style={{ top: offsetTop, bottom: keyboardInset }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="schedule-details-title"
              onClick={() => {
                if (!saving) closeDetails();
              }}
            >
              <div
                className="mb-3 w-full max-w-sm rounded-2xl border border-card-border bg-background px-4 pb-4 pt-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:mb-0"
                onClick={(event) => event.stopPropagation()}
              >
                <h2
                  id="schedule-details-title"
                  className="text-center text-lg font-semibold text-foreground"
                >
                  {t("settings.scheduleDetailsTitle")}
                </h2>
                {mods.scheduleAccess !== "disabled" ? (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <p className="text-sm font-medium text-foreground">
                        {t("settings.scheduleSeeAllStores")}
                      </p>
                      <InfoHint
                        title={t("settings.scheduleSeeAllInfoTitle")}
                        body={t("settings.scheduleSeeAllInfoBody")}
                      />
                    </div>
                    <div
                      role="radiogroup"
                      aria-label={t("settings.scheduleSeeAllStores")}
                      className="inline-flex shrink-0 rounded-lg border border-card-border p-0.5"
                    >
                      {(
                        [
                          {
                            value: true,
                            label: t("settings.scheduleSeeAllOn"),
                          },
                          {
                            value: false,
                            label: t("settings.scheduleSeeAllOff"),
                          },
                        ] as const
                      ).map((option) => {
                        const active =
                          option.value === mods.scheduleSeeAllStores;
                        return (
                          <button
                            key={String(option.value)}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            disabled={saving}
                            onClick={() => {
                              if (option.value === mods.scheduleSeeAllStores) {
                                return;
                              }
                              void patch({
                                scheduleSeeAllStores: option.value,
                              });
                            }}
                            className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                              active
                                ? "bg-primary/15 text-primary"
                                : "text-muted hover:text-foreground"
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <div className="mt-4">
                  <p className="text-sm font-medium text-foreground">
                    {t("settings.scheduleDefaultHours")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {t("settings.scheduleDefaultHoursHint")}
                  </p>
                  <div className="mt-2">
                    <ScheduleHoursFields
                      openMin={draftDefaultOpenMin}
                      closeMin={draftDefaultCloseMin}
                      fromLabel={t("schedule.shiftFrom")}
                      toLabel={t("schedule.shiftTo")}
                      disabled={saving}
                      onChange={(next) => {
                        setDraftDefaultOpenMin(next.openMin);
                        setDraftDefaultCloseMin(next.closeMin);
                      }}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <button
                    type="button"
                    className="text-sm font-semibold text-primary disabled:opacity-50"
                    disabled={saving || allHoursStores.length === 0}
                    onClick={() => {
                      if (customHoursOpen) {
                        setCustomHoursOpen(false);
                        setRemoveCustomStoreId(null);
                        return;
                      }
                      openCustomHours();
                    }}
                  >
                    {t("settings.scheduleCustomHours")}
                  </button>
                </div>

                {customHoursOpen ? (
                  <div className="mt-3 space-y-3">
                    {configuredCustomStores.map((store) => {
                      const draft = customDrafts[store.id] ?? {
                        openMin: store.scheduleOpenMin!,
                        closeMin: store.scheduleCloseMin!,
                      };
                      const dirty = customHoursDirty(store, draft);
                      const canSave =
                        dirty &&
                        isValidScheduleHoursPair(draft.openMin, draft.closeMin);
                      return (
                        <div
                          key={store.id}
                          className="space-y-2 rounded-xl border border-card-border px-3 py-3"
                        >
                          <div className="flex items-center gap-2">
                            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
                              {store.name}
                            </p>
                            <button
                              type="button"
                              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-danger-border text-danger disabled:opacity-50"
                              disabled={saving}
                              aria-label={t(
                                "settings.scheduleClearCustomHours",
                              )}
                              onClick={() => setRemoveCustomStoreId(store.id)}
                            >
                              <TrashIcon className="size-4" />
                            </button>
                          </div>
                          <ScheduleHoursFields
                            openMin={draft.openMin}
                            closeMin={draft.closeMin}
                            fromLabel={t("schedule.shiftFrom")}
                            toLabel={t("schedule.shiftTo")}
                            disabled={saving}
                            onChange={(next) => {
                              setCustomDrafts((prev) => ({
                                ...prev,
                                [store.id]: next,
                              }));
                            }}
                          />
                          {dirty ? (
                            <button
                              type="button"
                              className="w-full rounded-xl border border-primary px-3 py-2.5 text-sm font-semibold text-primary disabled:opacity-50"
                              disabled={saving || !canSave}
                              onClick={() => void saveCustomHoursEdit(store.id)}
                            >
                              {t("common.save")}
                            </button>
                          ) : null}
                        </div>
                      );
                    })}

                    {addStoreOptions.length > 0 ? (
                      <div className="space-y-2 rounded-xl border border-dashed border-card-border px-3 py-3">
                        <div className="flex items-end gap-2">
                          <div className="min-w-0 flex-1">
                            <MenuSelect
                              label={t("settings.scheduleCustomStore")}
                              value={addStoreId}
                              options={addStoreOptions}
                              onChange={setAddStoreId}
                              disabled={saving}
                              placeholder={t(
                                "settings.scheduleCustomStorePlaceholder",
                              )}
                              searchable={addStoreOptions.length > 8}
                            />
                          </div>
                          <button
                            type="button"
                            className="mb-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary text-primary disabled:opacity-50"
                            disabled={
                              saving ||
                              !addStoreId ||
                              !isValidScheduleHoursPair(addOpenMin, addCloseMin)
                            }
                            aria-label={t("settings.scheduleCustomHoursAdd")}
                            onClick={() => void addCustomHours()}
                          >
                            <AddNavIcon className="size-4" />
                          </button>
                        </div>
                        <ScheduleHoursFields
                          openMin={addOpenMin}
                          closeMin={addCloseMin}
                          fromLabel={t("schedule.shiftFrom")}
                          toLabel={t("schedule.shiftTo")}
                          disabled={saving || !addStoreId}
                          onChange={(next) => {
                            setAddOpenMin(next.openMin);
                            setAddCloseMin(next.closeMin);
                          }}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-4">
                  <PrimaryButton
                    type="button"
                    disabled={
                      saving ||
                      !isValidScheduleHoursPair(
                        draftDefaultOpenMin,
                        draftDefaultCloseMin,
                      )
                    }
                    onClick={() => {
                      void (async () => {
                        const defaultChanged =
                          draftDefaultOpenMin !==
                            mods.scheduleDefaultOpenMin ||
                          draftDefaultCloseMin !==
                            mods.scheduleDefaultCloseMin;
                        if (defaultChanged) {
                          const saved = await patch({
                            scheduleDefaultOpenMin: draftDefaultOpenMin,
                            scheduleDefaultCloseMin: draftDefaultCloseMin,
                          });
                          if (!saved) return;
                        }
                        closeDetails();
                      })();
                    }}
                  >
                    {t("settings.scheduleDetailsClose")}
                  </PrimaryButton>
                </div>
              </div>
            </div>
          ) : null}

          {moduleDetails ? (
            <div
              className="fixed inset-x-0 z-[70] flex items-end justify-center bg-black/60 px-3 sm:items-center"
              style={{ top: offsetTop, bottom: keyboardInset }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="module-details-title"
              onClick={() => {
                if (!saving) closeModuleDetails();
              }}
            >
              <div
                className="mb-3 w-full max-w-sm rounded-2xl border border-card-border bg-background px-4 pb-4 pt-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:mb-0"
                onClick={(event) => event.stopPropagation()}
              >
                <h2
                  id="module-details-title"
                  className="text-center text-lg font-semibold text-foreground"
                >
                  {moduleDetails === "analytics"
                    ? t("settings.modAnalytics")
                    : moduleDetails === "checklists"
                      ? t("settings.modChecklists")
                      : moduleDetails === "healthBooks"
                        ? t("settings.modHealthBooks")
                        : moduleDetails === "ddd"
                          ? t("settings.modDdd")
                          : t("settings.modTemp")}
                </h2>
                {/* Extra module settings belong here, above the store list. */}
                <div data-settings-details-extra />
                <div data-settings-details-stores className="mt-4">
                  <p className="text-center text-sm text-muted">
                    {t("settings.moduleLocationsHint")}
                  </p>
                  <div className="mt-3 max-h-[50vh] space-y-2 overflow-y-auto">
                    {mods.moduleStores.length === 0 ? (
                      <p className="text-sm text-muted">
                        {t("settings.moduleNoLocations")}
                      </p>
                    ) : (
                      <>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-primary/45 px-3 py-2.5">
                          <p className="min-w-0 truncate text-sm font-semibold text-foreground">
                            {t("settings.moduleLocationsAll")}
                          </p>
                          <Toggle
                            on={areAllModuleStoresOn(
                              mods.moduleStores,
                              moduleDetails,
                            )}
                            disabled={saving}
                            ariaLabel={`${t("settings.moduleLocationsAll")} ${
                              moduleDetails === "analytics"
                                ? t("settings.modAnalytics")
                                : moduleDetails === "checklists"
                                  ? t("settings.modChecklists")
                                  : moduleDetails === "healthBooks"
                                    ? t("settings.modHealthBooks")
                                    : moduleDetails === "ddd"
                                      ? t("settings.modDdd")
                                      : t("settings.modTemp")
                            }`}
                            onClick={() => {
                              const allOn = areAllModuleStoresOn(
                                mods.moduleStores,
                                moduleDetails,
                              );
                              const allField =
                                moduleDetails === "analytics"
                                  ? "analyticsAll"
                                  : moduleDetails === "checklists"
                                    ? "checklistsAll"
                                    : moduleDetails === "healthBooks"
                                      ? "healthBooksAll"
                                      : moduleDetails === "ddd"
                                        ? "dddAll"
                                        : "temperatureAll";
                              void patch({ [allField]: !allOn });
                            }}
                          />
                        </div>
                        {mods.moduleStores.map((store) => {
                          const on = store[moduleDetails];
                          return (
                            <div
                              key={store.id}
                              className="flex items-center justify-between gap-3 rounded-xl border border-card-border px-3 py-2.5"
                            >
                              <p className="min-w-0 truncate text-sm font-semibold text-foreground">
                                {store.name}
                              </p>
                              <Toggle
                                on={on}
                                disabled={saving}
                                ariaLabel={`${store.name} ${
                                  moduleDetails === "analytics"
                                    ? t("settings.modAnalytics")
                                    : moduleDetails === "checklists"
                                      ? t("settings.modChecklists")
                                      : moduleDetails === "healthBooks"
                                        ? t("settings.modHealthBooks")
                                        : moduleDetails === "ddd"
                                          ? t("settings.modDdd")
                                          : t("settings.modTemp")
                                }`}
                                onClick={() =>
                                  void patch({
                                    moduleStoreId: store.id,
                                    [moduleDetails]: !on,
                                  })
                                }
                              />
                            </div>
                          );
                        })}
                      </>
                    )}
                  </div>
                </div>
                <div className="mt-4">
                  <PrimaryButton
                    type="button"
                    disabled={saving}
                    onClick={closeModuleDetails}
                  >
                    {t("settings.scheduleDetailsClose")}
                  </PrimaryButton>
                </div>
              </div>
            </div>
          ) : null}

          {removeCustomStore ? (
            <RemoveConfirmDialog
              title={t("settings.scheduleClearCustomTitle")}
              message={t("settings.scheduleClearCustomMessage")}
              itemLabel={removeCustomStore.name}
              cancelLabel={t("common.cancel")}
              removeLabel={t("common.delete")}
              busy={saving}
              onCancel={() => setRemoveCustomStoreId(null)}
              onConfirm={() => void confirmRemoveCustomHours()}
            />
          ) : null}

          {incomingConsentOpen ? (
            <div
              className="fixed inset-x-0 z-[80] flex items-end justify-center bg-black/60 px-3 sm:items-center"
              style={{ top: offsetTop, bottom: keyboardInset }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="incoming-consent-title"
              onClick={() => {
                if (!saving) setIncomingConsentOpen(false);
              }}
            >
              <div
                className="mb-3 w-full max-w-sm rounded-2xl border border-card-border bg-background px-4 pb-4 pt-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:mb-0"
                onClick={(event) => event.stopPropagation()}
              >
                <h2
                  id="incoming-consent-title"
                  className="text-center text-lg font-semibold text-foreground"
                >
                  {t("settings.incomingConsentTitle")}
                </h2>
                <p className="mt-3 text-center text-sm text-muted">
                  {t("settings.incomingConsentBody")}
                </p>
                <div className={`mt-4 ${appFooterButtonGrid}`}>
                  <CancelButton
                    type="button"
                    disabled={saving}
                    onClick={() => setIncomingConsentOpen(false)}
                  >
                    {t("settings.incomingConsentRefuse")}
                  </CancelButton>
                  <ConfirmButton
                    type="button"
                    busy={saving}
                    disabled={saving}
                    onClick={() => {
                      void (async () => {
                        const saved = await patch({
                          incomingAccount: true,
                          incomingConsent: true,
                        });
                        if (saved) setIncomingConsentOpen(false);
                      })();
                    }}
                  >
                    {t("settings.incomingConsentAgree")}
                  </ConfirmButton>
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
