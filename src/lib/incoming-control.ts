import { db } from "@/lib/db";
import { isStoreManagerLike } from "@/lib/client-roles";
import { userCanAccessRetailStore } from "@/lib/store-access";
import {
  incomingCalendarYmd,
  incomingDayBounds,
  incomingJournalYmd,
  incomingRemovedPurgeCutoff,
  isIncomingYmd,
  normalizeIncomingHeader,
  type IncomingDocumentDetail,
  type IncomingDocumentListItem,
  type IncomingDocumentKind,
  type IncomingHeaderFields,
  incomingDocumentMatchesQuery,
} from "@/lib/incoming-shared";
import { deleteLocalUpload, saveIncomingDataUrl } from "@/lib/upload";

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
export const INCOMING_DELETE_MAX = 50;
export const activeIncomingWhere = { removedAt: null } as const;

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

/** Staff may add incoming copies. Only owners and store managers may delete them. */
export async function requireIncomingDeleteAccess(
  userId: string,
  storeId: string,
) {
  const store = await requireIncomingAccess(userId, storeId);
  if (!store) return null;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { clientRole: true },
  });
  if (!isStoreManagerLike(user?.clientRole)) return null;
  return store;
}

export async function listIncomingDocumentsForDay(storeId: string, date: string) {
  const { start, end } = incomingDayBounds(date);
  const documents = await db.incomingDocument.findMany({
    where: {
      storeId,
      ...activeIncomingWhere,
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

const incomingSearchInclude = {
  addedByUser: { select: { displayName: true, username: true } },
  entries: {
    orderBy: { createdAt: "asc" as const },
    include: {
      inventoryEntry: {
        select: {
          barcode: true,
          articul: true,
          lot: true,
          product: { select: { name: true, barcode: true } },
        },
      },
    },
  },
} as const;

/** Search every journal day at this location by document fields or linked products. */
export async function searchIncomingDocuments(storeId: string, query: string) {
  const documents = await db.incomingDocument.findMany({
    where: { storeId, ...activeIncomingWhere },
    include: incomingSearchInclude,
    orderBy: { uploadedAt: "desc" },
  });
  return documents.filter((doc) =>
    incomingDocumentMatchesQuery(
      {
        supplierName: doc.supplierName,
        supplierAddress: doc.supplierAddress,
        supplierTaxId: doc.supplierTaxId,
        documentKind: doc.documentKind,
        documentNumber: doc.documentNumber,
        documentDate: doc.documentDate,
        recipient: doc.recipient,
        comment: doc.comment,
        fileLabel: doc.fileLabel,
        journalYmd: incomingJournalYmd(doc),
        addedByName: addedByName(doc.addedByUser),
        entries: doc.entries.map((entry) => ({
          productName: entry.productName,
          barcode: entry.barcode,
          expiryYmd: entry.expiryYmd,
          articul: entry.inventoryEntry?.articul ?? null,
          lot: entry.inventoryEntry?.lot ?? null,
          linkedProductName: entry.inventoryEntry?.product.name ?? null,
          linkedBarcode:
            entry.inventoryEntry?.product.barcode ??
            entry.inventoryEntry?.barcode ??
            null,
        })),
      },
      query,
    ),
  );
}

export type IncomingDeletedDocument = {
  id: string;
  storeId: string;
  supplierName: string | null;
  fileLabel: string | null;
  documentNumber: string | null;
  journalYmd: string | null;
};

/** Soft-delete incoming copies. Files stay until the 3-month purge. */
export async function deleteIncomingDocuments(
  storeId: string,
  ids: string[],
): Promise<IncomingDeletedDocument[]> {
  const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return [];
  const documents = await db.incomingDocument.findMany({
    where: { storeId, id: { in: uniqueIds }, ...activeIncomingWhere },
    select: {
      id: true,
      storeId: true,
      supplierName: true,
      fileLabel: true,
      documentNumber: true,
      journalYmd: true,
      uploadedAt: true,
    },
  });
  if (documents.length === 0) return [];
  await db.incomingDocument.updateMany({
    where: { storeId, id: { in: documents.map((doc) => doc.id) } },
    data: { removedAt: new Date() },
  });
  return documents.map((doc) => ({
    id: doc.id,
    storeId: doc.storeId,
    supplierName: doc.supplierName,
    fileLabel: doc.fileLabel,
    documentNumber: doc.documentNumber,
    journalYmd: incomingJournalYmd(doc),
  }));
}

/** Hard-delete soft-removed incoming copies and their files after 3 months. */
export async function purgeRemovedIncomingDocuments(
  now = new Date(),
): Promise<number> {
  const cutoff = incomingRemovedPurgeCutoff(now);
  const documents = await db.incomingDocument.findMany({
    where: { removedAt: { not: null, lt: cutoff } },
    select: {
      id: true,
      filePath: true,
      photos: { select: { imagePath: true } },
    },
  });
  for (const doc of documents) {
    await deleteLocalUpload(doc.filePath);
    for (const photo of doc.photos) {
      await deleteLocalUpload(photo.imagePath);
    }
  }
  if (documents.length === 0) return 0;
  const result = await db.incomingDocument.deleteMany({
    where: { id: { in: documents.map((doc) => doc.id) } },
  });
  return result.count;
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
  journalYmd?: string | null;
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
    journalYmd: incomingJournalYmd(doc),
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
