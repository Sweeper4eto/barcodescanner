"use client";

import { useT } from "@/components/i18n-provider";
import { CheckIcon } from "@/components/app-nav-icons";
import { ChecklistRecurrencePlaceholder } from "@/components/checklist-recurrence-placeholder";
import type { ChecklistTaskDto } from "@/lib/checklist";
import { checklistTaskAccentClass } from "@/lib/checklist-accent";

export { recurrenceAccentClass } from "@/lib/checklist-accent";

type Props = {
  task: ChecklistTaskDto;
  recurrenceLabel: string;
  /** Short period label on the card (Дневен / Седмичен / …). */
  recurrenceBadge: string;
  onOpen: () => void;
  onToggleChecked: () => void;
  /** When false, checkbox is disabled (e.g. viewing another day). */
  canToggle?: boolean;
};

export function ChecklistCard({
  task,
  recurrenceLabel,
  recurrenceBadge,
  onOpen,
  onToggleChecked,
  canToggle = true,
}: Props) {
  const { t } = useT();
  const checked = task.completedToday;
  const accent = checklistTaskAccentClass(task.kind, task.recurrence);
  const note = task.note?.trim() ?? "";

  return (
    <article
      className={`flex w-full overflow-hidden rounded-xl border ${
        checked
          ? "border-primary bg-selected ring-1 ring-primary/50"
          : "app-ticket-gradient"
      }`}
    >
      <div
        className={`w-1 shrink-0 self-stretch ${
          checked ? "bg-primary" : "bg-card-border"
        }`}
        aria-hidden
      />

      <div className="flex min-w-0 flex-1 items-center gap-1.5 px-1 py-1">
        <button
          type="button"
          aria-label={t("checklists.viewTask")}
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left"
          onClick={onOpen}
        >
          <ChecklistRecurrencePlaceholder
            recurrence={task.recurrence}
            kind={task.kind}
            toneClassName={accent}
            className="size-12 shrink-0 rounded-lg"
            title={recurrenceLabel}
            aria-label={recurrenceLabel}
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <p
              title={task.title}
              className={`line-clamp-2 break-words text-sm font-semibold leading-tight ${
                checked
                  ? "text-foreground/70 line-through"
                  : "text-foreground"
              }`}
            >
              {task.title}
            </p>
            <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
              {recurrenceBadge}
              {" · "}
              {task.kind === "personal_hygiene"
                ? t("checklists.kindPersonalHygiene")
                : task.kind === "store_hygiene"
                  ? t("checklists.kindStoreHygiene")
                  : task.kind === "training"
                    ? t("checklists.kindTraining")
                    : t("checklists.kindGeneral")}
            </p>
            {task.kind === "training" && task.trainer?.trim() ? (
              <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
                {t("checklists.trainerLabel", { name: task.trainer.trim() })}
              </p>
            ) : null}
            {task.assignee ? (
              <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
                {t("checklists.assigneeLabel", {
                  name:
                    task.assignee.displayName?.trim() || task.assignee.username,
                })}
              </p>
            ) : null}
            {checked && task.completedTodayBy ? (
              <p className="mt-0.5 truncate text-[10px] leading-tight text-muted">
                {t("checklists.doneBy", {
                  name:
                    task.completedTodayBy.displayName?.trim() ||
                    task.completedTodayBy.username,
                })}
              </p>
            ) : note ? (
              <p
                title={note}
                className="mt-0.5 truncate text-[10px] leading-tight text-muted"
              >
                {note}
              </p>
            ) : null}
          </div>
        </button>

        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          disabled={!canToggle || (!task.dueToday && !checked)}
          aria-label={
            checked ? t("checklists.markNotDone") : t("checklists.markDone")
          }
          title={
            checked ? t("checklists.markNotDone") : t("checklists.markDone")
          }
          className={`flex size-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors disabled:opacity-40 ${
            checked
              ? "border-primary bg-selected text-primary"
              : "border-muted bg-transparent"
          }`}
          onClick={(event) => {
            event.stopPropagation();
            onToggleChecked();
          }}
        >
          {checked ? <CheckIcon className="size-3.5" /> : null}
        </button>
      </div>
    </article>
  );
}
