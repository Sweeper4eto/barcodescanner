/** Client-safe registration code helpers (no Node/Prisma imports). */

export const REGISTRATION_CODE_LENGTH = 8;

/** Public contacts for requesting a closed-registration invite code. */
export const REGISTRATION_SUPPORT_PHONE_DISPLAY = "+359 887 628 654";
export const REGISTRATION_SUPPORT_PHONE_TEL = "+359887628654";
export const REGISTRATION_SUPPORT_EMAIL = "expire365@gmail.com";

export type RegistrationCodeIssue = "missing" | "digits" | "length" | null;

export function normalizeRegistrationCode(code: string): string {
  return code.trim().replace(/\s+/g, "");
}

/** True when the register form should show the closed-registration popup. */
export function isRegistrationCodeMissing(code: string): boolean {
  return normalizeRegistrationCode(code).length === 0;
}

export function getRegistrationCodeIssue(code: string): RegistrationCodeIssue {
  const normalized = normalizeRegistrationCode(code);
  if (!normalized) return "missing";
  if (!/^\d+$/.test(normalized)) return "digits";
  if (normalized.length !== REGISTRATION_CODE_LENGTH) return "length";
  return null;
}

/**
 * Popup only when the rest of the form is valid and the only problem is the
 * registration code (missing or not a valid 8-digit code).
 */
export function shouldShowRegistrationClosedDialog(
  otherFieldsValid: boolean,
  code: string,
): boolean {
  return otherFieldsValid && getRegistrationCodeIssue(code) !== null;
}
