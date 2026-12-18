/**
 * Team → People row: open the edit sheet (hours, stores, password, role).
 * Self is included so owners/managers can open their own profile and see
 * hours worked — same path as tapping any other teammate.
 */
export function canOpenTeamPersonCard(args: {
  personUserId: string;
  viewerUserId: string;
}): boolean {
  return Boolean(args.personUserId.trim() && args.viewerUserId.trim());
}
