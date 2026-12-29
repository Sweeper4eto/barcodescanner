/**
 * Client-safe upload path checks (no Node fs/crypto).
 * Keep in sync with server upload storage rules in upload.ts.
 */

const IMAGE_NAME =
  /^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp|gif|pdf|csv|txt|xls|xlsx)$/;

export function isSafeUploadFilename(filename: string): boolean {
  if (!filename) return false;
  if (
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("..")
  ) {
    return false;
  }
  return IMAGE_NAME.test(filename);
}

export function isLocalUploadPath(value: string | null | undefined): boolean {
  if (!value || !value.startsWith("/uploads/")) return false;
  return isSafeUploadFilename(value.slice("/uploads/".length));
}
