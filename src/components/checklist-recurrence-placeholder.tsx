import type { ComponentPropsWithoutRef } from "react";
import type { ChecklistKind, ChecklistRecurrence } from "@/lib/checklist";
import { parseChecklistKind } from "@/lib/checklist";
import { ChecklistKindIcon } from "@/components/checklist-kind-icon";
import { CARD_ICON_ART_SIZE_CLASS } from "@/lib/card-icon";

type Props = ComponentPropsWithoutRef<"div"> & {
  recurrence: ChecklistRecurrence | string;
  /** Task type icon. Defaults to general. */
  kind?: ChecklistKind | string | null;
  /** Icon color (defaults to accent mint). */
  toneClassName?: string;
};

/**
 * Checklist tile in the same mint-glow language as
 * {@link NoPicturePlaceholder}. Period text sits on the card, not inside
 * the tile, so the icon can stay the shared card size.
 */
export function ChecklistRecurrencePlaceholder({
  recurrence,
  kind = "general",
  toneClassName = "text-accent",
  className = "",
  ...props
}: Props) {
  const parsedKind = parseChecklistKind(kind);

  return (
    <div
      data-checklist-kind={parsedKind}
      data-card-icon=""
      className={`card-icon-tile relative flex items-center justify-center overflow-hidden border border-current/30 bg-zinc-950 ${toneClassName} ${className}`}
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
        className={`card-icon-art relative flex ${CARD_ICON_ART_SIZE_CLASS} items-center justify-center`}
      >
        <ChecklistKindIcon kind={parsedKind} recurrence={recurrence} />
      </div>
    </div>
  );
}
