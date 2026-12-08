/** Admin accounts list + dashboard counters (pure helpers). */

export type AccountActiveFilter = "active" | "inactive" | "all";

export type AdminAccountStatClient = {
  homeUser: boolean;
  active: boolean;
  paymentsRequired: boolean;
  /**
   * Active locations that bill (store.active and monthlyFee > 0).
   * Header still requires the account to be active with paymentsRequired.
   */
  activeStoreCount: number;
};

export function filterClientsByActiveStatus<T extends { active: boolean }>(
  clients: T[],
  filter: AccountActiveFilter,
): T[] {
  if (filter === "all") return clients;
  if (filter === "active") return clients.filter((client) => client.active);
  return clients.filter((client) => !client.active);
}

/** Paying business account that is turned on. */
export function isBillableActiveBusinessClient(client: {
  homeUser: boolean;
  active: boolean;
  paymentsRequired: boolean;
}): boolean {
  return !client.homeUser && client.active && client.paymentsRequired;
}

export function countBillableBusinessAccounts(
  clients: Array<{
    homeUser: boolean;
    active: boolean;
    paymentsRequired: boolean;
  }>,
): number {
  return clients.filter(isBillableActiveBusinessClient).length;
}

/**
 * Live locations for the accounts header: billable active stores under
 * active business accounts that have payments turned on. Accounts with
 * payments off contribute 0, even if they have active stores.
 */
export function countBillableLiveLocations(
  clients: AdminAccountStatClient[],
): number {
  return clients.reduce((sum, client) => {
    if (!isBillableActiveBusinessClient(client)) return sum;
    return sum + Math.max(0, client.activeStoreCount);
  }, 0);
}
