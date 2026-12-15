"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ActionFlash } from "@/components/action-flash";
import { LoadingSpinnerPage } from "@/components/loading-spinner";
import { MobilePageHeader } from "@/components/mobile-page-header";
import {
  AddNavIcon,
  ChevronBackIcon,
  ChevronRightIcon,
  SaveDiskIcon,
} from "@/components/app-nav-icons";
import { useAppSession } from "@/components/app-session-provider";
import { useT } from "@/components/i18n-provider";
import { useAppStoreId } from "@/hooks/use-app-store-id";
import {
  appButtonNeutral,
  appChromeInset,
  appListInset,
  appPageShell,
} from "@/lib/app-ui";
import { useBrowserBackStack } from "@/lib/browser-back";
import {
  addDaysYmd,
  defaultScheduleHours,
  formatMinutesAsClock,
  mondayOfWeek,
  parseYmd,
  scheduleBoardGridTemplate,
  scheduleBoardJustifyClass,
  scheduleBoardRowSpan,
  scheduleBoardRowsTemplate,
  scheduleCoverageRatio,
  scheduleSheetPeopleForDay,
  scheduleStaffColor,
  scheduleStaffColorMap,
} from "@/lib/schedule";
import {
  downloadScheduleMultiStoreWeekPng,
  openScheduleMultiStoreWeekPrint,
  preloadScheduleExportLogo,
  type ScheduleStoreWeekSlice,
  type ScheduleWeekPrintLabels,
} from "@/lib/schedule-week-print";
import {
  applyPointerTap,
  emptyDoubleTapState,
} from "@/lib/double-tap";
import { useViewportInsets } from "@/hooks/use-viewport-insets";
import {
  ScheduleAddShiftSheet,
  type ScheduleAddShiftDraft,
} from "@/components/schedule-add-shift-sheet";
import {
  SchedulePicturePreview,
  ScheduleSaveFormatDialog,
} from "@/components/schedule-export-sheets";
import { DayCalendarPicker } from "@/components/day-calendar-picker";

const LONG_PRESS_MS = 450;

type Staff = {
  id: string;
  username: string;
  displayName?: string | null;
  clientRole: string | null;
};
type Shift = {
  id: string;
  userId: string;
  dayIndex: number;
  startMin: number;
  endMin: number;
};
type DayState = {
  dayIndex: number;
  mode: "auto" | "manual";
  status: "DRAFT" | "FINALIZED";
  finalizedAt: string | null;
  excludedUserIds: string[];
};
type WeekPayload = {
  week: {
    id: string;
    storeId: string;
    weekStart: string;
  };
  days: DayState[];
  staff: Staff[];
  shifts: Shift[];
  hours?: { openMin: number; closeMin: number };
  me: { userId: string; isOwner: boolean };
};

type StoreWeek = {
  storeId: string;
  storeName: string;
  data: WeekPayload;
};

const DAY_FULL_LABELS = [
  "schedule.dayMonFull",
  "schedule.dayTueFull",
  "schedule.dayWedFull",
  "schedule.dayThuFull",
  "schedule.dayFriFull",
  "schedule.daySatFull",
  "schedule.daySunFull",
] as const;

function formatYmdDot(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return `${d}.${m}.${y}`;
}

function formatDayShort(ymd: string): string {
  const [, m, d] = ymd.split("-");
  return `${d}.${m}`;
}

function todayDayIndex(): number {
  const d = new Date().getDay();
  return d === 0 ? 6 : d - 1;
}

function staffLabel(person: Staff): string {
  return person.displayName?.trim() || person.username;
}

function SchedulePageInner() {
  const { t } = useT();
  const { storeId, ready: storeReady } = useAppStoreId();
  const { user: sessionUser } = useAppSession();
  const [weekStart, setWeekStart] = useState(() => mondayOfWeek());
  const [dayIndex, setDayIndex] = useState(() => todayDayIndex());
  const [focusStoreId, setFocusStoreId] = useState<string | null>(null);
  const [selectedStoreIds, setSelectedStoreIds] = useState<string[]>([]);
  const [storeWeeks, setStoreWeeks] = useState<StoreWeek[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [saveFormatOpen, setSaveFormatOpen] = useState(false);
  const [savingExport, setSavingExport] = useState(false);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [picturePreview, setPicturePreview] = useState<{
    url: string;
    filename: string;
  } | null>(null);
  const [addTarget, setAddTarget] = useState<{
    storeId: string;
    dayIndex: number;
    intent: "add" | "edit";
  } | null>(null);
  const { offsetTop, keyboardInset } = useViewportInsets();
  const clearFlash = useCallback(() => setFlashMessage(null), []);
  const closePicturePreview = useCallback(() => {
    setPicturePreview((current) => {
      if (current) URL.revokeObjectURL(current.url);
      return null;
    });
  }, []);
  const closeAddSheet = useCallback(() => {
    setAddTarget(null);
    setSheetError(null);
  }, []);
  const clearExportSelection = useCallback(() => {
    setSelectedStoreIds([]);
  }, []);
  const selectionMode = selectedStoreIds.length > 0;
  const longPressTimer = useRef<number | null>(null);
  const longPressTriggered = useRef(false);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const dayTapState = useRef(emptyDoubleTapState());
  const clearLongPress = useCallback(() => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);
  useBrowserBackStack([
    {
      id: "schedule-picture",
      open: picturePreview !== null,
      close: closePicturePreview,
    },
    {
      id: "schedule-add-shift",
      open: addTarget !== null,
      close: closeAddSheet,
    },
    {
      id: "schedule-export-select",
      open: selectionMode,
      close: clearExportSelection,
    },
  ]);
  const abortRef = useRef<AbortController | null>(null);
  const fetchGenerationRef = useRef(0);

  useEffect(() => {
    setWeekStart(mondayOfWeek());
    setDayIndex(todayDayIndex());
  }, []);

  useEffect(() => {
    preloadScheduleExportLogo();
  }, []);

  useEffect(() => {
    if (!focusStoreId && storeId) setFocusStoreId(storeId);
  }, [storeId, focusStoreId]);

  const load = useCallback(async () => {
    if (!storeReady) return;
    const generation = ++fetchGenerationRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const boardRes = await fetch(
        `/api/schedule/board-stores?storeId=${encodeURIComponent(storeId ?? "")}`,
        { cache: "no-store", signal: controller.signal },
      );
      const boardJson = (await boardRes.json()) as {
        stores?: Array<{ id: string; name: string; canEdit: boolean }>;
        error?: string;
      };
      if (!boardRes.ok) {
        setStoreWeeks([]);
        setError(boardJson.error ?? t("schedule.loadFailed"));
        return;
      }
      const boardStores = boardJson.stores ?? [];
      if (boardStores.length === 0) {
        setStoreWeeks([]);
        setError(t("schedule.featureDisabled"));
        return;
      }
      const results = await Promise.all(
        boardStores.map(async (store) => {
          const res = await fetch(
            `/api/schedule?storeId=${encodeURIComponent(store.id)}&weekStart=${encodeURIComponent(weekStart)}`,
            { cache: "no-store", signal: controller.signal },
          );
          const json = (await res.json()) as WeekPayload & { error?: string };
          if (!res.ok) return null;
          return {
            storeId: store.id,
            storeName: store.name,
            data: {
              ...json,
              me: { ...json.me, isOwner: store.canEdit },
            },
          } satisfies StoreWeek;
        }),
      );
      if (generation !== fetchGenerationRef.current) return;
      const next = results.filter((row): row is StoreWeek => Boolean(row));
      setStoreWeeks(next);
      if (next.length === 0) {
        setError(t("schedule.featureDisabled"));
      }
    } catch (loadError) {
      if (loadError instanceof DOMException && loadError.name === "AbortError") {
        return;
      }
      if (generation !== fetchGenerationRef.current) return;
      setError(t("schedule.loadFailed"));
      setStoreWeeks([]);
    } finally {
      if (generation === fetchGenerationRef.current) setLoading(false);
    }
  }, [storeReady, storeId, weekStart, t]);

  useEffect(() => {
    if (!storeReady) return;
    void load();
  }, [storeReady, load]);

  const focusWeek = useMemo(() => {
    const id = focusStoreId ?? storeId;
    return (
      storeWeeks.find((row) => row.storeId === id) ?? storeWeeks[0] ?? null
    );
  }, [storeWeeks, focusStoreId, storeId]);

  const staffColorById = useMemo(
    () =>
      scheduleStaffColorMap(
        storeWeeks.flatMap((row) => [
          ...row.data.staff.map((person) => person.id),
          ...row.data.shifts.map((shift) => shift.userId),
        ]),
      ),
    [storeWeeks],
  );

  const isOwner = Boolean(focusWeek?.data.me.isOwner);

  function patchStoreWeek(storeIdValue: string, data: WeekPayload) {
    setStoreWeeks((prev) =>
      prev.map((row) =>
        row.storeId === storeIdValue ? { ...row, data } : row,
      ),
    );
  }

  async function saveDayShifts(
    targetStoreId: string,
    targetDayIndex: number,
    nextShifts: Array<{
      userId: string;
      dayIndex: number;
      startMin: number;
      endMin: number;
    }>,
  ): Promise<boolean> {
    setSaving(true);
    setSheetError(null);
    setError(null);
    try {
      const res = await fetch("/api/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId: targetStoreId,
          weekStart,
          dayIndex: targetDayIndex,
          action: "setShifts",
          shifts: nextShifts,
        }),
      });
      const json = (await res.json()) as WeekPayload & { error?: string };
      if (!res.ok) {
        const message = json.error ?? t("schedule.saveFailed");
        setSheetError(message);
        setError(message);
        return false;
      }
      patchStoreWeek(targetStoreId, json);
      return true;
    } catch {
      const message = t("schedule.saveFailed");
      setSheetError(message);
      setError(message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveShift(draft: ScheduleAddShiftDraft) {
    if (!addTarget) return;
    const row = storeWeeks.find((s) => s.storeId === addTarget.storeId);
    if (!row) return;
    const others = row.data.shifts
      .filter(
        (s) =>
          s.dayIndex === addTarget.dayIndex && s.userId !== draft.userId,
      )
      .map((s) => ({
        userId: s.userId,
        dayIndex: s.dayIndex,
        startMin: s.startMin,
        endMin: s.endMin,
      }));
    const next = [
      ...others,
      {
        userId: draft.userId,
        dayIndex: addTarget.dayIndex,
        startMin: draft.startMin,
        endMin: draft.endMin,
      },
    ];
    const ok = await saveDayShifts(addTarget.storeId, addTarget.dayIndex, next);
    if (ok) closeAddSheet();
  }

  async function handleRemoveShift(userId: string) {
    if (!addTarget || !userId) return;
    const row = storeWeeks.find((s) => s.storeId === addTarget.storeId);
    if (!row) return;
    const next = row.data.shifts
      .filter(
        (s) =>
          !(s.dayIndex === addTarget.dayIndex && s.userId === userId),
      )
      .map((s) => ({
        userId: s.userId,
        dayIndex: s.dayIndex,
        startMin: s.startMin,
        endMin: s.endMin,
      }));
    const ok = await saveDayShifts(addTarget.storeId, addTarget.dayIndex, next);
    if (ok) closeAddSheet();
  }

  const currentWeekStart = mondayOfWeek();
  const weekContainsToday = weekStart === currentWeekStart;

  const weekRangeLabel = useMemo(() => {
    const endYmd = addDaysYmd(weekStart, 6);
    return `${formatYmdDot(weekStart)} - ${formatYmdDot(endYmd)}`;
  }, [weekStart]);

  const weekDays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, idx) => {
        const ymd = addDaysYmd(weekStart, idx);
        return { idx, ymd, date: parseYmd(ymd) };
      }),
    [weekStart],
  );

  function shiftWeek(deltaWeeks: number) {
    const next = addDaysYmd(weekStart, deltaWeeks * 7);
    setWeekStart(next);
    if (next === currentWeekStart) setDayIndex(todayDayIndex());
  }

  const addSheetDayShifts = useMemo(() => {
    if (!addTarget) return [];
    const row = storeWeeks.find((s) => s.storeId === addTarget.storeId);
    if (!row) return [];
    return row.data.shifts.filter((s) => s.dayIndex === addTarget.dayIndex);
  }, [addTarget, storeWeeks]);

  const addSheetPeople = useMemo(() => {
    if (!addTarget) return [];
    const row = storeWeeks.find((s) => s.storeId === addTarget.storeId);
    if (!row) return [];
    return scheduleSheetPeopleForDay({
      intent: addTarget.intent,
      staff: row.data.staff.map((person) => ({
        id: person.id,
        label: staffLabel(person),
      })),
      dayUserIds: addSheetDayShifts.map((s) => s.userId),
    });
  }, [addTarget, storeWeeks, addSheetDayShifts]);

  function weekPrintLabels(): ScheduleWeekPrintLabels {
    return {
      title: t("schedule.saveWeekPrintTitle"),
      storeLabel: t("schedule.saveWeekStore"),
      weekLabel: t("schedule.saveWeekRange"),
      personColumn: t("schedule.saveWeekPerson"),
      fromColumn: t("schedule.saveWeekFrom"),
      toColumn: t("schedule.saveWeekTo"),
      durationColumn: t("schedule.saveWeekDuration"),
      noShifts: t("schedule.saveWeekNoShifts"),
      noSchedule: t("schedule.saveWeekNoSchedule"),
      dayNames: DAY_FULL_LABELS.map((key) => t(key)),
      hoursUnit: t("schedule.hoursShort"),
      minutesUnit: t("schedule.minutesShort"),
      printHint: t("schedule.saveWeekPrintHint"),
    };
  }

  function toExportSlice(row: StoreWeek): ScheduleStoreWeekSlice {
    return {
      storeName: row.storeName,
      staff: row.data.staff,
      shifts: row.data.shifts,
      days: row.data.days,
    };
  }

  function exportStores(): ScheduleStoreWeekSlice[] {
    if (selectionMode) {
      const selected = new Set(selectedStoreIds);
      return storeWeeks
        .filter((row) => selected.has(row.storeId))
        .map(toExportSlice);
    }
    if (!focusWeek) return [];
    return [toExportSlice(focusWeek)];
  }

  function storeCanEdit(storeIdValue: string): boolean {
    return Boolean(
      storeWeeks.find((row) => row.storeId === storeIdValue)?.data.me.isOwner,
    );
  }

  function beginExportSelection(storeIdValue: string) {
    if (!storeCanEdit(storeIdValue)) return;
    setSelectedStoreIds([storeIdValue]);
    setFocusStoreId(storeIdValue);
  }

  function toggleExportStore(storeIdValue: string) {
    if (!storeCanEdit(storeIdValue)) return;
    setSelectedStoreIds((prev) => {
      if (prev.includes(storeIdValue)) {
        return prev.filter((id) => id !== storeIdValue);
      }
      return [...prev, storeIdValue];
    });
    setFocusStoreId(storeIdValue);
  }

  function handleStorePointerDown(
    event: ReactPointerEvent,
    storeIdValue: string,
  ) {
    if (selectionMode) return;
    if (!storeCanEdit(storeIdValue)) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    longPressTriggered.current = false;
    pointerStart.current = { x: event.clientX, y: event.clientY };
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true;
      longPressTimer.current = null;
      dayTapState.current = emptyDoubleTapState();
      window.getSelection()?.removeAllRanges();
      beginExportSelection(storeIdValue);
    }, LONG_PRESS_MS);
  }

  function handleStorePointerMove(event: ReactPointerEvent) {
    if (!pointerStart.current || longPressTimer.current === null) return;
    const dx = Math.abs(event.clientX - pointerStart.current.x);
    const dy = Math.abs(event.clientY - pointerStart.current.y);
    if (dx > 10 || dy > 10) clearLongPress();
  }

  function handleStorePointerEnd() {
    clearLongPress();
    pointerStart.current = null;
  }

  /** True when the gesture was a long-press or selection toggle should win. */
  function consumeStoreGesture(storeIdValue: string): boolean {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      dayTapState.current = emptyDoubleTapState();
      return true;
    }
    if (selectionMode) {
      toggleExportStore(storeIdValue);
      dayTapState.current = emptyDoubleTapState();
      return true;
    }
    return false;
  }

  function handleStoreColumnClick(storeIdValue: string) {
    if (consumeStoreGesture(storeIdValue)) return;
    setFocusStoreId(storeIdValue);
  }

  function openDaySheet(
    storeIdValue: string,
    dayIdx: number,
    intent: "add" | "edit",
  ) {
    const row = storeWeeks.find((s) => s.storeId === storeIdValue);
    if (!row?.data.me.isOwner) return;
    setFocusStoreId(storeIdValue);
    setDayIndex(dayIdx);
    setSheetError(null);
    setAddTarget({ storeId: storeIdValue, dayIndex: dayIdx, intent });
  }

  function handleDayCardTap(
    event: ReactPointerEvent,
    storeIdValue: string,
    dayIdx: number,
  ) {
    if (consumeStoreGesture(storeIdValue)) return;
    setFocusStoreId(storeIdValue);
    setDayIndex(dayIdx);
    const result = applyPointerTap(
      dayTapState.current,
      {
        pointerType: event.pointerType,
        button: event.button,
        targetId: `${storeIdValue}:${dayIdx}`,
      },
      Date.now(),
    );
    dayTapState.current = result.state;
    if (!result.doubleTap) return;
    // Open after the trailing mouse `click` so it cannot hit the sheet backdrop
    // and instantly close (tall days like Mon/Sat/Sun sit under the dimmer).
    window.setTimeout(() => {
      openDaySheet(storeIdValue, dayIdx, "edit");
    }, 0);
  }

  const addTargetContext = useMemo(() => {
    if (!addTarget) return null;
    const row = storeWeeks.find((s) => s.storeId === addTarget.storeId);
    if (!row) return null;
    const ymd = addDaysYmd(weekStart, addTarget.dayIndex);
    const day = `${formatDayShort(ymd)} ${t(DAY_FULL_LABELS[addTarget.dayIndex]!)}`;
    return t("schedule.addShiftAt", { store: row.storeName, day });
  }, [addTarget, storeWeeks, weekStart, t]);

  function exportWeekAsPdf() {
    const stores = exportStores();
    if (stores.length === 0) return;
    setSaveFormatOpen(false);
    setFlashMessage(null);
    const opened = openScheduleMultiStoreWeekPrint({
      weekStart,
      stores,
      labels: weekPrintLabels(),
    });
    if (!opened) {
      setError(t("schedule.saveWeekPopupBlocked"));
      return;
    }
    setError(null);
    setFlashMessage(t("schedule.saveWeekSaved"));
  }

  async function exportWeekAsPicture() {
    const stores = exportStores();
    if (stores.length === 0 || savingExport) return;
    setSavingExport(true);
    setError(null);
    setFlashMessage(null);
    try {
      const result = await downloadScheduleMultiStoreWeekPng({
        weekStart,
        stores,
        labels: weekPrintLabels(),
      });
      setSaveFormatOpen(false);
      if (result.status === "failed") {
        setError(t("schedule.saveWeekPictureFailed"));
        return;
      }
      if (result.status === "preview") {
        setPicturePreview({ url: result.url, filename: result.filename });
        return;
      }
      setFlashMessage(t("schedule.saveWeekPictureSaved"));
    } catch {
      setSaveFormatOpen(false);
      setError(t("schedule.saveWeekPictureFailed"));
    } finally {
      setSavingExport(false);
    }
  }

  const linkedStores = useMemo(
    () => (sessionUser?.stores ?? []).filter((store) => store.active),
    [sessionUser?.stores],
  );
  const canExport = storeWeeks.some((row) => row.data.me.isOwner);

  if (!storeReady) {
    return <LoadingSpinnerPage fullScreen />;
  }

  if (linkedStores.length === 0) {
    return (
      <div className={`${appPageShell} ${appChromeInset} pb-8 pt-1`}>
        <MobilePageHeader title={t("schedule.title")} />
        <p className="mt-4 text-sm text-muted">{t("app.noStores")}</p>
      </div>
    );
  }

  return (
    <div className={`${appPageShell} flex min-h-0 flex-col pb-4 pt-1`}>
      <div className={appChromeInset}>
        <MobilePageHeader
          title={t("schedule.title")}
          action={
            <>
              <DayCalendarPicker
                value={addDaysYmd(weekStart, dayIndex)}
                highlightWeekOf={weekStart}
                ariaLabel={t("schedule.pickWeek")}
                triggerClassName="size-8 rounded-lg"
                onChange={(ymd) => {
                  const nextWeek = mondayOfWeek(parseYmd(ymd));
                  setWeekStart(nextWeek);
                  const monday = parseYmd(nextWeek);
                  const picked = parseYmd(ymd);
                  const idx = Math.round(
                    (picked.getTime() - monday.getTime()) /
                      (24 * 60 * 60 * 1000),
                  );
                  setDayIndex(Math.min(6, Math.max(0, idx)));
                }}
              />
              {canExport ? (
                <button
                  type="button"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-foreground disabled:opacity-50"
                  aria-label={t("schedule.saveWeek")}
                  title={t("schedule.saveWeek")}
                  disabled={
                    (selectionMode
                      ? selectedStoreIds.length === 0
                      : !focusWeek) ||
                    loading ||
                    savingExport
                  }
                  onClick={() => setSaveFormatOpen(true)}
                >
                  <SaveDiskIcon className="size-4" />
                </button>
              ) : null}
            </>
          }
        />
      </div>

      <div className={`${appListInset} mt-3 space-y-3`}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={t("checklists.weekPrev")}
            title={t("checklists.weekPrev")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-foreground"
            onClick={() => shiftWeek(-1)}
          >
            <ChevronBackIcon className="size-4" />
          </button>
          <p className="min-w-0 flex-1 text-center text-xs font-semibold text-foreground">
            {t(
              weekContainsToday
                ? "checklists.thisWeekRange"
                : "checklists.weekRange",
              { range: weekRangeLabel },
            )}
          </p>
          <button
            type="button"
            aria-label={t("checklists.weekNext")}
            title={t("checklists.weekNext")}
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-foreground"
            onClick={() => shiftWeek(1)}
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>

        {selectionMode ? (
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 text-sm font-semibold text-foreground">
              {t("schedule.exportSelectionCount", {
                count: String(selectedStoreIds.length),
              })}
            </p>
            <button
              type="button"
              className={appButtonNeutral}
              onClick={clearExportSelection}
            >
              {t("schedule.clearExportSelection")}
            </button>
          </div>
        ) : null}

        <ScheduleSaveFormatDialog
          open={saveFormatOpen}
          saving={savingExport}
          top={offsetTop}
          bottom={keyboardInset}
          onClose={() => setSaveFormatOpen(false)}
          onPdf={() => exportWeekAsPdf()}
          onPicture={() => void exportWeekAsPicture()}
        />
        <SchedulePicturePreview
          preview={picturePreview}
          onClose={closePicturePreview}
        />
        <ScheduleAddShiftSheet
          open={addTarget !== null}
          top={offsetTop}
          bottom={keyboardInset}
          contextLine={addTargetContext}
          hours={
            (addTarget
              ? storeWeeks.find((row) => row.storeId === addTarget.storeId)
                  ?.data.hours
              : null) ?? undefined
          }
          people={addSheetPeople}
          existingShifts={addSheetDayShifts.map((s) => ({
            userId: s.userId,
            startMin: s.startMin,
            endMin: s.endMin,
          }))}
          saving={saving}
          error={sheetError}
          onClose={closeAddSheet}
          onSave={(draft) => void handleSaveShift(draft)}
          onRemove={(userId) => void handleRemoveShift(userId)}
        />

        {error ? (
          <p className="rounded-xl border border-danger-border bg-danger/10 px-3 py-2 text-sm text-error">
            {error}
          </p>
        ) : null}

        <ActionFlash
          message={flashMessage}
          durationMs={2000}
          onClear={clearFlash}
        />

        {loading ? (
          <LoadingSpinnerPage />
        ) : (
          <>
            <div className="-mx-1.5 overflow-x-auto px-1.5 pb-1">
              <div
                className={`grid gap-x-2 gap-y-1 ${scheduleBoardJustifyClass(
                  storeWeeks.length,
                )}`}
                style={{
                  gridTemplateColumns: scheduleBoardGridTemplate(
                    storeWeeks.length,
                  ),
                  gridTemplateRows: scheduleBoardRowsTemplate(weekDays.length),
                }}
              >
                {storeWeeks.map((row, storeIndex) => {
                  const focused = row.storeId === (focusWeek?.storeId ?? "");
                  const selected = selectedStoreIds.includes(row.storeId);
                  const canManage = row.data.me.isOwner;
                  return (
                    <section
                      key={row.storeId}
                      className={`grid touch-manipulation select-none rounded-2xl border px-1.5 pb-1.5 [-webkit-touch-callout:none] ${
                        selected
                          ? "border-primary bg-selected ring-1 ring-primary/50"
                          : focused
                            ? "border-primary bg-card"
                            : "border-card-border bg-card"
                      } ${selectionMode ? "cursor-pointer" : ""}`}
                      style={{
                        gridColumn: storeIndex + 1,
                        gridRow: `span ${scheduleBoardRowSpan(weekDays.length)}`,
                        gridTemplateRows: "subgrid",
                      }}
                      aria-pressed={selectionMode ? selected : undefined}
                      onPointerDownCapture={(event) =>
                        handleStorePointerDown(event, row.storeId)
                      }
                      onPointerMoveCapture={handleStorePointerMove}
                      onPointerUpCapture={handleStorePointerEnd}
                      onPointerCancelCapture={handleStorePointerEnd}
                      onClick={() => handleStoreColumnClick(row.storeId)}
                    >
                      <h3 className="truncate px-1.5 py-2 text-sm font-semibold text-foreground">
                        {row.storeName}
                      </h3>
                      {weekDays.map(({ idx, ymd }) => {
                        const dayShifts = row.data.shifts
                          .filter((s) => s.dayIndex === idx)
                          .sort((a, b) => a.startMin - b.startMin);
                        const hours = row.data.hours ?? defaultScheduleHours();
                        const ratio = scheduleCoverageRatio(
                          dayShifts.map((s) => ({
                            startMin: s.startMin,
                            endMin: s.endMin,
                          })),
                          hours,
                        );
                        const daySelected = idx === dayIndex;
                        const fillPct = Math.round(ratio * 100);
                        return (
                          <div
                            key={idx}
                            className={`flex h-full min-h-0 cursor-pointer overflow-hidden rounded-xl border ${
                              selected
                                ? "border-primary/70 bg-selected"
                                : daySelected
                                  ? "border-primary/70 bg-selected/40"
                                  : "border-card-border/80 bg-background"
                            }`}
                            onPointerUp={(event) =>
                              handleDayCardTap(event, row.storeId, idx)
                            }
                            onClick={(event) => {
                              event.stopPropagation();
                            }}
                          >
                            <div
                              className="relative w-1.5 shrink-0 self-stretch bg-card-border/70"
                              title={t("schedule.dayFill")}
                              aria-label={t("schedule.dayFill")}
                              role="meter"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={fillPct}
                            >
                              <div
                                className="absolute inset-x-0 bottom-0 bg-primary/80"
                                style={{ height: `${fillPct}%` }}
                              />
                            </div>
                            <div className="flex min-h-0 min-w-0 flex-1 flex-col px-2 py-1.5">
                              <div className="flex items-center gap-2">
                                <div className="min-w-0 flex-1 text-left">
                                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground">
                                    {formatDayShort(ymd)}{" "}
                                    {t(DAY_FULL_LABELS[idx]!)}
                                  </p>
                                </div>
                                {canManage ? (
                                  <button
                                    type="button"
                                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary text-primary"
                                    aria-label={t("schedule.addShift")}
                                    onPointerDown={(event) =>
                                      event.stopPropagation()
                                    }
                                    onPointerUp={(event) =>
                                      event.stopPropagation()
                                    }
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      if (consumeStoreGesture(row.storeId)) {
                                        return;
                                      }
                                      dayTapState.current =
                                        emptyDoubleTapState();
                                      openDaySheet(row.storeId, idx, "add");
                                    }}
                                  >
                                    <AddNavIcon className="size-4" />
                                  </button>
                                ) : null}
                              </div>
                              <ul className="mt-1.5 space-y-1">
                                {dayShifts.map((shift) => {
                                  const person = row.data.staff.find(
                                    (p) => p.id === shift.userId,
                                  );
                                  const name = person
                                    ? staffLabel(person)
                                    : shift.userId;
                                  const color = scheduleStaffColor(
                                    shift.userId,
                                    staffColorById,
                                  );
                                  return (
                                    <li
                                      key={shift.id}
                                      className="flex w-full items-baseline justify-between gap-2"
                                    >
                                      <span
                                        className="min-w-0 truncate text-[0.7rem] font-medium"
                                        style={{ color }}
                                      >
                                        {name}
                                      </span>
                                      <span className="shrink-0 tabular-nums text-xs font-medium text-foreground/75">
                                        {formatMinutesAsClock(shift.startMin)}-
                                        {formatMinutesAsClock(shift.endMin)}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          </div>
                        );
                      })}
                    </section>
                  );
                })}
              </div>
            </div>

            {!isOwner && focusWeek ? (
              <p className="text-center text-xs text-muted">
                {t("schedule.viewOnly")}
              </p>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default function SchedulePage() {
  return (
    <Suspense fallback={<LoadingSpinnerPage fullScreen />}>
      <SchedulePageInner />
    </Suspense>
  );
}
