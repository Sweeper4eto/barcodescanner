import { db } from "@/lib/db";
import { isAccountOwner, isStoreManagerLike } from "@/lib/client-roles";
import { listManagedStoreIds } from "@/lib/client-owner";
import {
  compareHealthBookPeople,
  healthBookListedName,
  isHealthBookPersonInScope,
  personStoreIds,
} from "@/lib/health-books-shared";
import {
  listEnabledHealthBookStores,
  syncListedHealthBookTeamStores,
} from "@/lib/health-books";
import {
  HEALTH_BOOK_NOTIFY_KIND,
  healthBookDaysUntilExpiry,
  healthBookItemsForNotify,
  healthBookNotifyPrefsFromUserRow,
  shouldSendHealthBookNotifyNow,
} from "@/lib/health-book-notify-prefs";
import {
  clientDefaultsFromRow,
  mergeClientDefaults,
  prefsFromUserRow,
} from "@/lib/expiry-notification-prefs";
import { userPrefsSelect } from "@/lib/push-expiry";
import {
  isPushConfigured,
  sendPushToSubscription,
  type PushPayload,
} from "@/lib/push";
import { t, type Locale } from "@/i18n";

export type HealthBookNotifyItem = {
  name: string;
  daysUntilExpiry: number;
};

export async function healthBookNotifyAvailableForUser(input: {
  userId: string;
  clientId: string | null;
  clientRole: string | null;
  homeUser: boolean;
}): Promise<boolean> {
  if (!input.clientId || input.homeUser) return false;
  if (!isStoreManagerLike(input.clientRole)) return false;
  const managedIds = await listManagedStoreIds(
    input.userId,
    input.clientId,
    input.clientRole,
  );
  const enabled = await listEnabledHealthBookStores(input.clientId, managedIds);
  return enabled.length > 0;
}

export async function listHealthBookPeopleForNotify(input: {
  userId: string;
  clientId: string;
  clientRole: string | null;
  now?: Date;
}): Promise<HealthBookNotifyItem[]> {
  const now = input.now ?? new Date();
  const managedIds = await listManagedStoreIds(
    input.userId,
    input.clientId,
    input.clientRole,
  );
  const enabledStores = await listEnabledHealthBookStores(
    input.clientId,
    managedIds,
  );
  const enabledStoreIds = enabledStores.map((store) => store.id);
  if (enabledStoreIds.length === 0) return [];

  await syncListedHealthBookTeamStores(input.clientId);
  const isOwner = isAccountOwner(input.clientRole);
  const rows = await db.healthBookPerson.findMany({
    where: { clientId: input.clientId, listed: true },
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

  const people: Array<HealthBookNotifyItem & { expiresOn: string | null }> = [];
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
    const days = healthBookDaysUntilExpiry(row.expiresOn, now);
    if (days == null) continue;
    people.push({
      name: healthBookListedName({
        userId: row.userId,
        firstName: row.firstName,
        lastName: row.lastName,
        displayName: row.user?.displayName,
        username: row.user?.username,
      }),
      daysUntilExpiry: days,
      expiresOn: row.expiresOn,
    });
  }

  people.sort(compareHealthBookPeople);
  return people.map(({ name, daysUntilExpiry }) => ({ name, daysUntilExpiry }));
}

export function buildHealthBookDigestPayload(
  items: HealthBookNotifyItem[],
  locale: Locale = "en",
  withinDays = 14,
): PushPayload | null {
  if (items.length === 0) return null;
  const first = items[0]!;
  if (items.length === 1) {
    return {
      title: t("push.healthBookSingle", { name: first.name }, locale),
      body: t(
        "push.healthBookSingleBody",
        { days: first.daysUntilExpiry },
        locale,
      ),
      url: "/app/health-books",
    };
  }
  return {
    title: t(
      "push.healthBookMany",
      { count: items.length, days: withinDays },
      locale,
    ),
    body: t("push.healthBookManyBody", { name: first.name }, locale),
    url: "/app/health-books",
  };
}

function subscriptionLocale(locale: string): Locale {
  return locale === "bg" ? "bg" : "en";
}

export async function sendHealthBookDigests(): Promise<{
  users: number;
  sent: number;
  skipped: boolean;
}> {
  if (!isPushConfigured()) {
    return { users: 0, sent: 0, skipped: true };
  }

  const now = new Date();
  const users = await db.user.findMany({
    where: {
      active: true,
      role: "USER",
      clientId: { not: null },
      clientRole: { in: ["OWNER", "STORE_MANAGER"] },
    },
    select: {
      id: true,
      clientId: true,
      clientRole: true,
      healthBookNotifyEnabled: true,
      healthBookNotifyDays: true,
      healthBookNotifyTime: true,
      ...userPrefsSelect,
      client: {
        select: {
          ...userPrefsSelect.client.select,
          homeUser: true,
          moduleHealthBooks: true,
          active: true,
        },
      },
      pushSubscriptions: {
        select: {
          id: true,
          endpoint: true,
          p256dh: true,
          auth: true,
          locale: true,
        },
      },
    },
  });

  let usersNotified = 0;
  let totalSent = 0;

  for (const user of users) {
    if (!user.clientId || user.pushSubscriptions.length === 0) continue;
    if (!user.client?.active || user.client.homeUser) continue;
    if (user.client.moduleHealthBooks !== true) continue;

    const expiryPrefs = mergeClientDefaults(
      prefsFromUserRow(user),
      clientDefaultsFromRow(user.client),
    );
    const notifyPrefs = healthBookNotifyPrefsFromUserRow(user);
    if (!notifyPrefs.enabled) continue;

    const lastLog = await db.pushNotificationLog.findFirst({
      where: { userId: user.id, kind: HEALTH_BOOK_NOTIFY_KIND },
      orderBy: { sentAt: "desc" },
    });
    if (
      !shouldSendHealthBookNotifyNow(
        { ...notifyPrefs, timezone: expiryPrefs.timezone },
        lastLog?.sentAt ?? null,
        now,
      )
    ) {
      continue;
    }

    const people = await listHealthBookPeopleForNotify({
      userId: user.id,
      clientId: user.clientId,
      clientRole: user.clientRole,
      now,
    });
    const due = healthBookItemsForNotify(people, notifyPrefs.days);
    if (due.length === 0) continue;

    let userSent = 0;
    for (const subscription of user.pushSubscriptions) {
      const payload = buildHealthBookDigestPayload(
        due,
        subscriptionLocale(subscription.locale),
        notifyPrefs.days,
      );
      if (!payload) continue;
      const result = await sendPushToSubscription(subscription, payload);
      if (result === "sent") userSent += 1;
    }

    if (userSent > 0) {
      await db.pushNotificationLog.create({
        data: { userId: user.id, kind: HEALTH_BOOK_NOTIFY_KIND },
      });
      usersNotified += 1;
      totalSent += userSent;
    }
  }

  return { users: usersNotified, sent: totalSent, skipped: false };
}
