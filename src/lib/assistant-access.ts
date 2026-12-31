/** Resolve which app data the signed-in user may already read. */

import { requireSession } from "@/lib/auth";
import {
  isAccountOwner,
  isRegulatoryRole,
  isStoreManagerLike,
} from "@/lib/client-roles";
import { listManagedStoreIds } from "@/lib/client-owner";
import { db } from "@/lib/db";
import { parseScheduleAccess } from "@/lib/schedule";
import type { SessionPayload } from "@/lib/session";
import { isStoreModuleEnabled } from "@/lib/store-module-access";
import { isScheduleVisibleOnHome } from "@/lib/store-modules";
import type { AssistantSection } from "@/lib/assistant-shared";

export type AssistantStore = { id: string; name: string };

export type AssistantAccess = SessionPayload & {
  clientId: string;
  clientRole: string;
  homeUser: boolean;
  stores: AssistantStore[];
  selectedStoreId: string;
  selectedStoreName: string;
  sections: AssistantSection[];
  managerLike: boolean;
  accountOwner: boolean;
  regulatory: boolean;
};

function uniqueSections(sections: AssistantSection[]): AssistantSection[] {
  return [...new Set(sections)];
}

async function scheduleReadable(input: {
  storeId: string;
  managerLike: boolean;
  linked: boolean;
}): Promise<boolean> {
  const store = await db.store.findUnique({
    where: { id: input.storeId },
    select: {
      scheduleAccess: true,
      client: {
        select: {
          scheduleEnabled: true,
          scheduleAccess: true,
          scheduleSeeAllStores: true,
        },
      },
    },
  });
  if (!store?.client) return false;
  const access = parseScheduleAccess(
    store.scheduleAccess ?? store.client.scheduleAccess,
  );
  const visible = isScheduleVisibleOnHome({
    scheduleEnabled: store.client.scheduleEnabled,
    scheduleAccess: access,
    canManage: input.managerLike,
    seeAllStores: store.client.scheduleSeeAllStores,
  });
  if (!visible) return false;
  return input.managerLike || input.linked || store.client.scheduleSeeAllStores;
}

export async function resolveAssistantAccess(
  storeId: string,
): Promise<AssistantAccess> {
  const session = await requireSession();
  if (session.role !== "USER" || !session.clientId) {
    throw new Error("FORBIDDEN");
  }
  const requested = storeId.trim();
  if (!requested) throw new Error("MISSING_STORE");

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      active: true,
      username: true,
      clientId: true,
      clientRole: true,
      client: {
        select: {
          active: true,
          homeUser: true,
          moduleIncoming: true,
        },
      },
      storeLinks: {
        where: { store: { active: true } },
        select: { store: { select: { id: true, name: true } } },
        orderBy: { store: { name: "asc" } },
      },
    },
  });
  if (
    !user?.active ||
    !user.clientId ||
    !user.client?.active ||
    user.clientId !== session.clientId
  ) {
    throw new Error("FORBIDDEN");
  }

  const stores = user.storeLinks.map((link) => link.store);
  const selected = stores.find((store) => store.id === requested);
  if (!selected) throw new Error("FORBIDDEN");

  const clientRole = user.clientRole ?? "MEMBER";
  if (isRegulatoryRole(clientRole)) throw new Error("FORBIDDEN");
  const managerLike = isStoreManagerLike(clientRole);
  const accountOwner = isAccountOwner(clientRole);
  const homeUser = user.client.homeUser === true;
  const linked = true;

  const sections: AssistantSection[] = [
    "stores",
    "help",
    "expiry",
    "notifications",
    "support",
  ];
  if (homeUser) sections.push("buyList");
  if (!homeUser) {
    if (await isStoreModuleEnabled(selected.id, "checklists")) {
      sections.push("tasks");
    }
    if (await isStoreModuleEnabled(selected.id, "temperature")) {
      sections.push("temperature");
    }
    if (user.client.moduleIncoming === true) {
      sections.push("incoming");
    }
    if (managerLike) {
      sections.push("writeOffs");
      const managedIds = await listManagedStoreIds(
        session.userId,
        user.clientId,
        clientRole,
      );
      const healthOn = (
        await Promise.all(
          managedIds.map((id) => isStoreModuleEnabled(id, "healthBooks")),
        )
      ).some(Boolean);
      if (healthOn) sections.push("healthBooks");
      if (await isStoreModuleEnabled(selected.id, "ddd")) {
        sections.push("ddd");
      }
      sections.push("team");
      sections.push("settings");
      if (await isStoreModuleEnabled(selected.id, "analytics")) {
        sections.push("analytics");
      }
    }
  }
  if (accountOwner && !homeUser) {
    sections.push("billing");
    sections.push("activity");
  }
  if (
    await scheduleReadable({
      storeId: selected.id,
      managerLike,
      linked,
    })
  ) {
    sections.push("schedule");
  }

  return {
    ...session,
    username: user.username,
    clientId: user.clientId,
    clientRole,
    homeUser,
    stores,
    selectedStoreId: selected.id,
    selectedStoreName: selected.name,
    sections: uniqueSections(sections),
    managerLike,
    accountOwner,
    regulatory: false,
  };
}

export function assistantCanRead(
  access: AssistantAccess,
  section: AssistantSection,
): boolean {
  return access.sections.includes(section);
}

export function assistantStoreOrSelected(
  access: AssistantAccess,
  storeId?: string,
): AssistantStore | null {
  const id = storeId?.trim() || access.selectedStoreId;
  return access.stores.find((store) => store.id === id) ?? null;
}
