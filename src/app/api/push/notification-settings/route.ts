import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  clientDefaultsFromRow,
  expiryNotificationPrefsSchema,
  mergeClientDefaults,
  messageKeyForExpiryPrefsError,
  prefsFromUserRow,
  prefsToUserData,
} from "@/lib/expiry-notification-prefs";
import { healthBookNotifyAvailableForUser } from "@/lib/health-book-notify";
import {
  alertsFullyOff,
  healthBookNotifyPrefsFromUserRow,
  healthBookNotifyPrefsSchema,
  healthBookNotifyPrefsToUserData,
  messageKeyForHealthBookNotifyError,
} from "@/lib/health-book-notify-prefs";
import { userPrefsSelect } from "@/lib/push-expiry";
import { apiT } from "@/i18n";

async function sessionOrForbidden(request: Request) {
  try {
    return await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }
}

function serializePrefs(
  prefs: ReturnType<typeof mergeClientDefaults>,
  stores: Array<{ id: string; name: string }>,
  healthBooks: {
    available: boolean;
    enabled: boolean;
    days: number;
    time: string;
  },
) {
  return {
    ...prefs,
    stores,
    healthBooksAvailable: healthBooks.available,
    healthBookEnabled: healthBooks.enabled,
    healthBookDays: healthBooks.days,
    healthBookTime: healthBooks.time,
  };
}

export async function GET(request: Request) {
  const session = await sessionOrForbidden(request);
  if (session instanceof NextResponse) return session;

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      ...userPrefsSelect,
      clientId: true,
      clientRole: true,
      healthBookNotifyEnabled: true,
      healthBookNotifyDays: true,
      healthBookNotifyTime: true,
      client: {
        select: {
          ...userPrefsSelect.client.select,
          homeUser: true,
        },
      },
      storeLinks: {
        where: { store: { active: true } },
        select: { store: { select: { id: true, name: true } } },
      },
    },
  });

  if (!user) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const prefs = mergeClientDefaults(
    prefsFromUserRow(user),
    clientDefaultsFromRow(user.client ?? undefined),
  );
  const stores = user.storeLinks.map((link) => link.store);
  const healthBooks = healthBookNotifyPrefsFromUserRow(user);
  const available = await healthBookNotifyAvailableForUser({
    userId: session.userId,
    clientId: user.clientId,
    clientRole: user.clientRole,
    homeUser: user.client?.homeUser === true,
  });

  return NextResponse.json({
    settings: serializePrefs(prefs, stores, {
      available,
      enabled: healthBooks.enabled,
      days: healthBooks.days,
      time: healthBooks.time,
    }),
  });
}

export async function PATCH(request: Request) {
  const session = await sessionOrForbidden(request);
  if (session instanceof NextResponse) return session;

  const json = await request.json().catch(() => null);
  const parsed = expiryNotificationPrefsSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, messageKeyForExpiryPrefsError(parsed.error)) },
      { status: 400 },
    );
  }

  const assigned = await db.userStore.findMany({
    where: { userId: session.userId, store: { active: true } },
    select: { storeId: true },
  });
  const allowed = new Set(assigned.map((row) => row.storeId));
  if (parsed.data.storeIds) {
    const invalid = parsed.data.storeIds.some((id) => !allowed.has(id));
    if (invalid) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }
  }

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      clientId: true,
      clientRole: true,
      healthBookNotifyEnabled: true,
      healthBookNotifyDays: true,
      healthBookNotifyTime: true,
      client: { select: { homeUser: true } },
    },
  });
  if (!user) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const available = await healthBookNotifyAvailableForUser({
    userId: session.userId,
    clientId: user.clientId,
    clientRole: user.clientRole,
    homeUser: user.client?.homeUser === true,
  });

  let healthBooks = healthBookNotifyPrefsFromUserRow(user);
  if (available) {
    const healthParsed = healthBookNotifyPrefsSchema.safeParse(json);
    if (!healthParsed.success) {
      return NextResponse.json(
        {
          error: apiT(
            request,
            messageKeyForHealthBookNotifyError(healthParsed.error),
          ),
        },
        { status: 400 },
      );
    }
    healthBooks = {
      enabled: healthParsed.data.healthBookEnabled,
      days: healthParsed.data.healthBookDays,
      time: healthParsed.data.healthBookTime,
    };
  }

  const prefs = { ...parsed.data, customized: true };
  const alertsOff = alertsFullyOff({
    earlyEnabled: prefs.earlyEnabled,
    urgentEnabled: prefs.urgentEnabled,
    healthBooksAvailable: available,
    healthBookEnabled: healthBooks.enabled,
  });

  await db.user.update({
    where: { id: session.userId },
    data: {
      ...prefsToUserData(prefs),
      ...(available ? healthBookNotifyPrefsToUserData(healthBooks) : {}),
    },
  });

  // Saving with every available alert off turns push off on this account.
  if (alertsOff) {
    await db.pushSubscription.deleteMany({
      where: { userId: session.userId },
    });
  }

  const stores = await db.store.findMany({
    where: { id: { in: [...allowed] }, active: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    settings: serializePrefs(prefs, stores, {
      available,
      enabled: healthBooks.enabled,
      days: healthBooks.days,
      time: healthBooks.time,
    }),
    alertsDisabled: alertsOff,
  });
}
