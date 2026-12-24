import type { ComponentPropsWithoutRef } from "react";
import type { ChecklistKind, ChecklistRecurrence } from "@/lib/checklist";
import { parseChecklistKind } from "@/lib/checklist";
import { ChecklistKindIcon } from "@/components/checklist-kind-icon";

type Props = ComponentPropsWithoutRef<"div"> & {
  recurrence: ChecklistRecurrence | string;
  /** Task type icon. Defaults to general. */
  kind?: ChecklistKind | string | null;
  /** Short period label drawn inside the tile under the calendar/clock. */
  caption?: string;
  /** Icon + caption color (defaults to accent mint). */
  toneClassName?: string;
};

/**
 * Checklist “no picture” tile in the same mint-glow language as
 * {@link NoPicturePlaceholder}, with period cue: 1 / 7 / 31 / clock.
 * Optional `caption` sits inside the box under the art (Дневен / Седмичен / …).
 */
export function ChecklistRecurrencePlaceholder({
  recurrence,
  kind = "general",
  caption,
  toneClassName = "text-accent",
  className = "",
  ...props
}: Props) {
  const captionText = caption?.trim() ?? "";
  const hasCaption = Boolean(captionText);
  const parsedKind = parseChecklistKind(kind);
  // Scale type by longest word so "Еднократно" stays one full line (no ellipsis).
  const captionLen = captionText.length;
  const captionClass =
    captionLen > 9
      ? "text-[6px] tracking-tighter"
      : captionLen > 8
        ? "text-[7px] tracking-tighter"
        : captionLen > 6
          ? "text-[8px] tracking-tight"
          : "text-[9px] tracking-tight";

  return (
    <div
      data-checklist-kind={parsedKind}
      className={`relative flex flex-col items-center justify-center overflow-hidden border border-current/30 bg-zinc-950 ${toneClassName} ${
        hasCaption ? "gap-0.5 px-0.5 pb-1 pt-1" : ""
      } ${className}`}
      {...props}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          background:
            "radial-gradient(circle at center, currentColor, transparent 68%)",
        }}
        aria-hidden
      />
      <div
        className={`relative flex min-h-0 shrink items-center justify-center ${
          hasCaption ? "h-[64%] w-[80%]" : "h-[82%] w-[82%]"
        }`}
      >
        <ChecklistKindIcon kind={parsedKind} recurrence={recurrence} />
      </div>
      {hasCaption ? (
        <span
          className={`relative z-[1] max-w-full whitespace-nowrap text-center font-semibold leading-none ${captionClass}`}
          title={captionText}
        >
          {captionText}
        </span>
      ) : null}
    </div>
  );
}
