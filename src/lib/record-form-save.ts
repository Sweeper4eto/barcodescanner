/**
 * Shared Save enable rules for add/edit record forms.
 * New: required fields must be filled. Edit: a change is also required.
 */
export function recordFormSaveEnabled(input: {
  mode: "create" | "edit";
  requiredReady: boolean;
  dirty: boolean;
}): boolean {
  if (!input.requiredReady) return false;
  return input.mode === "create" || input.dirty;
}

export function sameStringList(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length && left.every((value, index) => value === right[index])
  );
}

export function sameIdSet(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false;
  const ids = new Set(left);
  return right.every((id) => ids.has(id));
}
