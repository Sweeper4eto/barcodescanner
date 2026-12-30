/**
 * Team → People row: open the edit sheet (hours, stores, password, role).
 * Self is included so owners/managers can open their own profile and see
 * hours worked — same path as tapping any other teammate.
 */
import { sameIdSet } from "@/lib/record-form-save";

export function canOpenTeamPersonCard(args: {
  personUserId: string;
  viewerUserId: string;
}): boolean {
  return Boolean(args.personUserId.trim() && args.viewerUserId.trim());
}

export type TeamUserFormSnapshot = {
  displayName: string;
  username: string;
  password: string;
  role: string;
  canRemoveExpiry: boolean;
  storeIds: string[];
};

export function teamUserFormDirty(
  original: TeamUserFormSnapshot,
  current: TeamUserFormSnapshot,
): boolean {
  return (
    original.displayName.trim() !== current.displayName.trim() ||
    original.username !== current.username ||
    current.password.length > 0 ||
    original.role !== current.role ||
    original.canRemoveExpiry !== current.canRemoveExpiry ||
    !sameIdSet(original.storeIds, current.storeIds)
  );
}
