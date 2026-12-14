/** Stores that already have a custom working-hours override. */
export function scheduleCustomHoursConfigured<
  T extends {
    id: string;
    customHours: boolean;
    scheduleOpenMin: number | null;
    scheduleCloseMin: number | null;
  },
>(stores: T[]): T[] {
  return stores.filter(
    (store) =>
      store.customHours &&
      store.scheduleOpenMin != null &&
      store.scheduleCloseMin != null,
  );
}

/** Stores still available to pick when adding another custom override. */
export function scheduleCustomHoursAvailable<
  T extends {
    id: string;
    customHours: boolean;
    scheduleOpenMin: number | null;
    scheduleCloseMin: number | null;
  },
>(stores: T[]): T[] {
  const taken = new Set(
    scheduleCustomHoursConfigured(stores).map((store) => store.id),
  );
  return stores.filter((store) => !taken.has(store.id));
}
