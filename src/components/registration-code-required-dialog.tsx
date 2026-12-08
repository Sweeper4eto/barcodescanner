"use client";

import { appButtonPrimaryFull } from "@/lib/app-ui";
import { useT } from "@/components/i18n-provider";
import {
  REGISTRATION_SUPPORT_EMAIL,
  REGISTRATION_SUPPORT_PHONE_DISPLAY,
  REGISTRATION_SUPPORT_PHONE_TEL,
} from "@/lib/registration-code-public";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function RegistrationCodeRequiredDialog({ open, onClose }: Props) {
  const { t } = useT();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 px-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="registration-code-required-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[22rem] rounded-2xl border border-card-border bg-background px-5 pb-5 pt-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <h2
          id="registration-code-required-title"
          className="text-center text-xl font-semibold leading-tight text-foreground"
        >
          {t("auth.registrationClosedTitle")}
        </h2>
        <p className="mt-3 text-center text-sm leading-relaxed text-muted">
          {t("auth.registrationClosedBody")}
        </p>
        <div className="mt-4 space-y-2 rounded-xl border border-card-border px-3 py-3 text-sm">
          <p className="text-muted">{t("auth.registrationClosedPhoneLabel")}</p>
          <a
            href={`tel:${REGISTRATION_SUPPORT_PHONE_TEL}`}
            className="block font-semibold text-primary underline-offset-2 hover:underline"
          >
            {REGISTRATION_SUPPORT_PHONE_DISPLAY}
          </a>
          <p className="pt-1 text-muted">
            {t("auth.registrationClosedEmailLabel")}
          </p>
          <a
            href={`mailto:${REGISTRATION_SUPPORT_EMAIL}`}
            className="block break-all font-semibold text-primary underline-offset-2 hover:underline"
          >
            {REGISTRATION_SUPPORT_EMAIL}
          </a>
        </div>
        <button
          type="button"
          className={`mt-5 ${appButtonPrimaryFull}`}
          onClick={onClose}
        >
          {t("auth.registrationClosedGotIt")}
        </button>
      </div>
    </div>
  );
}
