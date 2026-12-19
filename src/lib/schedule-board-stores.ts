import { isAccountOwner, isStoreManagerLike } from "@/lib/client-roles";
import type { ScheduleAccess } from "@/lib/schedule";

export type ScheduleBoardStoreInput = {
  id: string;
  name: string;
  scheduleAccess: ScheduleAccess;
};

export type ScheduleBoardStore = {
  id: string;
  name: string;
  /** Owner, or store manager for this location. */
  canEdit: boolean;
};

/**
 * Which store columns appear on the schedule board.
 *
 * - Account owner always sees every non-disabled location (ignores seeAllStores).
 * - seeAllStores off (managers/staff) → only the header-selected store (if allowed).
 * - seeAllStores on → every non-disabled location on the account, including private.
 * - canEdit: account owner → all shown stores; manager → managed ids only; member → never.
 */
export function resolveScheduleBoardStores(args: {
  role: string | null | undefined;
  selectedStoreId: string | null | undefined;
  seeAllStores: boolean;
  clientStores: ScheduleBoardStoreInput[];
  managedStoreIds: Iterable<string>;
}): ScheduleBoardStore[] {
  const managed = new Set(
    [...args.managedStoreIds].map((id) => id.trim()).filter(Boolean),
  );
  const selected = args.selectedStoreId?.trim() || "";
  const owner = isAccountOwner(args.role);
  const managerLike = isStoreManagerLike(args.role);
  // Toggle is for managers/staff only; owners always get the multi-store board.
  const showAll = owner || args.seeAllStores;

  const canSeeStore = (store: ScheduleBoardStoreInput): boolean => {
    if (store.scheduleAccess === "disabled") return false;
    if (owner) return true;
    // Account-wide board: staff and managers see every remaining location.
    if (showAll) return true;
    if (managerLike && managed.has(store.id)) return true;
    if (store.scheduleAccess === "private") return false;
    return store.scheduleAccess === "public";
  };

  const withEdit = (store: ScheduleBoardStoreInput): ScheduleBoardStore => ({
    id: store.id,
    name: store.name,
    canEdit: owner || (managerLike && managed.has(store.id)),
  });

  const visible = args.clientStores.filter(canSeeStore);

  if (!showAll) {
    if (!selected) return [];
    const one = visible.find((store) => store.id === selected);
    return one ? [withEdit(one)] : [];
  }

  return visible
    .map(withEdit)
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}
