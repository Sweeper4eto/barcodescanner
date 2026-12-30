import type { ReactNode } from "react";
import type { ChecklistKind, ChecklistRecurrence } from "@/lib/checklist";
import { parseChecklistKind } from "@/lib/checklist";
import {
  CARD_GLYPH_INK,
  cardGlyphFitTransform,
  type CardGlyphFitId,
} from "@/lib/card-icon";

type IconProps = {
  className?: string;
};

function FittedGlyph({
  fit,
  className = "h-full w-full",
  children,
}: IconProps & { fit: CardGlyphFitId; children: ReactNode }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden>
      <g data-card-fit={fit} transform={cardGlyphFitTransform(CARD_GLYPH_INK[fit])}>
        {children}
      </g>
    </svg>
  );
}

function CalendarBadge({
  label,
  className = "h-full w-full",
}: IconProps & { label: string }) {
  return (
    <FittedGlyph fit="calendar" className={className}>
      <rect
        x="12"
        y="14"
        width="40"
        height="38"
        rx="6"
        stroke="currentColor"
        strokeWidth="2.25"
      />
      <path
        d="M12 26h40"
        stroke="currentColor"
        strokeWidth="2"
        opacity="0.45"
      />
      <path
        d="M22 10v8M42 10v8"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
      <text
        x="32"
        y="46"
        textAnchor="middle"
        fill="currentColor"
        fontSize={label.length > 1 ? "16" : "18"}
        fontWeight="700"
        fontFamily="system-ui,Segoe UI,sans-serif"
      >
        {label}
      </text>
    </FittedGlyph>
  );
}

function ClockBadge({ className = "h-full w-full" }: IconProps) {
  return (
    <FittedGlyph fit="clock" className={className}>
      <circle
        cx="32"
        cy="34"
        r="18"
        stroke="currentColor"
        strokeWidth="2.25"
      />
      <path
        d="M32 22v12l8 5"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 12h12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.5"
      />
    </FittedGlyph>
  );
}

export function ChecklistPersonIcon({ className = "h-full w-full" }: IconProps) {
  return (
    <FittedGlyph fit="person" className={className}>
      <circle cx="32" cy="22" r="8" stroke="currentColor" strokeWidth="2.25" />
      <path
        d="M16 50c2.4-9 8.2-13 16-13s13.6 4 16 13"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
      />
    </FittedGlyph>
  );
}

export function ChecklistStoreIcon({ className = "h-full w-full" }: IconProps) {
  return (
    <FittedGlyph fit="store" className={className}>
      <path
        d="M14 28h36v24H14V28Z"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
      <path
        d="M12 28 18 14h28l6 14"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
      <path
        d="M28 52V38h8v14"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
    </FittedGlyph>
  );
}

export function ChecklistTrainingIcon({
  className = "h-full w-full",
}: IconProps) {
  return (
    <FittedGlyph fit="training" className={className}>
      <path
        d="M12 18h18c4 0 6 2 6 6v26c0-3-2-5-6-5H12V18Z"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
      <path
        d="M52 18H34c-4 0-6 2-6 6v26c0-3 2-5 6-5h18V18Z"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinejoin="round"
      />
    </FittedGlyph>
  );
}

/** General keeps the period icon. Other types use a type icon. */
export function ChecklistKindIcon({
  kind,
  recurrence,
  className = "h-full w-full",
}: {
  kind?: ChecklistKind | string | null;
  recurrence: ChecklistRecurrence | string;
  className?: string;
}) {
  const parsed = parseChecklistKind(kind);
  if (parsed === "personal_hygiene") {
    return <ChecklistPersonIcon className={className} />;
  }
  if (parsed === "store_hygiene") {
    return <ChecklistStoreIcon className={className} />;
  }
  if (parsed === "training") {
    return <ChecklistTrainingIcon className={className} />;
  }
  if (recurrence === "daily") {
    return <CalendarBadge label="1" className={className} />;
  }
  if (recurrence === "weekly") {
    return <CalendarBadge label="7" className={className} />;
  }
  if (recurrence === "monthly") {
    return <CalendarBadge label="31" className={className} />;
  }
  if (recurrence === "anytime") {
    return <CalendarBadge label="1" className={className} />;
  }
  return <ClockBadge className={className} />;
}
