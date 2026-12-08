"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n-provider";
import { stepCelsiusValue } from "@/lib/temperature";

type Props = {
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  placeholder?: string;
  /** Accessible name for the value field. */
  "aria-label"?: string;
};

/** Compact − / °C / + control (same pattern as QuantityStepper). */
export function CelsiusStepper({
  value,
  onChange,
  min = -40,
  max = 40,
  step = 0.5,
  disabled = false,
  placeholder,
  "aria-label": ariaLabel,
}: Props) {
  const { t } = useT();
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  function bump(direction: 1 | -1) {
    if (disabled) return;
    onChange(stepCelsiusValue(value, direction, step, min, max));
  }

  function commitDraft() {
    const raw = draft.trim().replace(",", ".");
    if (!raw) {
      onChange("");
      setDraft("");
      return;
    }
    const next = Number(raw);
    if (!Number.isFinite(next)) {
      setDraft(value);
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(next * 10) / 10));
    const formatted = Number.isInteger(clamped)
      ? String(clamped)
      : clamped.toFixed(1);
    onChange(formatted);
    setDraft(formatted);
  }

  const parsed = Number(String(value).trim().replace(",", "."));
  const atMin = Number.isFinite(parsed) && parsed <= min;
  const atMax = Number.isFinite(parsed) && parsed >= max;

  const display = draft.trim() || placeholder || "0";
  const widthCh = Math.max(String(display).length, 3);

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        aria-label={t("temperature.decreaseCelsius")}
        disabled={disabled || atMin}
        onClick={() => bump(-1)}
        className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-foreground disabled:opacity-40"
      >
        <ChevronLeftIcon className="size-4" />
      </button>
      <label className="inline-flex min-w-12 cursor-text items-baseline justify-center gap-0.5 rounded-md px-0.5 text-sm font-semibold tabular-nums text-foreground">
        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          disabled={disabled}
          aria-label={ariaLabel ?? t("temperature.celsius")}
          placeholder={placeholder}
          value={draft}
          onChange={(event) => {
            const raw = event.target.value.replace(/[^\d.,\-]/g, "");
            setDraft(raw);
            if (!raw.trim()) {
              onChange("");
              return;
            }
            const next = Number(raw.replace(",", "."));
            if (Number.isFinite(next)) {
              onChange(raw);
            }
          }}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={commitDraft}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              bump(1);
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              bump(-1);
            }
          }}
          style={{ width: `${widthCh}ch` }}
          className="max-w-[5.5ch] border-0 bg-transparent p-0 text-center text-sm font-semibold tabular-nums text-foreground outline-none placeholder:font-normal placeholder:text-muted disabled:opacity-50"
        />
        <span className="font-medium text-muted">°C</span>
      </label>
      <button
        type="button"
        aria-label={t("temperature.increaseCelsius")}
        disabled={disabled || atMax}
        onClick={() => bump(1)}
        className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-card-border text-foreground disabled:opacity-40"
      >
        <ChevronRightIcon className="size-4" />
      </button>
    </div>
  );
}

function ChevronLeftIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

function ChevronRightIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}
