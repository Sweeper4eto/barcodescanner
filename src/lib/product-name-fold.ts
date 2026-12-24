import { foldProductName } from "@/lib/search-text";

type NameWrite = unknown;

function foldedFromNameWrite(name: NameWrite): string | undefined {
  if (typeof name === "string") return foldProductName(name);
  if (
    name &&
    typeof name === "object" &&
    "set" in name &&
    typeof (name as { set: unknown }).set === "string"
  ) {
    return foldProductName((name as { set: string }).set);
  }
  return undefined;
}

function withFoldedNameData<T extends Record<string, unknown>>(data: T): T {
  const folded = foldedFromNameWrite(data.name);
  if (folded === undefined) return data;
  return { ...data, nameFolded: folded };
}

/** Keep Product.nameFolded aligned with name on Prisma writes. */
export function withProductNameFoldArgs(
  operation: string,
  args: Record<string, unknown>,
): Record<string, unknown> {
  if (operation === "create" && args.data && typeof args.data === "object") {
    return {
      ...args,
      data: withFoldedNameData(args.data as Record<string, unknown>),
    };
  }

  if (operation === "createMany" && Array.isArray(args.data)) {
    return {
      ...args,
      data: args.data.map((row) =>
        row && typeof row === "object"
          ? withFoldedNameData(row as Record<string, unknown>)
          : row,
      ),
    };
  }

  if (
    (operation === "update" || operation === "updateMany") &&
    args.data &&
    typeof args.data === "object"
  ) {
    return {
      ...args,
      data: withFoldedNameData(args.data as Record<string, unknown>),
    };
  }

  if (operation === "upsert") {
    const next = { ...args };
    if (args.create && typeof args.create === "object") {
      next.create = withFoldedNameData(args.create as Record<string, unknown>);
    }
    if (args.update && typeof args.update === "object") {
      next.update = withFoldedNameData(args.update as Record<string, unknown>);
    }
    return next;
  }

  return args;
}
