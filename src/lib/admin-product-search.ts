import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { foldProductName, sqlitePrefixRange } from "@/lib/search-text";

export type AdminProductListItem = {
  id: string;
  name: string;
  barcode: string;
  imagePath: string | null;
};

type SearchResult = {
  products: AdminProductListItem[];
  hasMore: boolean;
};

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function isBarcodeLike(q: string): boolean {
  const compact = q.replace(/\s/g, "");
  const digits = digitsOnly(compact);
  return digits.length >= 4 && digits.length === compact.length;
}

/**
 * Admin product search for large catalogs.
 *
 * Name search uses the stored `nameFolded` prefix and its index.
 * It does not fold every row in SQL and does not run a contains scan.
 */
export async function searchAdminProducts(
  q: string | undefined,
  page: number,
  pageSize: number,
): Promise<SearchResult> {
  const take = pageSize + 1;
  const skip = Math.max(0, (page - 1) * pageSize);
  const needle = q?.trim() ?? "";

  // Exclude synthetic no-barcode (NB…) rows — those are store-local scaffolding,
  // not shared catalog products.
  const catalogOnly = Prisma.sql`AND barcode NOT LIKE 'NB%'`;

  if (!needle) {
    const rows = await db.product.findMany({
      where: { NOT: { barcode: { startsWith: "NB" } } },
      orderBy: { name: "asc" },
      skip,
      take,
      select: { id: true, name: true, barcode: true, imagePath: true },
    });
    return {
      products: rows.slice(0, pageSize),
      hasMore: rows.length > pageSize,
    };
  }

  if (isBarcodeLike(needle)) {
    const digits = digitsOnly(needle);
    const prefix = `${digits}%`;
    const rows = await db.$queryRaw<AdminProductListItem[]>(Prisma.sql`
      SELECT id, name, barcode, imagePath
      FROM Product
      WHERE (barcode = ${digits} OR barcode LIKE ${prefix})
        ${catalogOnly}
      ORDER BY
        CASE WHEN barcode = ${digits} THEN 0 ELSE 1 END,
        barcode
      LIMIT ${take} OFFSET ${skip}
    `);
    return {
      products: rows.slice(0, pageSize),
      hasMore: rows.length > pageSize,
    };
  }

  const foldedNeedle = foldProductName(needle);
  const range = sqlitePrefixRange(foldedNeedle);
  const rows = await db.$queryRaw<AdminProductListItem[]>(Prisma.sql`
    SELECT id, name, barcode, imagePath
    FROM Product
    WHERE nameFolded >= ${range.gte}
      AND nameFolded < ${range.lt}
      ${catalogOnly}
    ORDER BY nameFolded
    LIMIT ${take} OFFSET ${skip}
  `);

  return {
    products: rows.slice(0, pageSize),
    hasMore: rows.length > pageSize,
  };
}

export { isBarcodeLike };
