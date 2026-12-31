/** Retail DDD (дезинфекция, дезинсекция, дератизация): per-location treatments. */

import { db } from "@/lib/db";
import {
  listManagedStoreIds,
  requireStoreManagerOrOwner,
} from "@/lib/client-owner";
import type { SessionPayload } from "@/lib/session";
import { isDddModuleOn } from "@/lib/store-modules";
import { deleteLocalUpload, saveDataUrl } from "@/lib/upload";
import {
  DDD_MAX_PHOTOS,
  isDddDateAllowed,
  isDddStatus,
  normalizeDddDescription,
  normalizeDddPhotoPaths,
  sortDddVisits,
  type DddVisitDto,
  type DddVisitPhotoDto,
} from "@/lib/ddd-shared";

export {
  DDD_FEATURE_ENABLED,
  DDD_MAX_PHOTOS,
  compareDddVisits,
  dddCanMarkPassed,
  dddDraftDirty,
  isDddDateAllowed,
  isValidDddYmd,
  normalizeDddDescription,
  normalizeDddPhotoPaths,
  sortDddVisits,
  type DddStatus,
  type DddVisitDto,
  type DddVisitPhotoDto,
} from "@/lib/ddd-shared";

export type DddAccess = SessionPayload & {
  clientId: string;
  clientRole: "OWNER" | "STORE_MANAGER";
  storeId: string;
};

const visitInclude = {
  photos: { orderBy: { sortOrder: "asc" as const } },
} as const;

export function toDddVisitDto(row: {
  id: string;
  storeId: string;
  status: string;
  treatedOn: string | null;
  description: string;
  createdAt: Date;
  passedAt: Date | null;
  photos: Array<{ id: string; imagePath: string }>;
}): DddVisitDto {
  return {
    id: row.id,
    storeId: row.storeId,
    status: isDddStatus(row.status) ? row.status : "upcoming",
    treatedOn: row.treatedOn,
    description: row.description,
    photos: row.photos.map(
      (photo): DddVisitPhotoDto => ({
        id: photo.id,
        imagePath: photo.imagePath,
      }),
    ),
    createdAt: row.createdAt.toISOString(),
    passedAt: row.passedAt ? row.passedAt.toISOString() : null,
  };
}

export async function requireDddAccess(storeId: string): Promise<DddAccess> {
  const session = await requireStoreManagerOrOwner();
  const id = storeId.trim();
  if (!id) throw new Error("MODULE_OFF");
  const managedIds = await listManagedStoreIds(
    session.userId,
    session.clientId,
    session.clientRole,
  );
  if (!managedIds.includes(id)) throw new Error("FORBIDDEN");

  const store = await db.store.findFirst({
    where: { id, clientId: session.clientId, active: true },
    select: {
      id: true,
      moduleDdd: true,
      client: { select: { moduleDdd: true, homeUser: true, active: true } },
    },
  });
  if (
    !store ||
    !store.client.active ||
    store.client.homeUser ||
    !isDddModuleOn(store.client.moduleDdd, store.moduleDdd)
  ) {
    throw new Error("MODULE_OFF");
  }
  return { ...session, storeId: store.id };
}

export async function listDddVisits(storeId: string): Promise<DddVisitDto[]> {
  const rows = await db.dddVisit.findMany({
    where: { storeId },
    include: visitInclude,
  });
  return sortDddVisits(rows.map(toDddVisitDto));
}

export async function findUpcomingDddVisit(storeId: string) {
  return db.dddVisit.findFirst({
    where: { storeId, status: "upcoming" },
    include: visitInclude,
    orderBy: { createdAt: "desc" },
  });
}

/** Add creates the next visit, or returns the one already waiting. */
export async function createNextDddVisit(storeId: string) {
  const existing = await findUpcomingDddVisit(storeId);
  if (existing) return { visit: existing, created: false };
  const visit = await db.dddVisit.create({
    data: { storeId, status: "upcoming" },
    include: visitInclude,
  });
  return { visit, created: true };
}

export async function loadDddVisitForAccess(access: DddAccess, visitId: string) {
  return db.dddVisit.findFirst({
    where: { id: visitId, storeId: access.storeId },
    include: visitInclude,
  });
}

async function persistPhotoPaths(input: {
  paths: string[];
  dataUrls: string[];
  ownerUserId: string;
}): Promise<string[]> {
  const paths = [...input.paths];
  for (const dataUrl of input.dataUrls) {
    if (paths.length >= DDD_MAX_PHOTOS) break;
    paths.push(await saveDataUrl(dataUrl, input.ownerUserId));
  }
  return paths.slice(0, DDD_MAX_PHOTOS);
}

async function replaceVisitPhotos(visitId: string, nextPaths: string[]) {
  const current = await db.dddVisitPhoto.findMany({
    where: { visitId },
    select: { id: true, imagePath: true },
  });
  const keep = new Set(nextPaths);
  const removed = current.filter((photo) => !keep.has(photo.imagePath));
  if (removed.length > 0) {
    await db.dddVisitPhoto.deleteMany({
      where: { id: { in: removed.map((photo) => photo.id) } },
    });
    for (const photo of removed) {
      await deleteLocalUpload(photo.imagePath);
    }
  }
  const existing = new Set(
    current.filter((photo) => keep.has(photo.imagePath)).map((photo) => photo.imagePath),
  );
  let sortOrder = 0;
  for (const imagePath of nextPaths) {
    if (existing.has(imagePath)) {
      await db.dddVisitPhoto.updateMany({
        where: { visitId, imagePath },
        data: { sortOrder },
      });
    } else {
      await db.dddVisitPhoto.create({
        data: { visitId, imagePath, sortOrder },
      });
    }
    sortOrder += 1;
  }
}

export async function updateDddVisit(
  access: DddAccess,
  visitId: string,
  input: {
    treatedOn?: string | null;
    description?: string;
    photoPaths?: string[];
    photoDataUrls?: string[];
    markPassed?: boolean;
  },
) {
  const visit = await loadDddVisitForAccess(access, visitId);
  if (!visit) throw new Error("NOT_FOUND");

  const treatedOn =
    input.treatedOn === undefined
      ? visit.treatedOn
      : input.treatedOn == null || input.treatedOn.trim() === ""
        ? null
        : input.treatedOn.trim();
  if (treatedOn && !isDddDateAllowed(treatedOn)) {
    throw new Error("INVALID_DATE");
  }

  const description =
    input.description === undefined
      ? visit.description
      : normalizeDddDescription(input.description);

  let photoPaths = visit.photos.map((photo) => photo.imagePath);
  if (input.photoPaths || input.photoDataUrls) {
    const normalized =
      input.photoPaths == null
        ? photoPaths
        : normalizeDddPhotoPaths(input.photoPaths);
    if (!normalized) throw new Error("INVALID_PHOTOS");
    photoPaths = await persistPhotoPaths({
      paths: normalized,
      dataUrls: (input.photoDataUrls ?? []).filter(
        (value) => typeof value === "string" && value.startsWith("data:image/"),
      ),
      ownerUserId: access.userId,
    });
  }

  if (input.markPassed) {
    if (visit.status === "passed") throw new Error("ALREADY_PASSED");
    if (!treatedOn || !isDddDateAllowed(treatedOn) || photoPaths.length === 0) {
      throw new Error("MARK_INCOMPLETE");
    }
  }

  await replaceVisitPhotos(visit.id, photoPaths);
  const updated = await db.dddVisit.update({
    where: { id: visit.id },
    data: {
      treatedOn,
      description,
      ...(input.markPassed
        ? { status: "passed", passedAt: new Date() }
        : {}),
    },
    include: visitInclude,
  });
  return updated;
}

export async function removeDddVisit(access: DddAccess, visitId: string) {
  const visit = await loadDddVisitForAccess(access, visitId);
  if (!visit) throw new Error("NOT_FOUND");
  await db.dddVisit.delete({ where: { id: visit.id } });
  for (const photo of visit.photos) {
    await deleteLocalUpload(photo.imagePath);
  }
  return visit;
}
