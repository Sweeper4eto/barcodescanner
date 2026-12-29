"use client";

import { useRef, useState } from "react";
import { CancelButton } from "@/components/cancel-button";
import { ConfirmButton } from "@/components/confirm-button";
import {
  ExpiryDatePicker,
  type ExpiryDatePickerHandle,
} from "@/components/expiry-date-picker";
import { useT } from "@/components/i18n-provider";
import {
  appContentMaxW,
  appFooterButtonGrid,
} from "@/lib/app-ui";

type Props = {
  onCancel: () => void;
  onConfirm: (expiryYmd: string) => void;
};

export function DocumentBulkExpiryDialog({ onCancel, onConfirm }: Props) {
  const { t } = useT();
  const datePickerRef = useRef<ExpiryDatePickerHandle>(null);
  const [expiryYmd, setExpiryYmd] = useState("");

  function confirmDate() {
    const flushed = datePickerRef.current?.flush() ?? expiryYmd;
    if (!flushed || !/^\d{4}-\d{2}-\d{2}$/.test(flushed)) return;
    onConfirm(flushed);
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="document-bulk-expiry-title"
    >
      <div
        className={`flex max-h-full w-full ${appContentMaxW} flex-col overflow-hidden rounded-2xl border border-card-border bg-background`}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <h2
            id="document-bulk-expiry-title"
            className="mb-2 text-sm font-semibold text-foreground"
          >
            {t("addDocument.bulkSetDateTitle")}
          </h2>
          <p className="mb-3 text-sm text-muted">
            {t("addDocument.bulkSetDateMessage")}
          </p>
          <ExpiryDatePicker
            ref={datePickerRef}
            value={expiryYmd}
            onChange={setExpiryYmd}
            allowPast
            compact
          />
        </div>
        <div className={`shrink-0 border-t border-card-border px-3 py-3 ${appFooterButtonGrid}`}>
          <CancelButton onClick={onCancel}>{t("common.cancel")}</CancelButton>
          <ConfirmButton disabled={!expiryYmd} onClick={confirmDate}>
            {t("addDocument.bulkSetDateConfirm")}
          </ConfirmButton>
        </div>
      </div>
    </div>
  );
}
