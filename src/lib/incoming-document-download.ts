import { pictureSaveStatus, readIosSaveTarget } from "@/lib/picture-save";

export type IncomingDownloadDoc = {
  id: string;
  filePath: string;
  fileMime: string;
  fileLabel: string | null;
  supplierName: string | null;
  documentNumber: string | null;
  journalYmd: string;
};

export type IncomingDownloadKind = "empty" | "file" | "zip";

export type IncomingDownloadResult =
  | { status: "saved" }
  | { status: "preview"; url: string; filename: string }
  | { status: "failed" };

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/csv": "csv",
  "text/plain": "txt",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};

export function incomingDownloadKind(count: number): IncomingDownloadKind {
  if (count <= 0) return "empty";
  if (count === 1) return "file";
  return "zip";
}

function pathExt(filePath: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(filePath.split("?")[0] ?? "");
  return match?.[1]?.toLowerCase() ?? null;
}

function downloadExt(doc: IncomingDownloadDoc): string {
  const mime = doc.fileMime.toLowerCase();
  if (MIME_EXT[mime]) return MIME_EXT[mime];
  return pathExt(doc.filePath) ?? "bin";
}

function sanitizeDownloadBase(raw: string): string {
  const cleaned = raw
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "");
  return cleaned.slice(0, 80);
}

function stripExt(name: string): string {
  return name.replace(/\.[a-z0-9]+$/i, "");
}

/** Filename for the stored document photo or file copy. */
export function incomingDocumentDownloadName(
  doc: IncomingDownloadDoc,
  index = 0,
): string {
  const ext = downloadExt(doc);
  const fromLabel = doc.fileLabel ? stripExt(doc.fileLabel) : "";
  const fromFields = [doc.supplierName, doc.documentNumber]
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" ");
  const base =
    sanitizeDownloadBase(fromLabel) ||
    sanitizeDownloadBase(fromFields) ||
    `incoming-${doc.journalYmd}`;
  const suffix = index > 0 ? `-${index + 1}` : "";
  return `${base}${suffix}.${ext}`;
}

export function uniqueIncomingDownloadNames(
  docs: IncomingDownloadDoc[],
): string[] {
  const used = new Set<string>();
  return docs.map((doc) => {
    let index = 0;
    let name = incomingDocumentDownloadName(doc, index);
    while (used.has(name.toLowerCase())) {
      index += 1;
      name = incomingDocumentDownloadName(doc, index);
    }
    used.add(name.toLowerCase());
    return name;
  });
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i += 1) {
    crc ^= data[i]!;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeU16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeU32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

export type ZipStoreEntry = {
  name: string;
  data: Uint8Array;
};

/** Uncompressed ZIP so selected photos download as one file. */
export function zipStore(entries: ZipStoreEntry[]): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const local = new Uint8Array(30 + nameBytes.length + entry.data.length);
    const localView = new DataView(local.buffer);
    writeU32(localView, 0, 0x04034b50);
    writeU16(localView, 4, 20);
    writeU16(localView, 6, 0x0800);
    writeU16(localView, 8, 0);
    writeU16(localView, 10, 0);
    writeU16(localView, 12, 0);
    writeU32(localView, 14, crc);
    writeU32(localView, 18, entry.data.length);
    writeU32(localView, 22, entry.data.length);
    writeU16(localView, 26, nameBytes.length);
    writeU16(localView, 28, 0);
    local.set(nameBytes, 30);
    local.set(entry.data, 30 + nameBytes.length);
    locals.push(local);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    writeU32(centralView, 0, 0x02014b50);
    writeU16(centralView, 4, 20);
    writeU16(centralView, 6, 20);
    writeU16(centralView, 8, 0x0800);
    writeU16(centralView, 10, 0);
    writeU16(centralView, 12, 0);
    writeU16(centralView, 14, 0);
    writeU32(centralView, 16, crc);
    writeU32(centralView, 20, entry.data.length);
    writeU32(centralView, 24, entry.data.length);
    writeU16(centralView, 28, nameBytes.length);
    writeU16(centralView, 30, 0);
    writeU16(centralView, 32, 0);
    writeU16(centralView, 34, 0);
    writeU16(centralView, 36, 0);
    writeU32(centralView, 38, 0);
    writeU32(centralView, 42, offset);
    central.set(nameBytes, 46);
    centrals.push(central);

    offset += local.length;
  }

  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  writeU32(endView, 0, 0x06054b50);
  writeU16(endView, 4, 0);
  writeU16(endView, 6, 0);
  writeU16(endView, 8, entries.length);
  writeU16(endView, 10, entries.length);
  writeU32(endView, 12, centralSize);
  writeU32(endView, 16, offset);
  writeU16(endView, 20, 0);

  const total =
    locals.reduce((sum, part) => sum + part.length, 0) + centralSize + end.length;
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of locals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centrals) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(end, cursor);
  return out;
}

function triggerDownload(blob: Blob, filename: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  } catch {
    return false;
  }
}

async function fetchDocumentBlob(filePath: string): Promise<Blob> {
  const response = await fetch(filePath, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error("download failed");
  }
  return response.blob();
}

function deliverBlob(
  blob: Blob,
  filename: string,
  mime: string,
): IncomingDownloadResult {
  const image = mime.toLowerCase().startsWith("image/");
  if (image && pictureSaveStatus(readIosSaveTarget(), true) === "preview") {
    return {
      status: "preview",
      url: URL.createObjectURL(blob),
      filename,
    };
  }
  const started = triggerDownload(blob, filename);
  return pictureSaveStatus(false, started) === "saved"
    ? { status: "saved" }
    : { status: "failed" };
}

/** Fetch selected incoming copies and save the photo, file, or a ZIP of several. */
export async function downloadIncomingDocuments(
  docs: IncomingDownloadDoc[],
): Promise<IncomingDownloadResult> {
  const kind = incomingDownloadKind(docs.length);
  if (kind === "empty") return { status: "failed" };
  try {
    const names = uniqueIncomingDownloadNames(docs);
    if (kind === "file") {
      const doc = docs[0]!;
      const blob = await fetchDocumentBlob(doc.filePath);
      return deliverBlob(blob, names[0]!, doc.fileMime || blob.type);
    }
    const entries: ZipStoreEntry[] = [];
    for (let i = 0; i < docs.length; i += 1) {
      const blob = await fetchDocumentBlob(docs[i]!.filePath);
      entries.push({
        name: names[i]!,
        data: new Uint8Array(await blob.arrayBuffer()),
      });
    }
    const zipBytes = zipStore(entries);
    const zipCopy = new Uint8Array(zipBytes);
    const zipBlob = new Blob([zipCopy], { type: "application/zip" });
    return deliverBlob(zipBlob, "incoming-documents.zip", "application/zip");
  } catch {
    return { status: "failed" };
  }
}
