import { db } from "@/lib/db";
import { userCanAccessRetailStore } from "@/lib/store-access";
import {
  incomingCalendarYmd,
  incomingDayBounds,
  incomingJournalYmd,
  isIncomingYmd,
  normalizeIncomingHeader,
  type IncomingDocumentDetail,
  type IncomingDocumentListItem,
  type IncomingDocumentKind,
  type IncomingHeaderFields,
} from "@/lib/incoming-shared";
import { saveIncomingDataUrl } from "@/lib/upload";

export {
  incomingCalendarYmd,
  incomingDayBounds,
  incomingJournalYmd,
  isIncomingYmd,
  normalizeIncomingHeader,
  type IncomingDocumentDetail,
  type IncomingDocumentListItem,
  type IncomingDocumentKind,
  type IncomingHeaderFields,
};

export const INCOMING_MANUAL_PAGE_MAX = 20;

export const INCOMING_DOCUMENT_KINDS = ["invoice", "goods_receipt"] as const;

export async function requireIncomingAccess(userId: string, storeId: string) {
  const store = await userCanAccessRetailStore(userId, storeId);
  if (!store) return null;
  const client = await db.client.findUnique({
    where: { id: store.clientId },
    select: { moduleIncoming: true },
  });
  if (client?.moduleIncoming !== true) return null;
  return store;
}

export async function listIncomingDocumentsForDay(storeId: string, date: string) {
  const { start, end } = incomingDayBounds(date);
  const documents = await db.incomingDocument.findMany({
    where: {
      storeId,
      OR: [
        { journalYmd: date },
        {
          AND: [
            { OR: [{ journalYmd: null }, { journalYmd: "" }] },
            { uploadedAt: { gte: start, lt: end } },
          ],
        },
      ],
    },
    include: incomingDocumentInclude,
    orderBy: { uploadedAt: "desc" },
  });
  return documents.filter((doc) => incomingJournalYmd(doc) === date);
}

/** Store incoming copies for a journal day. Does not create expiry items. */
export async function persistIncomingPages(input: {
  storeId: string;
  userId: string;
  journalYmd: string;
  pages: Array<{ dataUrl: string; label?: string | null }>;
}): Promise<string[]> {
  const ids: string[] = [];
  for (const page of input.pages) {
    const saved = await saveIncomingDataUrl(page.dataUrl, input.userId);
    const doc = await db.incomingDocument.create({
      data: {
        storeId: input.storeId,
        addedByUserId: input.userId,
        journalYmd: input.journalYmd,
        filePath: saved.path,
        fileMime: saved.mime,
        fileLabel: page.label?.trim() || null,
      },
    });
    ids.push(doc.id);
  }
  return ids;
}

export async function storeIncomingModuleOn(storeId: string): Promise<boolean> {
  const store = await db.store.findUnique({
    where: { id: storeId },
    select: { client: { select: { moduleIncoming: true } } },
  });
  return store?.client.moduleIncoming === true;
}

function addedByName(
  user: { displayName: string | null; username: string } | null,
): string | null {
  if (!user) return null;
  return user.displayName?.trim() || user.username;
}

export function toIncomingListItem(doc: {
  id: string;
  filePath: string;
  fileMime: string;
  fileLabel: string | null;
  uploadedAt: Date;
  supplierName: string | null;
  documentNumber: string | null;
  comment: string | null;
  addedByUser: { displayName: string | null; username: string } | null;
}): IncomingDocumentListItem {
  return {
    id: doc.id,
    filePath: doc.filePath,
    fileMime: doc.fileMime,
    fileLabel: doc.fileLabel,
    uploadedAt: doc.uploadedAt.toISOString(),
    addedByName: addedByName(doc.addedByUser),
    supplierName: doc.supplierName,
    documentNumber: doc.documentNumber,
    comment: doc.comment,
  };
}

export const incomingDocumentInclude = {
  addedByUser: { select: { displayName: true, username: true } },
  photos: { orderBy: { createdAt: "asc" as const } },
  entries: { orderBy: { createdAt: "asc" as const } },
} as const;

export function toIncomingDetail(doc: {
  id: string;
  storeId: string;
  filePath: string;
  fileMime: string;
  fileLabel: string | null;
  uploadedAt: Date;
  supplierName: string | null;
  supplierAddress: string | null;
  supplierTaxId: string | null;
  documentKind: string | null;
  documentNumber: string | null;
  documentDate: string | null;
  recipient: string | null;
  comment: string | null;
  headerOcrStatus: string;
  addedByUser: { displayName: string | null; username: string } | null;
  photos: Array<{ id: string; imagePath: string; createdAt: Date }>;
  entries: Array<{
    id: string;
    inventoryEntryId: string | null;
    productName: string;
    barcode: string | null;
    quantity: number;
    expiryYmd: string;
  }>;
}): IncomingDocumentDetail {
  return {
    ...toIncomingListItem(doc),
    storeId: doc.storeId,
    supplierAddress: doc.supplierAddress,
    supplierTaxId: doc.supplierTaxId,
    documentKind: doc.documentKind,
    documentDate: doc.documentDate,
    recipient: doc.recipient,
    headerOcrStatus: doc.headerOcrStatus,
    photos: doc.photos.map((photo) => ({
      id: photo.id,
      imagePath: photo.imagePath,
      createdAt: photo.createdAt.toISOString(),
    })),
    entries: doc.entries.map((entry) => ({
      id: entry.id,
      inventoryEntryId: entry.inventoryEntryId,
      productName: entry.productName,
      barcode: entry.barcode,
      quantity: entry.quantity,
      expiryYmd: entry.expiryYmd,
    })),
  };
}

type IncomingDb = Pick<typeof db, "incomingDocumentEntry">;

/** Move incoming links from a merged-away expiry row onto the surviving row. */
export async function reassignIncomingLinks(
  fromEntryId: string,
  toEntryId: string,
  client: IncomingDb = db,
): Promise<void> {
  if (!fromEntryId || !toEntryId || fromEntryId === toEntryId) return;
  const links = await client.incomingDocumentEntry.findMany({
    where: { inventoryEntryId: fromEntryId },
  });
  for (const link of links) {
    const existing = await client.incomingDocumentEntry.findFirst({
      where: {
        documentId: link.documentId,
        inventoryEntryId: toEntryId,
      },
    });
    if (existing) {
      await client.incomingDocumentEntry.delete({ where: { id: link.id } });
    } else {
      await client.incomingDocumentEntry.update({
        where: { id: link.id },
        data: { inventoryEntryId: toEntryId },
      });
    }
  }
}

export async function linkIncomingDocumentToEntry(input: {
  documentId: string;
  inventoryEntryId: string;
  productName: string;
  barcode: string | null;
  quantity: number;
  expiryYmd: string;
}): Promise<void> {
  const existing = await db.incomingDocumentEntry.findFirst({
    where: {
      documentId: input.documentId,
      inventoryEntryId: input.inventoryEntryId,
    },
  });
  if (existing) {
    await db.incomingDocumentEntry.update({
      where: { id: existing.id },
      data: { quantity: existing.quantity + input.quantity },
    });
    return;
  }
  await db.incomingDocumentEntry.create({
    data: {
      documentId: input.documentId,
      inventoryEntryId: input.inventoryEntryId,
      productName: input.productName,
      barcode: input.barcode,
      quantity: input.quantity,
      expiryYmd: input.expiryYmd,
    },
  });
}
