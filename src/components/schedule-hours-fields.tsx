"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronBackIcon, ChevronRightIcon } from "@/components/app-nav-icons";
import {
  boundScheduleHoursConfigMinutes,
  boundScheduleMinutes,
  formatMinutesAsClock,
  parseClockToMinutes,
  SCHEDULE_DAY_MAX,
  SCHEDULE_DAY_MIN,
  SCHEDULE_STEP_MIN,
  stepScheduleMinutes,
  type ScheduleHoursWindow,
} from "@/lib/schedule";

const timeInputClass =
  "w-[5.25rem] shrink-0 rounded-xl border border-input-border bg-input px-1 py-2 text-center text-sm tabular-nums tracking-wide text-foreground disabled:opacity-50";

function TimeStepper({
  label,
  valueMin,
  minBound,
  maxBound,
  onChange,
  disabled,
  /** When true, arrow steps use the store window clamp; otherwise day config. */
  shiftWindow,
}: {
  label: string;
  valueMin: number;
  minBound: number;
  maxBound: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  shiftWindow?: ScheduleHoursWindow;
}) {
  const [text, setText] = useState(() => formatMinutesAsClock(valueMin));
  const focusedRef = useRef(false);

  useEffect(() => {
    // Do not overwrite while the user is typing a partial value like "14".
    if (focusedRef.current) return;
    setText(formatMinutesAsClock(valueMin));
  }, [valueMin]);

  function boundTyped(value: number): number {
    const exact = shiftWindow
      ? boundScheduleMinutes(value, shiftWindow)
      : boundScheduleHoursConfigMinutes(value);
    return Math.min(maxBound, Math.max(minBound, exact));
  }

  function commitText(raw: string) {
    const parsed = parseClockToMinutes(raw);
    if (parsed == null) {
      setText(formatMinutesAsClock(valueMin));
      return;
    }
    const next = boundTyped(parsed);
    setText(formatMinutesAsClock(next));
    if (next !== valueMin) onChange(next);
  }

  function stepByArrow(delta: number) {
    const bound = (value: number) =>
      Math.min(
        maxBound,
        Math.max(
          minBound,
          shiftWindow
            ? boundScheduleMinutes(value, shiftWindow)
            : boundScheduleHoursConfigMinutes(value),
        ),
      );
    onChange(stepScheduleMinutes(valueMin, delta, bound));
  }

  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold text-muted">{label}</p>
      <div className="flex items-center justify-center gap-1">
        <button
          type="button"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground disabled:opacity-50"
          aria-label="-15"
          disabled={disabled || valueMin <= minBound}
          onClick={() => stepByArrow(-1)}
        >
          <ChevronBackIcon className="size-4" />
        </button>
        <input
          type="text"
          inputMode="numeric"
          className={timeInputClass}
          value={text}
          disabled={disabled}
          onChange={(event) => setText(event.target.value)}
          onFocus={() => {
            focusedRef.current = true;
          }}
          onBlur={() => {
            // Commit first; keep focus guard until after parent value updates
            // so a keyboard-resize re-render cannot wipe a just-typed time.
            commitText(text);
            window.setTimeout(() => {
              focusedRef.current = false;
            }, 50);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              (event.target as HTMLInputElement).blur();
            }
          }}
        />
        <button
          type="button"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-card-border text-foreground disabled:opacity-50"
          aria-label="+15"
          disabled={disabled || valueMin >= maxBound}
          onClick={() => stepByArrow(1)}
        >
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Open/close editors for default or custom store hours. */
export function ScheduleHoursFields({
  openMin,
  closeMin,
  fromLabel,
  toLabel,
  disabled,
  onChange,
}: {
  openMin: number;
  closeMin: number;
  fromLabel: string;
  toLabel: string;
  disabled?: boolean;
  onChange: (next: ScheduleHoursWindow) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <TimeStepper
        label={fromLabel}
        valueMin={openMin}
        minBound={SCHEDULE_DAY_MIN}
        maxBound={Math.max(SCHEDULE_DAY_MIN, closeMin - SCHEDULE_STEP_MIN)}
        disabled={disabled}
        onChange={(next) => {
          const open = next;
          const close =
            closeMin - open < SCHEDULE_STEP_MIN
              ? Math.min(SCHEDULE_DAY_MAX, open + SCHEDULE_STEP_MIN)
              : closeMin;
          onChange({ openMin: open, closeMin: close });
        }}
      />
      <TimeStepper
        label={toLabel}
        valueMin={closeMin}
        minBound={Math.min(SCHEDULE_DAY_MAX, openMin + SCHEDULE_STEP_MIN)}
        maxBound={SCHEDULE_DAY_MAX}
        disabled={disabled}
        onChange={(next) => {
          const close = next;
          const open =
            close - openMin < SCHEDULE_STEP_MIN
              ? Math.max(SCHEDULE_DAY_MIN, close - SCHEDULE_STEP_MIN)
              : openMin;
          onChange({ openMin: open, closeMin: close });
        }}
      />
    </div>
  );
}

/** Shift time steppers constrained to a store working window. */
export function ScheduleShiftTimeFields({
  startMin,
  endMin,
  window,
  fromLabel,
  toLabel,
  disabled,
  onChange,
}: {
  startMin: number;
  endMin: number;
  window: ScheduleHoursWindow;
  fromLabel: string;
  toLabel: string;
  disabled?: boolean;
  onChange: (next: { startMin: number; endMin: number }) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <TimeStepper
        label={fromLabel}
        valueMin={startMin}
        minBound={window.openMin}
        maxBound={Math.max(window.openMin, endMin - SCHEDULE_STEP_MIN)}
        disabled={disabled}
        shiftWindow={window}
        onChange={(raw) => {
          const next = boundScheduleMinutes(raw, window);
          let nextEnd = endMin;
          if (nextEnd - next < SCHEDULE_STEP_MIN) {
            nextEnd = Math.min(window.closeMin, next + SCHEDULE_STEP_MIN);
          }
          onChange({ startMin: next, endMin: nextEnd });
        }}
      />
      <TimeStepper
        label={toLabel}
        valueMin={endMin}
        minBound={Math.min(window.closeMin, startMin + SCHEDULE_STEP_MIN)}
        maxBound={window.closeMin}
        disabled={disabled}
        shiftWindow={window}
        onChange={(raw) => {
          const next = boundScheduleMinutes(raw, window);
          let nextStart = startMin;
          if (next - nextStart < SCHEDULE_STEP_MIN) {
            nextStart = Math.max(window.openMin, next - SCHEDULE_STEP_MIN);
          }
          onChange({ startMin: nextStart, endMin: next });
        }}
      />
    </div>
  );
}
