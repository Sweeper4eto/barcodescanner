import { NextResponse } from "next/server";
import { z } from "zod";
import {
  auditInventoryAdded,
  auditInventoryMerged,
} from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import { requireSession } from "@/lib/auth";
import { barcodeLookupValues, normalizeBarcode } from "@/lib/barcode";
import { expiryListDateBounds, parseExpiryWithinDays } from "@/lib/expiry";
import {
  activeInventoryWhere,
  expiryDateDayBounds,
  inventoryEntryInclude,
  normalizeExpiryDate,
} from "@/lib/inventory";
import {
  applyInventoryEntryPatch,
  inventoryEntryPatchSchema,
} from "@/lib/inventory-entry-patch";
import { filterInventoryEntriesBySearch } from "@/lib/inventory-search";
import { db } from "@/lib/db";
import { userCanAccessStore } from "@/lib/store-access";
import { makeAdhocBarcode } from "@/lib/inventory-entry-display";
import { apiT } from "@/i18n";

const createSchema = z.object({
  storeId: z.string().min(1),
  barcode: z.string().optional(),
  productId: z.string().optional(),
  name: z.string().optional(),
  articul: z.string().optional(),
  lot: z.string().optional(),
  imagePath: z.string().nullable().optional(),
  quantity: z.number().int().positive(),
  expiryDate: z.string().datetime(),
});

export async function POST(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await userCanAccessStore(session.userId, parsed.data.storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const articul = parsed.data.articul?.trim() || null;
  const lot = parsed.data.lot?.trim() || null;
  const entryImagePath = parsed.data.imagePath?.trim() || null;
  const name = parsed.data.name?.trim() ?? "";
  let product = parsed.data.productId
    ? await db.product.findUnique({ where: { id: parsed.data.productId } })
    : null;

  const barcode = normalizeBarcode(parsed.data.barcode ?? "") || null;
  if (product && barcode) {
    const ok = barcodeLookupValues(barcode).includes(product.barcode);
    if (!ok) {
      return NextResponse.json(
        { error: apiT(request, "errors.productNotFound") },
        { status: 404 },
      );
    }
  }

  if (!product && barcode) {
    product = await db.product.findFirst({
      where: { barcode: { in: barcodeLookupValues(barcode) } },
    });
  }

  if (!product) {
    const createBarcode = barcode || makeAdhocBarcode();
    try {
      product = await db.product.create({
        data: {
          barcode: createBarcode,
          name,
          imagePath: null,
        },
      });
    } catch (error) {
      const isUnique =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code: unknown }).code === "P2002";
      if (!isUnique) throw error;
      // Barcode already exists (race / missed lookup) — reuse it.
      product = barcode
        ? await db.product.findFirst({
            where: { barcode: { in: barcodeLookupValues(barcode) } },
          })
        : await db.product.findUnique({ where: { barcode: createBarcode } });
      if (!product && !barcode) {
        product = await db.product.create({
          data: {
            barcode: makeAdhocBarcode(),
            name,
            imagePath: null,
          },
        });
      }
      if (!product) throw error;
    }
  } else if (name && name !== product.name) {
    product = await db.product.update({
      where: { id: product.id },
      data: { name },
    });
  }

  const expiryDate = normalizeExpiryDate(new Date(parsed.data.expiryDate));
  const { start, end } = expiryDateDayBounds(expiryDate);

  const existing = await db.inventoryEntry.findFirst({
    where: {
      storeId: parsed.data.storeId,
      productId: product.id,
      ...activeInventoryWhere,
      expiryDate: { gte: start, lt: end },
    },
    orderBy: { enteredAt: "asc" },
  });

  if (existing) {
    const entry = await db.inventoryEntry.update({
      where: { id: existing.id },
      data: {
        quantity: existing.quantity + parsed.data.quantity,
        expiryDate,
        ...(articul ? { articul } : {}),
        ...(lot ? { lot } : {}),
        ...(entryImagePath ? { imagePath: entryImagePath } : {}),
      },
      include: inventoryEntryInclude,
    });

    await logAuditEvent(
      request,
      session,
      "inventory_merged",
      auditInventoryMerged({
        productName: product.name,
        barcode: product.barcode,
        addedQty: parsed.data.quantity,
        totalQty: entry.quantity,
        storeName: store.name,
        expiryDate,
        articul: entry.articul,
        lot: entry.lot,
      }),
      {
        entityType: "inventory_entry",
        entityId: entry.id,
        storeId: entry.storeId,
        payload: {
          addedQty: parsed.data.quantity,
          totalQty: entry.quantity,
          expiryDate: expiryDate.toISOString(),
          barcode: product.barcode,
          articul: entry.articul,
          lot: entry.lot,
        },
      },
    );

    return NextResponse.json({ entry, merged: true });
  }

  const entry = await db.inventoryEntry.create({
    data: {
      storeId: parsed.data.storeId,
      productId: product.id,
      barcode: product.barcode,
      articul,
      lot,
      imagePath: entryImagePath,
      quantity: parsed.data.quantity,
      expiryDate,
      addedByUserId: session.userId,
    },
    include: inventoryEntryInclude,
  });

  await logAuditEvent(
    request,
    session,
    "inventory_added",
    auditInventoryAdded({
      productName: product.name,
      barcode: product.barcode,
      quantity: parsed.data.quantity,
      storeName: store.name,
      expiryDate,
      articul: entry.articul,
      lot: entry.lot,
    }),
    {
      entityType: "inventory_entry",
      entityId: entry.id,
      storeId: entry.storeId,
      payload: {
        quantity: parsed.data.quantity,
        expiryDate: expiryDate.toISOString(),
        barcode: product.barcode,
        articul: entry.articul,
        lot: entry.lot,
      },
    },
  );

  return NextResponse.json({ entry, merged: false }, { status: 201 });
}

export async function GET(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const storeId = searchParams.get("storeId");
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }

  const store = await userCanAccessStore(session.userId, storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.noStoreAccess") },
      { status: 403 },
    );
  }

  const now = new Date();

  const withinDays = parseExpiryWithinDays(searchParams.get("withinDays"));
  const { maxPast, maxFuture } = expiryListDateBounds(now, withinDays);
  const q = searchParams.get("q")?.trim() ?? "";
  const page = Math.max(1, Number.parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(
    50,
    Math.max(1, Number.parseInt(searchParams.get("limit") ?? "20", 10) || 20),
  );

  const baseWhere = {
    storeId,
    ...activeInventoryWhere,
    ...(maxPast || maxFuture
      ? {
          expiryDate: {
            ...(maxPast ? { gte: maxPast } : {}),
            ...(maxFuture ? { lte: maxFuture } : {}),
          },
        }
      : {}),
  };

  const where = baseWhere;

  const orderBy = { expiryDate: "asc" as const };

  if (q) {
    // Do not `take` before search: large stores (8k+ rows) ordered by
    // expiryDate ASC put many old/expired rows first, so a hard take:1000
    // drops near-term matches (e.g. expires tomorrow) from the candidate pool.
    const candidates = await db.inventoryEntry.findMany({
      where,
      include: inventoryEntryInclude,
      orderBy,
    });
    const entries = filterInventoryEntriesBySearch(candidates, q).slice(0, 500);

    return NextResponse.json({
      entries,
      pagination: {
        page: 1,
        limit: entries.length,
        total: entries.length,
        totalPages: 1,
      },
    });
  }

  const [entries, total] = await Promise.all([
    db.inventoryEntry.findMany({
      where,
      include: inventoryEntryInclude,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.inventoryEntry.count({ where }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return NextResponse.json({
    entries,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
  });
}

export async function PATCH(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const json = await request.json().catch(() => null);
  const parsed = inventoryEntryPatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  return applyInventoryEntryPatch(request, session, parsed.data, {
    asAdmin: false,
  });
}
