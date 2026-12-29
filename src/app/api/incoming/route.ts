import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  INCOMING_MANUAL_PAGE_MAX,
  INCOMING_DELETE_MAX,
  incomingCalendarYmd,
  incomingDocumentInclude,
  isIncomingYmd,
  deleteIncomingDocuments,
  listIncomingDocumentsForDay,
  persistIncomingPages,
  requireIncomingAccess,
  requireIncomingDeleteAccess,
  searchIncomingDocuments,
  toIncomingListItem,
} from "@/lib/incoming-control";
import { queueIncomingHeaderOcr } from "@/lib/incoming-header-ocr";
import { auditIncomingAdded, auditIncomingRemoved } from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import { UploadError } from "@/lib/upload";
import { apiT } from "@/i18n";

const createSchema = z.object({
  storeId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  pages: z
    .array(
      z.object({
        label: z.string().max(200).optional().nullable(),
        dataUrl: z.string().min(32),
      }),
    )
    .min(1)
    .max(INCOMING_MANUAL_PAGE_MAX),
});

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

  const url = new URL(request.url);
  const storeId = url.searchParams.get("storeId")?.trim() ?? "";
  const query = url.searchParams.get("q")?.trim() ?? "";
  const date = url.searchParams.get("date")?.trim() || incomingCalendarYmd();
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  if (!query && !isIncomingYmd(date)) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingAccess(session.userId, storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const documents = query
    ? await searchIncomingDocuments(storeId, query)
    : await listIncomingDocumentsForDay(storeId, date);

  return NextResponse.json({
    todayYmd: incomingCalendarYmd(),
    date: query ? null : date,
    query: query || null,
    documents: documents.map(toIncomingListItem),
  });
}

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

  const parsed = createSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingAccess(session.userId, parsed.data.storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  try {
    const ids = await persistIncomingPages({
      storeId: parsed.data.storeId,
      userId: session.userId,
      journalYmd: parsed.data.date,
      pages: parsed.data.pages,
    });
    await queueIncomingHeaderOcr(ids);
    const documents = await db.incomingDocument.findMany({
      where: { id: { in: ids }, storeId: parsed.data.storeId },
      include: incomingDocumentInclude,
      orderBy: { uploadedAt: "desc" },
    });
    for (const doc of documents) {
      await logAuditEvent(
        request,
        session,
        "incoming_added",
        auditIncomingAdded({
          supplierName: doc.supplierName,
          fileLabel: doc.fileLabel,
          documentNumber: doc.documentNumber,
          journalYmd: doc.journalYmd,
          storeName: store.name,
          source: "manual",
        }),
        { storeId: parsed.data.storeId },
      );
    }
    return NextResponse.json({
      documents: documents.map(toIncomingListItem),
    });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json(
        { error: apiT(request, error.errorKey) },
        { status: 400 },
      );
    }
    console.error("incoming manual add failed", error);
    return NextResponse.json(
      { error: apiT(request, "errors.saveFailed") },
      { status: 500 },
    );
  }
}

const deleteSchema = z.object({
  storeId: z.string().min(1),
  ids: z.array(z.string().min(1)).min(1).max(INCOMING_DELETE_MAX),
});

export async function DELETE(request: Request) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingDeleteAccess(
    session.userId,
    parsed.data.storeId,
  );
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }

  const deleted = await deleteIncomingDocuments(
    parsed.data.storeId,
    parsed.data.ids,
  );
  for (const row of deleted) {
    await logAuditEvent(
      request,
      session,
      "incoming_removed",
      auditIncomingRemoved({
        supplierName: row.supplierName,
        fileLabel: row.fileLabel,
        documentNumber: row.documentNumber,
        journalYmd: row.journalYmd,
        storeName: store.name,
      }),
      {
        entityType: "incoming_document",
        entityId: row.id,
        storeId: parsed.data.storeId,
        payload: { soft: true, journalYmd: row.journalYmd },
      },
    );
  }
  return NextResponse.json({ deleted: deleted.length });
}
