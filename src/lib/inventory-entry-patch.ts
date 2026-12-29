import { NextResponse } from "next/server";
import { z } from "zod";
import {
  auditInventoryMerged,
  auditInventoryPriceReduced,
  auditInventoryPriceRestored,
  auditInventoryRemoved,
  auditInventoryUpdated,
} from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import type { SessionPayload } from "@/lib/session-token";
import { barcodeLookupValues, normalizeBarcode } from "@/lib/barcode";
import {
  activeInventoryWhere,
  expiryDateDayBounds,
  inventoryEntryInclude,
  normalizeExpiryDate,
  priceReducedOffData,
  priceReducedOnData,
} from "@/lib/inventory";
import { db } from "@/lib/db";
import { userCanAccessStore } from "@/lib/store-access";
import { deleteLocalUpload } from "@/lib/upload";
import {
  isAdhocBarcode,
  makeAdhocBarcode,
} from "@/lib/inventory-entry-display";
import { userCanRemoveExpiry } from "@/lib/expiry-remove-access";
import { clampWriteOffQuantity } from "@/lib/inventory-write-off";
import { apiT } from "@/i18n";
import { reassignIncomingLinks } from "@/lib/incoming-control";

export const inventoryEntryPatchSchema = z.object({
  entryId: z.string().min(1),
  storeId: z.string().min(1),
  quantity: z.number().int().positive().optional(),
  expiryDate: z.string().datetime().optional(),
  priceReduced: z.boolean().optional(),
  priceDiscountPercent: z.number().int().min(5).max(100).optional(),
  articul: z.string().nullable().optional(),
  lot: z.string().nullable().optional(),
  imagePath: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  /** On soft-remove: units to mark as write-off (0…qty). Defaults to full qty. */
  writeOffQuantity: z.number().int().min(0).optional(),
});

export type InventoryEntryPatchInput = z.infer<typeof inventoryEntryPatchSchema>;

export async function applyInventoryEntryPatch(
  request: Request,
  session: SessionPayload,
  parsed: InventoryEntryPatchInput,
  options: { asAdmin: boolean },
): Promise<NextResponse> {
  const store = options.asAdmin
    ? await db.store.findUnique({
        where: { id: parsed.storeId },
        select: { id: true, name: true },
      })
    : await userCanAccessStore(session.userId, parsed.storeId);

  if (!store) {
    return NextResponse.json(
      {
        error: apiT(
          request,
          options.asAdmin ? "errors.missingStoreId" : "errors.noStoreAccess",
        ),
      },
      { status: options.asAdmin ? 404 : 403 },
    );
  }

  const hasFieldUpdate =
    parsed.quantity !== undefined ||
    parsed.expiryDate !== undefined ||
    parsed.articul !== undefined ||
    parsed.lot !== undefined ||
    parsed.imagePath !== undefined ||
    parsed.name !== undefined ||
    parsed.barcode !== undefined;
  const onlyPriceFlag =
    parsed.priceReduced !== undefined && !hasFieldUpdate;

  if (onlyPriceFlag && parsed.priceReduced === false) {
    const existing = await db.inventoryEntry.findFirst({
      where: {
        id: parsed.entryId,
        storeId: parsed.storeId,
        ...activeInventoryWhere,
      },
      include: inventoryEntryInclude,
    });

    if (!existing) {
      return NextResponse.json(
        { error: apiT(request, "errors.entryNotFound") },
        { status: 404 },
      );
    }

    if (!existing.priceReducedAt) {
      return NextResponse.json({ entry: existing });
    }

    const entry = await db.inventoryEntry.update({
      where: { id: existing.id },
      data: priceReducedOffData(),
      include: inventoryEntryInclude,
    });

    await logAuditEvent(
      request,
      session,
      "inventory_price_restored",
      auditInventoryPriceRestored({
        productName: existing.product.name,
        barcode: existing.barcode,
        quantity: existing.quantity,
        storeName: store.name,
        expiryDate: existing.expiryDate,
        articul: existing.articul,
        lot: existing.lot,
      }),
      {
        entityType: "inventory_entry",
        entityId: existing.id,
        storeId: existing.storeId,
        payload: {
          beforeDiscount: existing.priceDiscountPercent,
          afterDiscount: null,
          quantity: existing.quantity,
          expiryDate: existing.expiryDate.toISOString(),
          articul: existing.articul,
          lot: existing.lot,
        },
      },
    );

    return NextResponse.json({ entry });
  }

  if (onlyPriceFlag && parsed.priceReduced === true) {
    const existing = await db.inventoryEntry.findFirst({
      where: {
        id: parsed.entryId,
        storeId: parsed.storeId,
        ...activeInventoryWhere,
      },
      include: inventoryEntryInclude,
    });

    if (!existing) {
      return NextResponse.json(
        { error: apiT(request, "errors.entryNotFound") },
        { status: 404 },
      );
    }

    const discountPercent = parsed.priceDiscountPercent;
    if (discountPercent === undefined) {
      return NextResponse.json(
        { error: apiT(request, "errors.invalidData") },
        { status: 400 },
      );
    }

    if (existing.priceReducedAt) {
      if (existing.priceDiscountPercent === discountPercent) {
        return NextResponse.json({ entry: existing });
      }

      const entry = await db.inventoryEntry.update({
        where: { id: existing.id },
        data: priceReducedOnData(session.userId, discountPercent),
        include: inventoryEntryInclude,
      });

      await logAuditEvent(
        request,
        session,
        "inventory_price_reduced",
        auditInventoryPriceReduced({
          productName: existing.product.name,
          barcode: existing.barcode,
          quantity: existing.quantity,
          storeName: store.name,
          expiryDate: existing.expiryDate,
          discountPercent,
          articul: existing.articul,
          lot: existing.lot,
        }),
        {
          entityType: "inventory_entry",
          entityId: existing.id,
          storeId: existing.storeId,
          payload: {
            beforeDiscount: existing.priceDiscountPercent,
            afterDiscount: discountPercent,
            quantity: existing.quantity,
            expiryDate: existing.expiryDate.toISOString(),
            articul: existing.articul,
            lot: existing.lot,
          },
        },
      );

      return NextResponse.json({ entry });
    }

    const entry = await db.inventoryEntry.update({
      where: { id: existing.id },
      data: priceReducedOnData(session.userId, discountPercent),
      include: inventoryEntryInclude,
    });

    await logAuditEvent(
      request,
      session,
      "inventory_price_reduced",
      auditInventoryPriceReduced({
        productName: existing.product.name,
        barcode: existing.barcode,
        quantity: existing.quantity,
        storeName: store.name,
        expiryDate: existing.expiryDate,
        discountPercent,
        articul: existing.articul,
        lot: existing.lot,
      }),
      {
        entityType: "inventory_entry",
        entityId: existing.id,
        storeId: existing.storeId,
        payload: {
          beforeDiscount: null,
          afterDiscount: discountPercent,
          quantity: existing.quantity,
          expiryDate: existing.expiryDate.toISOString(),
          articul: existing.articul,
          lot: existing.lot,
        },
      },
    );

    return NextResponse.json({ entry });
  }

  const isUpdate =
    parsed.quantity !== undefined ||
    parsed.expiryDate !== undefined ||
    parsed.priceReduced !== undefined ||
    parsed.articul !== undefined ||
    parsed.lot !== undefined ||
    parsed.imagePath !== undefined ||
    parsed.name !== undefined ||
    parsed.barcode !== undefined;

  if (isUpdate) {
    const existing = await db.inventoryEntry.findFirst({
      where: {
        id: parsed.entryId,
        storeId: parsed.storeId,
        ...activeInventoryWhere,
      },
      include: inventoryEntryInclude,
    });

    if (!existing) {
      return NextResponse.json(
        { error: apiT(request, "errors.entryNotFound") },
        { status: 404 },
      );
    }

    if (parsed.name !== undefined || parsed.barcode !== undefined) {
      const nextName =
        parsed.name !== undefined
          ? (parsed.name?.trim() ?? "")
          : existing.product.name;
      let nextBarcode = existing.barcode;
      if (parsed.barcode !== undefined) {
        const normalized = normalizeBarcode(parsed.barcode ?? "");
        nextBarcode = normalized || makeAdhocBarcode();
        if (nextBarcode !== existing.barcode) {
          const clash = await db.product.findFirst({
            where: {
              barcode: { in: barcodeLookupValues(nextBarcode) },
              NOT: { id: existing.productId },
            },
          });
          if (clash) {
            return NextResponse.json(
              { error: apiT(request, "errors.productExistsGlobal") },
              { status: 409 },
            );
          }
        }
      }
      await db.product.update({
        where: { id: existing.productId },
        data: {
          name: nextName,
          barcode: nextBarcode,
        },
      });
      if (nextBarcode !== existing.barcode) {
        await db.inventoryEntry.updateMany({
          where: { productId: existing.productId },
          data: { barcode: nextBarcode },
        });
      }
      existing.barcode = nextBarcode;
      existing.product.name = nextName;
      existing.product.barcode = nextBarcode;
    }

    const entryFieldUpdate =
      parsed.quantity !== undefined ||
      parsed.expiryDate !== undefined ||
      parsed.articul !== undefined ||
      parsed.lot !== undefined ||
      parsed.imagePath !== undefined ||
      parsed.priceReduced !== undefined;

    if (!entryFieldUpdate) {
      const entry = await db.inventoryEntry.findUniqueOrThrow({
        where: { id: existing.id },
        include: inventoryEntryInclude,
      });
      return NextResponse.json({ entry });
    }

    const nextQuantity = parsed.quantity ?? existing.quantity;
    const nextExpiry = parsed.expiryDate
      ? normalizeExpiryDate(new Date(parsed.expiryDate))
      : existing.expiryDate;

    if (parsed.expiryDate) {
      const { start, end } = expiryDateDayBounds(nextExpiry);
      const conflict = await db.inventoryEntry.findFirst({
        where: {
          storeId: parsed.storeId,
          productId: existing.productId,
          id: { not: parsed.entryId },
          ...activeInventoryWhere,
          expiryDate: { gte: start, lt: end },
        },
        include: inventoryEntryInclude,
      });

      if (conflict) {
        const mergedEntry = await db.$transaction(async (tx) => {
          await tx.inventoryEntry.update({
            where: { id: conflict.id },
            data: {
              quantity: conflict.quantity + nextQuantity,
              ...(existing.priceReducedAt && !conflict.priceReducedAt
                ? {
                    priceReducedAt: existing.priceReducedAt,
                    priceDiscountPercent: existing.priceDiscountPercent,
                    priceReducedByUserId: existing.priceReducedByUserId,
                  }
                : {}),
            },
          });
          await reassignIncomingLinks(existing.id, conflict.id, tx);
          // Merged-away row: hard-delete for local products so soft-removed
          // NB… rows do not keep scaffolding products alive.
          if (isAdhocBarcode(existing.barcode)) {
            await tx.inventoryEntry.delete({ where: { id: existing.id } });
          } else {
            await tx.inventoryEntry.update({
              where: { id: existing.id },
              data: { removedAt: new Date() },
            });
          }
          return tx.inventoryEntry.findUniqueOrThrow({
            where: { id: conflict.id },
            include: inventoryEntryInclude,
          });
        });

        await logAuditEvent(
          request,
          session,
          "inventory_merged",
          auditInventoryMerged({
            productName: existing.product.name,
            barcode: existing.barcode,
            addedQty: nextQuantity,
            totalQty: mergedEntry.quantity,
            storeName: store.name,
            expiryDate: nextExpiry,
            articul: mergedEntry.articul ?? existing.articul,
            lot: mergedEntry.lot ?? existing.lot,
          }),
          {
            entityType: "inventory_entry",
            entityId: mergedEntry.id,
            storeId: mergedEntry.storeId,
            payload: {
              addedQty: nextQuantity,
              totalQty: mergedEntry.quantity,
              expiryDate: nextExpiry.toISOString(),
              barcode: existing.barcode,
              articul: mergedEntry.articul ?? existing.articul,
              lot: mergedEntry.lot ?? existing.lot,
              sourceEntryId: existing.id,
            },
          },
        );

        return NextResponse.json({
          entry: mergedEntry,
          merged: true,
          removedId: existing.id,
        });
      }
    }

    const entry = await db.inventoryEntry.update({
      where: { id: existing.id },
      data: {
        ...(parsed.quantity !== undefined
          ? { quantity: parsed.quantity }
          : {}),
        ...(parsed.expiryDate !== undefined
          ? { expiryDate: nextExpiry }
          : {}),
        ...(parsed.articul !== undefined
          ? { articul: parsed.articul?.trim() || null }
          : {}),
        ...(parsed.lot !== undefined
          ? { lot: parsed.lot?.trim() || null }
          : {}),
        ...(parsed.imagePath !== undefined
          ? { imagePath: parsed.imagePath?.trim() || null }
          : {}),
        ...(parsed.priceReduced === true && !existing.priceReducedAt
          ? priceReducedOnData(
              session.userId,
              parsed.priceDiscountPercent ?? 25,
            )
          : {}),
        ...(parsed.priceReduced === true &&
        existing.priceReducedAt &&
        parsed.priceDiscountPercent !== undefined &&
        parsed.priceDiscountPercent !== existing.priceDiscountPercent
          ? priceReducedOnData(session.userId, parsed.priceDiscountPercent)
          : {}),
        ...(parsed.priceReduced === false
          ? priceReducedOffData()
          : {}),
      },
      include: inventoryEntryInclude,
    });

    if (
      parsed.imagePath !== undefined &&
      existing.imagePath &&
      existing.imagePath !== entry.imagePath
    ) {
      await deleteLocalUpload(existing.imagePath);
    }

    if (
      parsed.imagePath !== undefined &&
      !isAdhocBarcode(existing.barcode)
    ) {
      // Shared catalog products: keep the product photo in sync so cart,
      // favourites, and other batches see the same image. Local (NB…)
      // products stay entry-only so they never pad the global catalog.
      const nextProductImagePath = parsed.imagePath?.trim() || null;
      const product = await db.product.update({
        where: { id: existing.productId },
        data: { imagePath: nextProductImagePath },
      });
      entry.product.imagePath = product.imagePath;

      if (
        existing.product.imagePath &&
        existing.product.imagePath !== product.imagePath
      ) {
        await deleteLocalUpload(existing.product.imagePath);
      }
    }

    if (
      parsed.quantity !== undefined ||
      parsed.expiryDate !== undefined ||
      parsed.articul !== undefined ||
      parsed.lot !== undefined
    ) {
      await logAuditEvent(
        request,
        session,
        "inventory_updated",
        auditInventoryUpdated({
          productName: existing.product.name,
          barcode: existing.barcode,
          storeName: store.name,
          beforeQty: existing.quantity,
          afterQty: entry.quantity,
          beforeExpiry: existing.expiryDate,
          afterExpiry: entry.expiryDate,
          beforeArticul: existing.articul,
          afterArticul: entry.articul,
          beforeLot: existing.lot,
          afterLot: entry.lot,
        }),
        {
          entityType: "inventory_entry",
          entityId: entry.id,
          storeId: entry.storeId,
          payload: {
            beforeQty: existing.quantity,
            afterQty: entry.quantity,
            beforeExpiry: existing.expiryDate.toISOString(),
            afterExpiry: entry.expiryDate.toISOString(),
            beforeArticul: existing.articul,
            afterArticul: entry.articul,
            beforeLot: existing.lot,
            afterLot: entry.lot,
          },
        },
      );
    }

    if (
      parsed.priceReduced === true &&
      !existing.priceReducedAt &&
      entry.priceReducedAt
    ) {
      await logAuditEvent(
        request,
        session,
        "inventory_price_reduced",
        auditInventoryPriceReduced({
          productName: existing.product.name,
          barcode: existing.barcode,
          quantity: entry.quantity,
          storeName: store.name,
          expiryDate: entry.expiryDate,
          discountPercent: entry.priceDiscountPercent ?? undefined,
          articul: entry.articul,
          lot: entry.lot,
        }),
        {
          entityType: "inventory_entry",
          entityId: entry.id,
          storeId: entry.storeId,
          payload: {
            beforeDiscount: null,
            afterDiscount: entry.priceDiscountPercent,
            quantity: entry.quantity,
            expiryDate: entry.expiryDate.toISOString(),
            articul: entry.articul,
            lot: entry.lot,
          },
        },
      );
    } else if (
      parsed.priceReduced === true &&
      existing.priceReducedAt &&
      entry.priceDiscountPercent !== existing.priceDiscountPercent
    ) {
      await logAuditEvent(
        request,
        session,
        "inventory_price_reduced",
        auditInventoryPriceReduced({
          productName: existing.product.name,
          barcode: existing.barcode,
          quantity: entry.quantity,
          storeName: store.name,
          expiryDate: entry.expiryDate,
          discountPercent: entry.priceDiscountPercent ?? undefined,
          articul: entry.articul,
          lot: entry.lot,
        }),
        {
          entityType: "inventory_entry",
          entityId: entry.id,
          storeId: entry.storeId,
          payload: {
            beforeDiscount: existing.priceDiscountPercent,
            afterDiscount: entry.priceDiscountPercent,
            quantity: entry.quantity,
            expiryDate: entry.expiryDate.toISOString(),
            articul: entry.articul,
            lot: entry.lot,
          },
        },
      );
    } else if (
      parsed.priceReduced === false &&
      existing.priceReducedAt &&
      !entry.priceReducedAt
    ) {
      await logAuditEvent(
        request,
        session,
        "inventory_price_restored",
        auditInventoryPriceRestored({
          productName: existing.product.name,
          barcode: existing.barcode,
          quantity: entry.quantity,
          storeName: store.name,
          expiryDate: entry.expiryDate,
          articul: entry.articul,
          lot: entry.lot,
        }),
        {
          entityType: "inventory_entry",
          entityId: entry.id,
          storeId: entry.storeId,
          payload: {
            beforeDiscount: existing.priceDiscountPercent,
            afterDiscount: null,
            quantity: entry.quantity,
            expiryDate: entry.expiryDate.toISOString(),
            articul: entry.articul,
            lot: entry.lot,
          },
        },
      );
    }

    return NextResponse.json({ entry });
  }

  if (!options.asAdmin && !(await userCanRemoveExpiry(session.userId))) {
    return NextResponse.json(
      { error: apiT(request, "errors.expiryRemoveForbidden") },
      { status: 403 },
    );
  }

  const removed = await db.inventoryEntry.findFirst({
    where: {
      id: parsed.entryId,
      storeId: parsed.storeId,
      ...activeInventoryWhere,
    },
    include: inventoryEntryInclude,
  });

  if (!removed) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  const writeOffQuantity = clampWriteOffQuantity(
    parsed.writeOffQuantity ?? removed.quantity,
    removed.quantity,
  );

  // Soft-remove so owners can revert from Activity. Local (NB…) products are
  // garbage-collected later by purge when nothing still references them.
  await db.inventoryEntry.update({
    where: { id: removed.id },
    data: { removedAt: new Date(), writeOffQuantity },
  });
  if (removed.imagePath) {
    await deleteLocalUpload(removed.imagePath);
  }

  await logAuditEvent(
    request,
    session,
    "inventory_removed",
    auditInventoryRemoved({
      productName: removed.product.name,
      barcode: removed.barcode,
      quantity: removed.quantity,
      storeName: store.name,
      expiryDate: removed.expiryDate,
      articul: removed.articul,
      lot: removed.lot,
      writeOffQuantity,
    }),
    {
      entityType: "inventory_entry",
      entityId: removed.id,
      storeId: removed.storeId,
      payload: {
        soft: true,
        quantity: removed.quantity,
        writeOffQuantity,
        expiryDate: removed.expiryDate.toISOString(),
        barcode: removed.barcode,
        articul: removed.articul,
        lot: removed.lot,
        productId: removed.productId,
      },
    },
  );

  return NextResponse.json({ ok: true, writeOffQuantity });

}
