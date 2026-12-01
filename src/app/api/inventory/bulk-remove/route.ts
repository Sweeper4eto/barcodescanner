import { NextResponse } from "next/server";
import { z } from "zod";
import { auditInventoryRemoved } from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import { requireSession } from "@/lib/auth";
import { activeInventoryWhere } from "@/lib/inventory";
import { db } from "@/lib/db";
import {
  BULK_REMOVE_MAX_ABSOLUTE,
  bulkRemoveMaxForClientRole,
} from "@/lib/expiry-bulk-remove";
import { userCanRemoveExpiry } from "@/lib/expiry-remove-access";
import { userCanAccessStore } from "@/lib/store-access";
import { clampWriteOffQuantity } from "@/lib/inventory-write-off";
import { deleteLocalUpload } from "@/lib/upload";
import { apiT } from "@/i18n";

const schema = z.object({
  storeId: z.string().min(1),
  entryIds: z.array(z.string().min(1)).min(1).max(BULK_REMOVE_MAX_ABSOLUTE),
  /** When true (default), each row’s full quantity is write-off. */
  asWriteOff: z.boolean().optional().default(true),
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
  const parsed = schema.safeParse(json);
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

  if (!(await userCanRemoveExpiry(session.userId))) {
    return NextResponse.json(
      { error: apiT(request, "errors.expiryRemoveForbidden") },
      { status: 403 },
    );
  }

  const actor = await db.user.findUnique({
    where: { id: session.userId },
    select: { clientRole: true },
  });
  const maxBulk = bulkRemoveMaxForClientRole(actor?.clientRole);
  const uniqueIds = [...new Set(parsed.data.entryIds)];
  if (uniqueIds.length > maxBulk) {
    return NextResponse.json(
      {
        error: apiT(request, "expiry.selectMax", { max: maxBulk }),
        max: maxBulk,
      },
      { status: 400 },
    );
  }
  const entries = await db.inventoryEntry.findMany({
    where: {
      id: { in: uniqueIds },
      storeId: store.id,
      ...activeInventoryWhere,
    },
    include: { product: true },
  });

  const foundIds = new Set(entries.map((entry) => entry.id));
  const removedIds: string[] = [];
  const skipped = uniqueIds.filter((id) => !foundIds.has(id)).length;

  for (const entry of entries) {
    const writeOffQuantity = clampWriteOffQuantity(
      parsed.data.asWriteOff ? entry.quantity : 0,
      entry.quantity,
    );

    await db.inventoryEntry.update({
      where: { id: entry.id },
      data: { removedAt: new Date(), writeOffQuantity },
    });
    if (entry.imagePath) {
      await deleteLocalUpload(entry.imagePath);
    }

    removedIds.push(entry.id);

    await logAuditEvent(
      request,
      session,
      "inventory_removed",
      auditInventoryRemoved({
        productName: entry.product.name,
        barcode: entry.barcode,
        quantity: entry.quantity,
        storeName: store.name,
        expiryDate: entry.expiryDate,
        articul: entry.articul,
        lot: entry.lot,
        writeOffQuantity,
      }),
      {
        entityType: "inventory_entry",
        entityId: entry.id,
        storeId: entry.storeId,
        payload: {
          soft: true,
          quantity: entry.quantity,
          writeOffQuantity,
          expiryDate: entry.expiryDate.toISOString(),
          barcode: entry.barcode,
          articul: entry.articul,
          lot: entry.lot,
          productId: entry.productId,
        },
      },
    );
  }

  return NextResponse.json({
    removed: removedIds.length,
    skipped,
    removedIds,
  });
}
