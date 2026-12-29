import { NextResponse } from "next/server";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  auditFieldChange,
  auditIncomingRemoved,
  auditIncomingUpdated,
} from "@/lib/audit-details";
import { logAuditEvent } from "@/lib/audit-log";
import {
  activeIncomingWhere,
  deleteIncomingDocuments,
  incomingDocumentInclude,
  incomingJournalYmd,
  requireIncomingAccess,
  requireIncomingDeleteAccess,
  toIncomingDetail,
} from "@/lib/incoming-control";
import { saveDataUrl, UploadError } from "@/lib/upload";
import { apiT } from "@/i18n";

const patchSchema = z.object({
  storeId: z.string().min(1),
  comment: z.string().max(2000).optional().nullable(),
  supplierName: z.string().max(200).optional().nullable(),
  supplierAddress: z.string().max(300).optional().nullable(),
  supplierTaxId: z.string().max(40).optional().nullable(),
  documentKind: z.string().max(40).optional().nullable(),
  documentNumber: z.string().max(80).optional().nullable(),
  documentDate: z.string().max(20).optional().nullable(),
  recipient: z.string().max(200).optional().nullable(),
  photoDataUrl: z.string().min(32).optional(),
});

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

async function loadDocument(id: string, storeId: string) {
  return db.incomingDocument.findFirst({
    where: { id, storeId, ...activeIncomingWhere },
    include: incomingDocumentInclude,
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const storeId = new URL(request.url).searchParams.get("storeId")?.trim() ?? "";
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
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
  const doc = await loadDocument(id, storeId);
  if (!doc) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }
  return NextResponse.json({ document: toIncomingDetail(doc) });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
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
  const existing = await loadDocument(id, parsed.data.storeId);
  if (!existing) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }

  try {
    if (parsed.data.photoDataUrl) {
      const path = await saveDataUrl(parsed.data.photoDataUrl, session.userId);
      await db.incomingDocumentPhoto.create({
        data: {
          documentId: id,
          imagePath: path,
          addedByUserId: session.userId,
        },
      });
    }

    await db.incomingDocument.update({
      where: { id },
      data: {
        ...(parsed.data.comment !== undefined
          ? { comment: emptyToNull(parsed.data.comment) }
          : {}),
        ...(parsed.data.supplierName !== undefined
          ? { supplierName: emptyToNull(parsed.data.supplierName) }
          : {}),
        ...(parsed.data.supplierAddress !== undefined
          ? { supplierAddress: emptyToNull(parsed.data.supplierAddress) }
          : {}),
        ...(parsed.data.supplierTaxId !== undefined
          ? { supplierTaxId: emptyToNull(parsed.data.supplierTaxId) }
          : {}),
        ...(parsed.data.documentKind !== undefined
          ? { documentKind: emptyToNull(parsed.data.documentKind) }
          : {}),
        ...(parsed.data.documentNumber !== undefined
          ? { documentNumber: emptyToNull(parsed.data.documentNumber) }
          : {}),
        ...(parsed.data.documentDate !== undefined
          ? { documentDate: emptyToNull(parsed.data.documentDate) }
          : {}),
        ...(parsed.data.recipient !== undefined
          ? { recipient: emptyToNull(parsed.data.recipient) }
          : {}),
      },
    });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json(
        { error: apiT(request, error.errorKey) },
        { status: 400 },
      );
    }
    throw error;
  }

  const doc = await loadDocument(id, parsed.data.storeId);
  if (doc) {
    await logAuditEvent(
      request,
      session,
      "incoming_updated",
      auditIncomingUpdated({
        supplierName: doc.supplierName,
        fileLabel: doc.fileLabel,
        storeName: store.name,
        changes: [
          auditFieldChange("supplier", existing.supplierName, doc.supplierName),
          auditFieldChange(
            "address",
            existing.supplierAddress,
            doc.supplierAddress,
          ),
          auditFieldChange("taxId", existing.supplierTaxId, doc.supplierTaxId),
          auditFieldChange("kind", existing.documentKind, doc.documentKind),
          auditFieldChange(
            "number",
            existing.documentNumber,
            doc.documentNumber,
          ),
          auditFieldChange("date", existing.documentDate, doc.documentDate),
          auditFieldChange("recipient", existing.recipient, doc.recipient),
          auditFieldChange("comment", existing.comment, doc.comment),
          parsed.data.photoDataUrl ? "extra photo added" : null,
        ],
      }),
      { storeId: parsed.data.storeId },
    );
  }
  return NextResponse.json({ document: doc ? toIncomingDetail(doc) : null });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let session;
  try {
    session = await requireSession();
  } catch {
    return NextResponse.json(
      { error: apiT(request, "errors.unauthorized") },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const storeId = new URL(request.url).searchParams.get("storeId")?.trim() ?? "";
  if (!storeId) {
    return NextResponse.json(
      { error: apiT(request, "errors.missingStoreId") },
      { status: 400 },
    );
  }
  const store = await requireIncomingDeleteAccess(session.userId, storeId);
  if (!store) {
    return NextResponse.json(
      { error: apiT(request, "errors.forbidden") },
      { status: 403 },
    );
  }
  const existing = await loadDocument(id, storeId);
  if (!existing) {
    return NextResponse.json(
      { error: apiT(request, "errors.entryNotFound") },
      { status: 404 },
    );
  }
  const deleted = await deleteIncomingDocuments(storeId, [id]);
  const row = deleted[0];
  if (row) {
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
        storeId,
        payload: {
          soft: true,
          journalYmd: row.journalYmd ?? incomingJournalYmd(existing),
        },
      },
    );
  }
  return NextResponse.json({ deleted: deleted.length });
}
