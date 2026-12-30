"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import { MenuSelect } from "@/components/menu-select";
import { ScheduleShiftTimeFields } from "@/components/schedule-hours-fields";
import { useT } from "@/components/i18n-provider";
import { appButtonDangerFull, appFooterButtonGrid } from "@/lib/app-ui";
import {
  defaultScheduleHours,
  suggestedShiftTimes,
  timesWhenSelectingShiftPerson,
  validateWindow,
  type ScheduleHoursWindow,
} from "@/lib/schedule";

export type ScheduleAddShiftPerson = {
  id: string;
  label: string;
};

export type ScheduleAddShiftDraft = {
  userId: string;
  startMin: number;
  endMin: number;
};

export type ScheduleExistingShift = {
  userId: string;
  startMin: number;
  endMin: number;
};

export function ScheduleAddShiftSheet({
  open,
  top,
  bottom,
  people,
  contextLine,
  hours = defaultScheduleHours(),
  existingShifts = [],
  saving,
  error,
  onClose,
  onSave,
  onRemove,
}: {
  open: boolean;
  top: number;
  bottom: number;
  people: ScheduleAddShiftPerson[];
  /** Store + day shown under the title. */
  contextLine?: string | null;
  /** Working hours window for this location. */
  hours?: ScheduleHoursWindow;
  /** Known shifts that day; picking one loads their times for edit/remove. */
  existingShifts?: ScheduleExistingShift[];
  saving?: boolean;
  error?: string | null;
  onClose: () => void;
  onSave: (draft: ScheduleAddShiftDraft) => void;
  onRemove?: (userId: string) => void;
}) {
  const { t } = useT();
  const defaults = suggestedShiftTimes(hours, existingShifts);
  const [userId, setUserId] = useState("");
  const [startMin, setStartMin] = useState(defaults.startMin);
  const [endMin, setEndMin] = useState(defaults.endMin);
  /** Ignore the mouse `click` that follows the pointer-up that opened us. */
  const ignoreBackdropUntil = useRef(0);
  const wasOpen = useRef(false);

  const existingByUser = useMemo(() => {
    const map = new Map<string, ScheduleExistingShift>();
    for (const shift of existingShifts) map.set(shift.userId, shift);
    return map;
  }, [existingShifts]);

  function applyPerson(nextUserId: string) {
    if (nextUserId === userId) return;
    setUserId(nextUserId);
    const next = timesWhenSelectingShiftPerson({
      nextUserId,
      existingByUser,
      current: { startMin, endMin },
    });
    // Only rewrite times when loading an existing shift; otherwise keep
    // whatever the user already typed for the previous person.
    if (existingByUser.has(nextUserId)) {
      setStartMin(next.startMin);
      setEndMin(next.endMin);
    }
  }

  // Init only when the sheet opens. Re-running on people/hours identity
  // resets the selected person while typing times.
  useEffect(() => {
    if (open && !wasOpen.current) {
      ignoreBackdropUntil.current = Date.now() + 400;
      const first = people[0]?.id ?? "";
      setUserId(first);
      const existing = existingByUser.get(first);
      const next = existing
        ? { startMin: existing.startMin, endMin: existing.endMin }
        : suggestedShiftTimes(hours, existingShifts);
      setStartMin(next.startMin);
      setEndMin(next.endMin);
    }
    wasOpen.current = open;
    // existingByUser/hours intentionally read from latest render when open flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const options = useMemo(
    () => people.map((person) => ({ value: person.id, label: person.label })),
    [people],
  );

  const existingShift = userId ? existingByUser.get(userId) : undefined;
  const editingExisting = Boolean(existingShift);
  const windowOk = validateWindow(startMin, endMin, hours);
  const changed = existingShift
    ? startMin !== existingShift.startMin || endMin !== existingShift.endMin
    : true;
  const canSave =
    Boolean(userId) && windowOk && !saving && people.length > 0 && changed;

  if (!open) return null;

  return (
    <div
      className="fixed inset-x-0 z-[70] flex items-end justify-center bg-black/60 px-3 sm:items-center"
      style={{ top, bottom }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-add-shift-title"
      onClick={() => {
        if (saving) return;
        if (Date.now() < ignoreBackdropUntil.current) return;
        onClose();
      }}
    >
      <div
        className="mb-3 w-full max-w-[22rem] rounded-2xl border border-card-border bg-background px-4 pb-4 pt-5 shadow-[0_20px_50px_rgba(0,0,0,0.5)] sm:mb-0"
        onClick={(event) => event.stopPropagation()}
      >
        <h2
          id="schedule-add-shift-title"
          className="text-center text-lg font-semibold text-foreground"
        >
          {editingExisting ? t("schedule.editShift") : t("schedule.addShift")}
        </h2>
        {contextLine ? (
          <p className="mt-1 text-center text-sm text-muted">{contextLine}</p>
        ) : null}

        <div className="mt-4 space-y-3">
          <div>
            <p className="mb-1 text-xs font-semibold text-muted">
              {t("schedule.shiftUser")}
            </p>
            {options.length === 0 ? (
              <p className="rounded-xl border border-card-border px-3 py-2.5 text-sm text-muted">
                {t("schedule.noUsersForDay")}
              </p>
            ) : (
              <MenuSelect
                label={t("schedule.shiftUser")}
                value={userId}
                options={options}
                onChange={applyPerson}
                disabled={saving}
                searchable={options.length > 8}
              />
            )}
          </div>

          <ScheduleShiftTimeFields
            startMin={startMin}
            endMin={endMin}
            window={hours}
            fromLabel={t("schedule.shiftFrom")}
            toLabel={t("schedule.shiftTo")}
            disabled={saving}
            onChange={(next) => {
              setStartMin(next.startMin);
              setEndMin(next.endMin);
            }}
          />

          {!windowOk ? (
            <p className="text-xs text-error">{t("schedule.invalidBounds")}</p>
          ) : null}
          {error ? <p className="text-xs text-error">{error}</p> : null}
        </div>

        <div className={`mt-5 ${appFooterButtonGrid}`}>
          <CancelButton disabled={saving} onClick={onClose}>
            {t("common.cancel")}
          </CancelButton>
          <ConfirmButton
            busy={saving}
            disabled={!canSave}
            onClick={() => onSave({ userId, startMin, endMin })}
          >
            {t("common.save")}
          </ConfirmButton>
        </div>
        {editingExisting && onRemove ? (
          <button
            type="button"
            className={`${appButtonDangerFull} mt-2`}
            disabled={saving}
            onClick={() => onRemove(userId)}
          >
            {t("schedule.removeShift")}
          </button>
        ) : null}
      </div>
    </div>
  );
}
