import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  incomingDocumentInclude,
  requireIncomingAccess,
  toIncomingListItem,
} from "@/lib/incoming-control";
import { apiT } from "@/i18n";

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
  const entryId = url.searchParams.get("entryId")?.trim() ?? "";
  if (!storeId || !entryId) {
    return NextResponse.json(
      { error: apiT(request, "errors.invalidData") },
      { status: 400 },
    );
  }

  const store = await requireIncomingAccess(session.userId, storeId);
  if (!store) {
    return NextResponse.json({ documents: [] });
  }

  const entry = await db.inventoryEntry.findFirst({
    where: { id: entryId, storeId },
    select: { id: true },
  });
  if (!entry) {
    return NextResponse.json({ documents: [] });
  }

  const links = await db.incomingDocumentEntry.findMany({
    where: { inventoryEntryId: entryId },
    include: {
      document: { include: incomingDocumentInclude },
    },
    orderBy: { createdAt: "asc" },
  });

  const seen = new Set<string>();
  const documents = [];
  for (const link of links) {
    if (link.document.storeId !== storeId) continue;
    if (link.document.removedAt) continue;
    if (seen.has(link.document.id)) continue;
    seen.add(link.document.id);
    documents.push(toIncomingListItem(link.document));
  }

  return NextResponse.json({ documents });
}
