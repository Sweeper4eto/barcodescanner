/** Retail health books (здравни книжки): person roster, expiry dates, location scope. */

import { db } from "@/lib/db";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import { isAccountOwner } from "@/lib/client-roles";
import type { SessionPayload } from "@/lib/session";
import {
  compareHealthBookPeople,
  healthBookListedName,
  healthBookUserDisplayName,
  isHealthBookPersonInScope,
  normalizeHealthBookName,
  personStoreIds,
  type HealthBookCandidateDto,
  type HealthBookPersonDto,
  type HealthBookStoreOption,
} from "@/lib/health-books-shared";

export {
  HEALTH_BOOKS_FEATURE_ENABLED,
  compareHealthBookPeople,
  formatHealthBookPersonName,
  healthBookListedName,
  healthBookUserDisplayName,
  isHealthBookDateAllowed,
  isHealthBookPersonInScope,
  isValidHealthBookYmd,
  normalizeHealthBookName,
  personStoreIds,
  type HealthBookCandidateDto,
  type HealthBookPersonDto,
  type HealthBookStoreOption,
} from "@/lib/health-books-shared";

export type HealthBooksAccess = SessionPayload & {
  clientId: string;
  clientRole: "OWNER" | "STORE_MANAGER";
  managedIds: string[];
  enabledStores: HealthBookStoreOption[];
};

export async function listEnabledHealthBookStores(
  clientId: string,
  managedIds: string[],
): Promise<HealthBookStoreOption[]> {
  const ids = [...new Set(managedIds.map((id) => id.trim()).filter(Boolean))];
  if (ids.length === 0) return [];
  const client = await db.client.findUnique({
    where: { id: clientId },
    select: { moduleHealthBooks: true, homeUser: true, active: true },
  });
  if (!client?.active || client.homeUser || client.moduleHealthBooks !== true) {
    return [];
  }
  const stores = await db.store.findMany({
    where: { clientId, active: true, id: { in: ids } },
    select: { id: true, name: true, moduleHealthBooks: true },
    orderBy: { name: "asc" },
  });
  return stores
    .filter((store) => store.moduleHealthBooks !== false)
    .map((store) => ({ id: store.id, name: store.name }));
}

export async function requireHealthBooksAccess(): Promise<HealthBooksAccess> {
  const session = await requireStoreManagerOrOwner();
  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  const enabledStores = await listEnabledHealthBookStores(
    session.clientId,
    managedIds,
  );
  if (enabledStores.length === 0) {
    throw new Error("MODULE_OFF");
  }
  return { ...session, managedIds, enabledStores };
}

async function replacePersonStores(personId: string, storeIds: string[]) {
  const unique = [...new Set(storeIds)];
  await db.healthBookPersonStore.deleteMany({ where: { personId } });
  if (unique.length === 0) return;
  await db.healthBookPersonStore.createMany({
    data: unique.map((storeId) => ({ personId, storeId })),
  });
}

/** Keep location links current for team users already on the list. */
export async function syncListedHealthBookTeamStores(
  clientId: string,
): Promise<void> {
  const rows = await db.healthBookPerson.findMany({
    where: { clientId, listed: true, userId: { not: null } },
    select: {
      id: true,
      user: { select: { storeLinks: { select: { storeId: true } } } },
    },
  });
  for (const row of rows) {
    await replacePersonStores(
      row.id,
      row.user?.storeLinks.map((link) => link.storeId) ?? [],
    );
  }
}

function toPersonDto(input: {
  id: string;
  firstName: string;
  lastName: string;
  expiresOn: string | null;
  userId: string | null;
  storeIds: string[];
  displayName?: string | null;
  username?: string | null;
}): HealthBookPersonDto {
  return {
    id: input.id,
    name: healthBookListedName(input),
    expiresOn: input.expiresOn,
    userId: input.userId,
    storeIds: input.storeIds,
  };
}

export function healthBookPersonNameFromRow(row: {
  userId: string | null;
  firstName: string;
  lastName: string;
  user?: { displayName: string | null; username: string } | null;
}): string {
  return healthBookListedName({
    userId: row.userId,
    firstName: row.firstName,
    lastName: row.lastName,
    displayName: row.user?.displayName,
    username: row.user?.username,
  });
}

export async function listHealthBookPeople(
  access: HealthBooksAccess,
): Promise<HealthBookPersonDto[]> {
  await syncListedHealthBookTeamStores(access.clientId);
  const enabledStoreIds = access.enabledStores.map((store) => store.id);
  const isOwner = isAccountOwner(access.clientRole);
  const rows = await db.healthBookPerson.findMany({
    where: { clientId: access.clientId, listed: true },
    include: {
      storeLinks: { select: { storeId: true } },
      user: {
        select: {
          active: true,
          username: true,
          displayName: true,
          storeLinks: { select: { storeId: true } },
        },
      },
    },
  });

  const people: HealthBookPersonDto[] = [];
  for (const row of rows) {
    if (row.userId && row.user && !row.user.active) continue;
    const storeIds = personStoreIds({
      userId: row.userId,
      userStoreIds: row.user?.storeLinks.map((link) => link.storeId) ?? [],
      extraStoreIds: row.storeLinks.map((link) => link.storeId),
    });
    if (
      !isHealthBookPersonInScope({
        isOwner,
        storeIds,
        enabledStoreIds,
      })
    ) {
      continue;
    }
    people.push(
      toPersonDto({
        id: row.id,
        firstName: row.firstName,
        lastName: row.lastName,
        expiresOn: row.expiresOn,
        userId: row.userId,
        storeIds,
        displayName: row.user?.displayName,
        username: row.user?.username,
      }),
    );
  }
  people.sort(compareHealthBookPeople);
  return people;
}

export async function listHealthBookCandidates(
  access: HealthBooksAccess,
): Promise<HealthBookCandidateDto[]> {
  const listed = await db.healthBookPerson.findMany({
    where: {
      clientId: access.clientId,
      listed: true,
      userId: { not: null },
    },
    select: { userId: true },
  });
  const listedIds = new Set(
    listed.map((row) => row.userId).filter((id): id is string => Boolean(id)),
  );
  const users = await db.user.findMany({
    where: { clientId: access.clientId, active: true, role: "USER" },
    select: {
      id: true,
      username: true,
      displayName: true,
      storeLinks: { select: { storeId: true } },
    },
  });
  const enabledStoreIds = access.enabledStores.map((store) => store.id);
  const isOwner = isAccountOwner(access.clientRole);
  const candidates: HealthBookCandidateDto[] = [];
  for (const user of users) {
    if (listedIds.has(user.id)) continue;
    const storeIds = user.storeLinks.map((link) => link.storeId);
    if (
      !isHealthBookPersonInScope({
        isOwner,
        storeIds,
        enabledStoreIds,
      })
    ) {
      continue;
    }
    candidates.push({
      userId: user.id,
      name: healthBookUserDisplayName(user.displayName, user.username),
      storeIds,
    });
  }
  candidates.sort((a, b) => a.name.localeCompare(b.name, "bg"));
  return candidates;
}

export async function loadHealthBookPersonForAccess(
  access: HealthBooksAccess,
  personId: string,
) {
  const row = await db.healthBookPerson.findFirst({
    where: { id: personId, clientId: access.clientId, listed: true },
    include: {
      storeLinks: { select: { storeId: true } },
      user: {
        select: {
          active: true,
          username: true,
          displayName: true,
          storeLinks: { select: { storeId: true } },
        },
      },
    },
  });
  if (!row) return null;
  if (row.userId && row.user && !row.user.active) return null;
  const storeIds = personStoreIds({
    userId: row.userId,
    userStoreIds: row.user?.storeLinks.map((link) => link.storeId) ?? [],
    extraStoreIds: row.storeLinks.map((link) => link.storeId),
  });
  if (
    !isHealthBookPersonInScope({
      isOwner: isAccountOwner(access.clientRole),
      storeIds,
      enabledStoreIds: access.enabledStores.map((store) => store.id),
    })
  ) {
    return null;
  }
  return { row, storeIds };
}

export function normalizeHealthBookStoreIds(
  requested: string[] | undefined,
  enabledStoreIds: string[],
): string[] | null {
  const enabled = new Set(enabledStoreIds);
  if (!requested || requested.length === 0) return [...enabledStoreIds];
  const unique = [...new Set(requested.map((id) => id.trim()).filter(Boolean))];
  if (unique.length === 0) return [...enabledStoreIds];
  if (unique.some((id) => !enabled.has(id))) return null;
  return unique;
}

export async function createHealthBookPerson(
  access: HealthBooksAccess,
  input: {
    name?: string;
    expiresOn: string;
    storeIds: string[];
    userId?: string | null;
  },
) {
  if (input.userId) {
    const user = await db.user.findFirst({
      where: {
        id: input.userId,
        clientId: access.clientId,
        active: true,
        role: "USER",
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        storeLinks: { select: { storeId: true } },
      },
    });
    if (!user) throw new Error("INVALID_USER");
    const copied = healthBookUserDisplayName(user.displayName, user.username);
    const name = normalizeHealthBookName(input.name ?? "") || copied;
    const storeIds = user.storeLinks.map((link) => link.storeId);
    if (
      !isHealthBookPersonInScope({
        isOwner: isAccountOwner(access.clientRole),
        storeIds,
        enabledStoreIds: access.enabledStores.map((store) => store.id),
      })
    ) {
      throw new Error("INVALID_USER");
    }
    const existing = await db.healthBookPerson.findFirst({
      where: { clientId: access.clientId, userId: user.id },
    });
    if (existing?.listed) throw new Error("ALREADY_LISTED");
    const row = existing
      ? await db.healthBookPerson.update({
          where: { id: existing.id },
          data: {
            firstName: name,
            lastName: "",
            expiresOn: input.expiresOn,
            listed: true,
          },
        })
      : await db.healthBookPerson.create({
          data: {
            clientId: access.clientId,
            userId: user.id,
            firstName: name,
            lastName: "",
            expiresOn: input.expiresOn,
            listed: true,
          },
        });
    await replacePersonStores(row.id, storeIds);
    return { ...row, storeIds };
  }

  const name = normalizeHealthBookName(input.name ?? "");
  const created = await db.healthBookPerson.create({
    data: {
      clientId: access.clientId,
      firstName: name,
      lastName: "",
      expiresOn: input.expiresOn,
      listed: true,
    },
  });
  await replacePersonStores(created.id, input.storeIds);
  return { ...created, storeIds: input.storeIds };
}

export async function updateHealthBookPerson(
  personId: string,
  input: {
    name?: string;
    expiresOn: string | null;
    storeIds?: string[];
    userId: string | null;
    previousStoreIds: string[];
    enabledStoreIds: string[];
  },
) {
  await db.healthBookPerson.update({
    where: { id: personId },
    data: {
      firstName: normalizeHealthBookName(input.name ?? ""),
      lastName: "",
      expiresOn: input.expiresOn,
    },
  });
  if (input.userId || !input.storeIds) return;
  const enabled = new Set(input.enabledStoreIds);
  const kept = input.previousStoreIds.filter((id) => !enabled.has(id));
  await replacePersonStores(personId, [...kept, ...input.storeIds]);
}

export async function removeHealthBookPerson(input: {
  personId: string;
  userId: string | null;
}) {
  if (input.userId) {
    await db.healthBookPerson.update({
      where: { id: input.personId },
      data: { listed: false },
    });
    return;
  }
  await db.healthBookPerson.delete({ where: { id: input.personId } });
}

export function toHealthBookPersonDto(input: {
  id: string;
  firstName: string;
  lastName: string;
  expiresOn: string | null;
  userId: string | null;
  storeIds: string[];
  displayName?: string | null;
  username?: string | null;
}): HealthBookPersonDto {
  return toPersonDto(input);
}
