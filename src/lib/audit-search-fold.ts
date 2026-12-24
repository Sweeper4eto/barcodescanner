import {
  buildAuditSearchFolded,
  type AuditSearchFields,
} from "@/lib/search-text";

const SEARCH_FIELD_KEYS = [
  "username",
  "event",
  "details",
  "payloadJson",
  "ipAddress",
  "deviceInfo",
] as const;

function readWriteString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string") return value;
  if (
    value &&
    typeof value === "object" &&
    "set" in value &&
    (typeof (value as { set: unknown }).set === "string" ||
      (value as { set: unknown }).set === null)
  ) {
    return (value as { set: string | null }).set;
  }
  return undefined;
}

export function auditSearchFieldsTouched(
  data: Record<string, unknown> | undefined,
): boolean {
  if (!data) return false;
  return SEARCH_FIELD_KEYS.some((key) => key in data);
}

function withFoldedAuditData<T extends Record<string, unknown>>(data: T): T {
  return {
    ...data,
    searchFolded: buildAuditSearchFolded({
      username: readWriteString(data.username) ?? "",
      event: readWriteString(data.event) ?? "",
      details: readWriteString(data.details) ?? "",
      payloadJson: readWriteString(data.payloadJson) ?? "",
      ipAddress: readWriteString(data.ipAddress) ?? "",
      deviceInfo: readWriteString(data.deviceInfo) ?? "",
    }),
  };
}

export function mergeAuditSearchFields(
  current: AuditSearchFields,
  data: Record<string, unknown>,
): AuditSearchFields {
  return {
    username: readWriteString(data.username) ?? current.username,
    event: readWriteString(data.event) ?? current.event,
    details: readWriteString(data.details) ?? current.details,
    payloadJson:
      "payloadJson" in data
        ? (readWriteString(data.payloadJson) ?? null)
        : current.payloadJson,
    ipAddress: readWriteString(data.ipAddress) ?? current.ipAddress,
    deviceInfo: readWriteString(data.deviceInfo) ?? current.deviceInfo,
  };
}

/** Keep AuditLog.searchFolded aligned with searchable fields on Prisma writes. */
export function withAuditSearchFoldArgs(
  operation: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  if (operation === "create" && args.data && typeof args.data === "object") {
    return {
      ...args,
      data: withFoldedAuditData(args.data as Record<string, unknown>),
    };
  }

  if (operation === "createMany" && Array.isArray(args.data)) {
    return {
      ...args,
      data: args.data.map((row) =>
        row && typeof row === "object"
          ? withFoldedAuditData(row as Record<string, unknown>)
          : row,
      ),
    };
  }

  if (operation === "upsert") {
    const next = { ...args };
    if (args.create && typeof args.create === "object") {
      next.create = withFoldedAuditData(args.create as Record<string, unknown>);
    }
    return next;
  }

  return args;
}
