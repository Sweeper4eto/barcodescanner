import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";
import {
  auditSearchFieldsTouched,
  withAuditSearchFoldArgs,
} from "@/lib/audit-search-fold";
import { withProductNameFoldArgs } from "@/lib/product-name-fold";
import { buildAuditSearchFolded } from "@/lib/search-text";

function createBaseClient() {
  const configured = process.env.DATABASE_URL;
  if (!configured && process.env.NODE_ENV === "production") {
    // Never silently fall back to an empty ./dev.db in production — that yields
    // confusing "table does not exist" errors against a phantom database.
    throw new Error(
      "DATABASE_URL is not set. Refusing to start with a fallback SQLite file. " +
        "Set DATABASE_URL (e.g. file:/var/lib/expire365/data.db) in the environment/.env.",
    );
  }
  const url = configured ?? "file:./dev.db";
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

function createClient() {
  return createBaseClient().$extends({
    query: {
      product: {
        $allOperations({ operation, args, query }) {
          return query(
            withProductNameFoldArgs(
              operation,
              args as Record<string, unknown>,
            ) as typeof args,
          );
        },
      },
      auditLog: {
        async $allOperations({ operation, args, query }) {
          if (operation === "update") {
            const data =
              args &&
              typeof args === "object" &&
              "data" in args &&
              args.data &&
              typeof args.data === "object"
                ? (args.data as Record<string, unknown>)
                : undefined;
            const row = await query(args);
            if (
              !auditSearchFieldsTouched(data) ||
              !row ||
              typeof row !== "object" ||
              !("id" in row) ||
              !("username" in row)
            ) {
              return row;
            }
            const current = row as Record<string, unknown>;
            const folded = buildAuditSearchFolded({
              username: String(current.username ?? ""),
              event: String(current.event ?? ""),
              details: String(current.details ?? ""),
              payloadJson:
                typeof current.payloadJson === "string"
                  ? current.payloadJson
                  : null,
              ipAddress: String(current.ipAddress ?? ""),
              deviceInfo: String(current.deviceInfo ?? ""),
            });
            if (current.searchFolded === folded) return row;
            return query({
              ...(args as object),
              data: { searchFolded: folded },
            } as typeof args);
          }

          return query(
            withAuditSearchFoldArgs(
              operation,
              args as Record<string, unknown>,
            ) as typeof args,
          );
        },
      },
    },
  });
}

type AppPrisma = ReturnType<typeof createClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: AppPrisma;
  prismaRev?: string;
};

/** Bump when the Prisma schema changes so the hot-reload cache does not keep a stale client. */
const PRISMA_CLIENT_REV = "audit-search-folded-v1";

function getClient(): AppPrisma {
  if (
    globalForPrisma.prisma &&
    globalForPrisma.prismaRev === PRISMA_CLIENT_REV
  ) {
    return globalForPrisma.prisma;
  }
  const client = createClient();
  globalForPrisma.prisma = client;
  globalForPrisma.prismaRev = PRISMA_CLIENT_REV;
  return client;
}

export const db = getClient();
