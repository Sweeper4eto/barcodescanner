"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  CalendarIcon,
  ChevronBackIcon,
  ChevronRightIcon,
} from "@/components/app-nav-icons";
import { useT } from "@/components/i18n-provider";
import {
  isYmdSelectable,
  monthDayCells,
  parseYmdParts,
  shiftCalendarMonth,
  ymdFromParts,
} from "@/lib/day-calendar";

const PANEL_VIEWPORT_MARGIN_PX = 8;

/** Monday–Sunday YMD set for the week containing `ymd`. */
function weekYmdSet(ymd: string): Set<string> {
  const parts = parseYmdParts(ymd);
  if (!parts) return new Set();
  const anchor = new Date(parts.year, parts.monthIndex, parts.day, 12, 0, 0, 0);
  const dow = anchor.getDay();
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + mondayOffset);
  const out = new Set<string>();
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    out.add(ymdFromParts(d.getFullYear(), d.getMonth(), d.getDate()));
  }
  return out;
}

type Props = {
  value: string;
  onChange: (ymd: string) => void;
  /** Inclusive earliest selectable day (YYYY-MM-DD). */
  minYmd?: string | null;
  /** Inclusive latest selectable day (YYYY-MM-DD). */
  maxYmd?: string | null;
  /** Extra class on the trigger button. */
  triggerClassName?: string;
  /** Override trigger/dialog accessible name (defaults to temperature.pickDay). */
  ariaLabel?: string;
  /**
   * When set (any day in a week as YYYY-MM-DD), highlight that whole Mon–Sun
   * week in the grid (useful for week pickers).
   */
  highlightWeekOf?: string | null;
};

export function DayCalendarPicker({
  value,
  onChange,
  minYmd,
  maxYmd,
  triggerClassName = "",
  ariaLabel,
  highlightWeekOf,
}: Props) {
  const { t, monthName } = useT();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = parseYmdParts(value);
  const [viewYear, setViewYear] = useState(
    () => selected?.year ?? new Date().getFullYear(),
  );
  const [viewMonth, setViewMonth] = useState(
    () => selected?.monthIndex ?? new Date().getMonth(),
  );

  useEffect(() => {
    if (!open) return;
    const parts = parseYmdParts(value);
    if (parts) {
      setViewYear(parts.year);
      setViewMonth(parts.monthIndex);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent | TouchEvent) {
      const root = rootRef.current;
      if (!root) return;
      if (event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Fixed to the viewport so a right-side trigger cannot clip the panel.
  useLayoutEffect(() => {
    if (!open) return;
    const root = rootRef.current;
    const panel = panelRef.current;
    if (!root || !panel) return;

    function place() {
      if (!root || !panel) return;
      const trigger = root.getBoundingClientRect();
      const panelW = panel.offsetWidth;
      const panelH = panel.offsetHeight;
      const margin = PANEL_VIEWPORT_MARGIN_PX;
      // Prefer right-align under the trigger (schedule header sits on the right).
      let left = trigger.right - panelW;
      if (left < margin) left = margin;
      if (left + panelW > window.innerWidth - margin) {
        left = window.innerWidth - margin - panelW;
      }

      let top = trigger.bottom + 4;
      if (top + panelH > window.innerHeight - margin) {
        top = Math.max(margin, trigger.top - 4 - panelH);
      }

      panel.style.position = "fixed";
      panel.style.left = `${left}px`;
      panel.style.top = `${top}px`;
      panel.style.right = "auto";
      panel.style.margin = "0";
    }

    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, viewYear, viewMonth]);

  const label = ariaLabel ?? t("temperature.pickDay");
  const weekdayLabels = t("expiry.weekdays").split(",");
  const cells = monthDayCells(viewYear, viewMonth);
  const prevMonth = shiftCalendarMonth(viewYear, viewMonth, -1);
  const nextMonth = shiftCalendarMonth(viewYear, viewMonth, 1);
  const highlightedWeek = weekYmdSet(highlightWeekOf ?? value);

  function monthHasSelectableDay(year: number, monthIndex: number): boolean {
    const dim = new Date(year, monthIndex + 1, 0).getDate();
    for (let day = 1; day <= dim; day += 1) {
      if (
        isYmdSelectable(ymdFromParts(year, monthIndex, day), minYmd, maxYmd)
      ) {
        return true;
      }
    }
    return false;
  }

  const canPrev = monthHasSelectableDay(prevMonth.year, prevMonth.monthIndex);
  const canNext = monthHasSelectableDay(nextMonth.year, nextMonth.monthIndex);

  function selectDay(day: number) {
    const ymd = ymdFromParts(viewYear, viewMonth, day);
    if (!isYmdSelectable(ymd, minYmd, maxYmd)) return;
    onChange(ymd);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        className={`inline-flex size-9 items-center justify-center rounded-xl border border-card-border text-foreground ${
          open ? "border-primary text-primary" : ""
        } ${triggerClassName}`}
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <CalendarIcon className="size-4" />
      </button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="dialog"
          aria-label={label}
          className="z-50 w-[min(18.5rem,calc(100vw-2rem))] rounded-2xl border border-card-border bg-zinc-950 p-2.5 shadow-lg"
        >
          <div className="mb-2 flex items-center gap-1">
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-card-border text-foreground disabled:opacity-40"
              aria-label={t("temperature.monthPrev")}
              disabled={!canPrev}
              onClick={() => {
                setViewYear(prevMonth.year);
                setViewMonth(prevMonth.monthIndex);
              }}
            >
              <ChevronBackIcon className="size-4" />
            </button>
            <p className="min-w-0 flex-1 text-center text-sm font-semibold text-foreground">
              {monthName(viewMonth + 1)} {viewYear}
            </p>
            <button
              type="button"
              className="inline-flex size-8 items-center justify-center rounded-lg border border-card-border text-foreground disabled:opacity-40"
              aria-label={t("temperature.monthNext")}
              disabled={!canNext}
              onClick={() => {
                setViewYear(nextMonth.year);
                setViewMonth(nextMonth.monthIndex);
              }}
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
          <div className="mb-1 grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase text-muted">
            {weekdayLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {cells.map((day, index) => {
              if (day === null) {
                return <span key={`blank-${index}`} aria-hidden />;
              }
              const ymd = ymdFromParts(viewYear, viewMonth, day);
              const selectable = isYmdSelectable(ymd, minYmd, maxYmd);
              const isSelected = ymd === value;
              const inWeek = highlightedWeek.has(ymd);
              return (
                <button
                  key={ymd}
                  type="button"
                  disabled={!selectable}
                  onClick={() => selectDay(day)}
                  className={`rounded-lg py-1.5 text-xs font-semibold tabular-nums disabled:opacity-30 ${
                    isSelected
                      ? "border border-primary bg-selected text-primary"
                      : inWeek
                        ? "border border-primary/40 bg-selected/50 text-primary"
                        : "border border-transparent text-foreground"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
