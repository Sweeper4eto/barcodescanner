/** Read-only inspector pack for assigned retail locations. */

import { requireSession } from "@/lib/auth";
import { canViewRegulatoryPack } from "@/lib/client-roles";
import {
  checklistCalendarYmd,
  parseCommentImagePaths,
} from "@/lib/checklist";
import { db } from "@/lib/db";
import {
  currentRegulatoryMonth,
  isRegulatoryMonth,
  isRegulatoryYmd,
  ymdInRegulatoryMonth,
  type RegulatoryEntryDetail,
  type RegulatoryEntryKind,
  type RegulatoryPackDto,
  type RegulatoryPersonDto,
} from "@/lib/regulatory-shared";
import type { SessionPayload } from "@/lib/session";
import { userCanAccessRetailStore } from "@/lib/store-access";

export {
  currentRegulatoryMonth,
  isRegulatoryEntryKind,
  isRegulatoryMonth,
  isRegulatoryYmd,
  shiftRegulatoryMonth,
  type RegulatoryEntryDetail,
  type RegulatoryEntryKind,
  type RegulatoryPackDto,
} from "@/lib/regulatory-shared";

export type RegulatoryAccess = SessionPayload & {
  clientId: string;
  clientRole: string;
  storeId: string;
  storeName: string;
};

export async function requireRegulatoryAccess(
  storeId: string,
): Promise<RegulatoryAccess> {
  const session = await requireSession({ allowRegulatory: true });
  if (session.role !== "USER" || !session.clientId) {
    throw new Error("FORBIDDEN");
  }
  if (!storeId.trim()) {
    throw new Error("FORBIDDEN");
  }

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      active: true,
      clientId: true,
      clientRole: true,
      client: { select: { active: true, homeUser: true } },
    },
  });
  if (
    !user?.active ||
    !user.clientId ||
    !user.client?.active ||
    user.client.homeUser ||
    !canViewRegulatoryPack(user.clientRole)
  ) {
    throw new Error("FORBIDDEN");
  }

  const store = await userCanAccessRetailStore(session.userId, storeId);
  if (!store) {
    throw new Error("FORBIDDEN");
  }

  return {
    ...session,
    clientId: user.clientId,
    clientRole: user.clientRole ?? "",
    storeId: store.id,
    storeName: store.name,
  };
}

function personName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

function personDto(
  user: { username: string; displayName: string | null } | null | undefined,
): RegulatoryPersonDto | null {
  if (!user) return null;
  return { username: user.username, displayName: user.displayName };
}

const personSelect = {
  username: true,
  displayName: true,
} as const;

export async function loadRegulatoryEntry(
  storeId: string,
  kind: RegulatoryEntryKind,
  id: string,
  date?: string | null,
): Promise<RegulatoryEntryDetail | null> {
  const entryId = id.trim();
  if (!entryId) return null;

  if (kind === "temperature") {
    const logDate = date?.trim() ?? "";
    if (!isRegulatoryYmd(logDate)) return null;
    const point = await db.temperaturePoint.findFirst({
      where: { id: entryId, storeId },
      select: {
        id: true,
        title: true,
        kind: true,
        note: true,
        minCelsius: true,
        maxCelsius: true,
        comment: true,
        commentImagePath: true,
        readings: {
          where: { logDate },
          take: 1,
          select: {
            logDate: true,
            celsius: true,
            completedAt: true,
            completedByUser: { select: personSelect },
          },
        },
      },
    });
    const reading = point?.readings[0];
    if (!point || !reading) return null;
    return {
      kind: "temperature",
      pointId: point.id,
      title: point.title,
      pointKind: point.kind,
      note: point.note,
      minCelsius: point.minCelsius,
      maxCelsius: point.maxCelsius,
      comment: point.comment,
      commentImagePaths: parseCommentImagePaths(point.commentImagePath),
      logDate: reading.logDate,
      celsius: reading.celsius,
      completedAt: reading.completedAt.toISOString(),
      completedBy: personDto(reading.completedByUser),
    };
  }

  if (kind === "task") {
    const dueDate = date?.trim() ?? "";
    if (!isRegulatoryYmd(dueDate)) return null;
    const completion = await db.checklistCompletion.findFirst({
      where: { taskId: entryId, dueDate, task: { storeId } },
      select: {
        dueDate: true,
        completedAt: true,
        completedByUser: { select: personSelect },
        task: {
          select: {
            id: true,
            title: true,
            kind: true,
            trainer: true,
            note: true,
            comment: true,
            commentImagePath: true,
            recurrence: true,
            assigneeUser: { select: personSelect },
          },
        },
      },
    });
    if (!completion) return null;
    return {
      kind: "task",
      taskId: completion.task.id,
      title: completion.task.title,
      taskKind: completion.task.kind,
      trainer: completion.task.trainer,
      note: completion.task.note,
      comment: completion.task.comment,
      commentImagePaths: parseCommentImagePaths(completion.task.commentImagePath),
      recurrence: completion.task.recurrence,
      assignee: personDto(completion.task.assigneeUser),
      dueDate: completion.dueDate,
      completedAt: completion.completedAt.toISOString(),
      completedBy: personDto(completion.completedByUser),
    };
  }

  if (kind === "writeOff") {
    const entry = await db.inventoryEntry.findFirst({
      where: {
        id: entryId,
        storeId,
        deletedAt: null,
        removedAt: { not: null },
        OR: [{ writeOffQuantity: { gt: 0 } }, { writeOffQuantity: null }],
      },
      select: {
        id: true,
        barcode: true,
        articul: true,
        lot: true,
        imagePath: true,
        quantity: true,
        writeOffQuantity: true,
        expiryDate: true,
        removedAt: true,
        addedByUser: { select: personSelect },
        product: { select: { name: true, imagePath: true } },
      },
    });
    if (!entry?.removedAt) return null;
    const writeOffQuantity = entry.writeOffQuantity ?? entry.quantity;
    if (writeOffQuantity <= 0) return null;
    return {
      kind: "writeOff",
      id: entry.id,
      name: entry.product.name,
      barcode: entry.barcode,
      articul: entry.articul,
      lot: entry.lot,
      imagePath: entry.imagePath ?? entry.product.imagePath,
      quantity: entry.quantity,
      writeOffQuantity,
      expiryDate: entry.expiryDate.toISOString(),
      removedAt: entry.removedAt.toISOString(),
      addedBy: personDto(entry.addedByUser),
    };
  }

  if (kind === "incoming") {
    const doc = await db.incomingDocument.findFirst({
      where: { id: entryId, storeId, removedAt: null },
      select: {
        id: true,
        journalYmd: true,
        uploadedAt: true,
        filePath: true,
        fileMime: true,
        fileLabel: true,
        addedByUser: { select: personSelect },
        supplierName: true,
        supplierAddress: true,
        supplierTaxId: true,
        documentKind: true,
        documentNumber: true,
        documentDate: true,
        recipient: true,
        comment: true,
        photos: {
          select: { id: true, imagePath: true },
          orderBy: { createdAt: "asc" },
        },
        entries: {
          select: {
            id: true,
            productName: true,
            barcode: true,
            quantity: true,
            expiryYmd: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!doc) return null;
    const journalYmd =
      doc.journalYmd && isRegulatoryYmd(doc.journalYmd)
        ? doc.journalYmd
        : checklistCalendarYmd(doc.uploadedAt);
    return {
      kind: "incoming",
      id: doc.id,
      journalYmd,
      uploadedAt: doc.uploadedAt.toISOString(),
      filePath: doc.filePath,
      fileMime: doc.fileMime,
      fileLabel: doc.fileLabel,
      addedBy: personDto(doc.addedByUser),
      supplierName: doc.supplierName,
      supplierAddress: doc.supplierAddress,
      supplierTaxId: doc.supplierTaxId,
      documentKind: doc.documentKind,
      documentNumber: doc.documentNumber,
      documentDate: doc.documentDate,
      recipient: doc.recipient,
      comment: doc.comment,
      photos: doc.photos,
      entries: doc.entries,
    };
  }

  if (kind === "healthBook") {
    const person = await db.healthBookPerson.findFirst({
      where: {
        id: entryId,
        listed: true,
        storeLinks: { some: { storeId } },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        expiresOn: true,
        storeLinks: {
          select: { store: { select: { name: true } } },
          orderBy: { store: { name: "asc" } },
        },
      },
    });
    if (!person) return null;
    return {
      kind: "healthBook",
      id: person.id,
      firstName: person.firstName,
      lastName: person.lastName,
      name: personName(person.firstName, person.lastName),
      expiresOn: person.expiresOn,
      locations: person.storeLinks.map((link) => link.store.name),
    };
  }

  const visit = await db.dddVisit.findFirst({
    where: { id: entryId, storeId },
    select: {
      id: true,
      status: true,
      treatedOn: true,
      description: true,
      passedAt: true,
      photos: {
        select: { id: true, imagePath: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!visit) return null;
  return {
    kind: "ddd",
    id: visit.id,
    status: visit.status,
    treatedOn: visit.treatedOn,
    description: visit.description,
    passedAt: visit.passedAt?.toISOString() ?? null,
    photos: visit.photos,
  };
}

export async function loadRegulatoryPack(
  storeId: string,
  storeName: string,
  month: string,
): Promise<RegulatoryPackDto> {
  const resolvedMonth = isRegulatoryMonth(month)
    ? month
    : currentRegulatoryMonth();

  const [
    points,
    completions,
    writeOffs,
    incomingDocs,
    healthPeople,
    dddVisits,
  ] = await Promise.all([
    db.temperaturePoint.findMany({
      where: { storeId },
      select: {
        id: true,
        title: true,
        readings: {
          where: { logDate: { startsWith: `${resolvedMonth}-` } },
          select: { logDate: true, celsius: true },
          orderBy: { logDate: "asc" },
        },
      },
      orderBy: { title: "asc" },
    }),
    db.checklistCompletion.findMany({
      where: {
        dueDate: { startsWith: `${resolvedMonth}-` },
        task: { storeId },
      },
      select: {
        dueDate: true,
        completedAt: true,
        task: { select: { id: true, title: true } },
      },
      orderBy: [{ dueDate: "asc" }, { completedAt: "asc" }],
    }),
    db.inventoryEntry.findMany({
      where: {
        storeId,
        deletedAt: null,
        removedAt: { not: null },
        OR: [{ writeOffQuantity: { gt: 0 } }, { writeOffQuantity: null }],
      },
      select: {
        id: true,
        quantity: true,
        writeOffQuantity: true,
        removedAt: true,
        product: { select: { name: true } },
      },
      orderBy: { removedAt: "asc" },
    }),
    db.incomingDocument.findMany({
      where: { storeId, removedAt: null },
      select: {
        id: true,
        journalYmd: true,
        uploadedAt: true,
        supplierName: true,
        documentNumber: true,
        fileLabel: true,
      },
      orderBy: { uploadedAt: "asc" },
    }),
    db.healthBookPerson.findMany({
      where: {
        listed: true,
        storeLinks: { some: { storeId } },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        expiresOn: true,
      },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    }),
    db.dddVisit.findMany({
      where: { storeId },
      select: {
        id: true,
        status: true,
        treatedOn: true,
        description: true,
        photos: { select: { id: true } },
      },
      orderBy: [{ treatedOn: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const temperatures = points.flatMap((point) =>
    point.readings.map((reading) => ({
      pointId: point.id,
      title: point.title,
      logDate: reading.logDate,
      celsius: reading.celsius,
    })),
  );

  const tasks = completions.map((row) => ({
    taskId: row.task.id,
    title: row.task.title,
    dueDate: row.dueDate,
    completedAt: row.completedAt.toISOString(),
  }));

  const writeOffRows = writeOffs.flatMap((entry) => {
    if (!entry.removedAt) return [];
    const removedOn = checklistCalendarYmd(entry.removedAt);
    if (!ymdInRegulatoryMonth(removedOn, resolvedMonth)) return [];
    const quantity = entry.writeOffQuantity ?? entry.quantity;
    if (quantity <= 0) return [];
    return [
      {
        id: entry.id,
        name: entry.product.name,
        quantity,
        removedOn,
      },
    ];
  });

  const incoming = incomingDocs.flatMap((doc) => {
    const journalYmd =
      doc.journalYmd && /^\d{4}-\d{2}-\d{2}$/.test(doc.journalYmd)
        ? doc.journalYmd
        : checklistCalendarYmd(doc.uploadedAt);
    if (!ymdInRegulatoryMonth(journalYmd, resolvedMonth)) return [];
    return [
      {
        id: doc.id,
        journalYmd,
        supplierName: doc.supplierName,
        documentNumber: doc.documentNumber,
        fileLabel: doc.fileLabel,
      },
    ];
  });

  const healthBooks = healthPeople.map((person) => ({
    id: person.id,
    name: personName(person.firstName, person.lastName),
    expiresOn: person.expiresOn,
  }));

  const ddd = dddVisits.flatMap((visit) => {
    const inMonth =
      visit.treatedOn != null &&
      ymdInRegulatoryMonth(visit.treatedOn, resolvedMonth);
    const upcoming = visit.status === "upcoming";
    if (!inMonth && !upcoming) return [];
    return [
      {
        id: visit.id,
        status: visit.status,
        treatedOn: visit.treatedOn,
        description: visit.description,
        photoCount: visit.photos.length,
      },
    ];
  });

  return {
    storeId,
    storeName,
    month: resolvedMonth,
    temperatures,
    tasks,
    writeOffs: writeOffRows,
    incoming,
    healthBooks,
    ddd,
  };
}
