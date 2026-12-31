/** Inspector pack month helpers (Europe/Sofia calendar). */

export const REGULATORY_TIME_ZONE = "Europe/Sofia";

const MONTH_RE = /^\d{4}-\d{2}$/;

export function isRegulatoryMonth(value: string): boolean {
  if (!MONTH_RE.test(value)) return false;
  const month = Number(value.slice(5, 7));
  return month >= 1 && month <= 12;
}

/** Current `YYYY-MM` in the regulatory timezone. */
export function currentRegulatoryMonth(
  date: Date = new Date(),
  timeZone: string = REGULATORY_TIME_ZONE,
): string {
  return date.toLocaleDateString("en-CA", { timeZone }).slice(0, 7);
}

export function shiftRegulatoryMonth(month: string, delta: number): string {
  if (!isRegulatoryMonth(month)) return month;
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5, 7)) - 1 + delta;
  const shifted = new Date(Date.UTC(year, monthIndex, 1));
  const yyyy = String(shifted.getUTCFullYear());
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

export function ymdInRegulatoryMonth(ymd: string, month: string): boolean {
  return ymd.startsWith(`${month}-`);
}

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isRegulatoryYmd(value: string): boolean {
  return YMD_RE.test(value);
}

export const REGULATORY_ENTRY_KINDS = [
  "temperature",
  "task",
  "writeOff",
  "incoming",
  "healthBook",
  "ddd",
] as const;

export type RegulatoryEntryKind = (typeof REGULATORY_ENTRY_KINDS)[number];

export function isRegulatoryEntryKind(
  value: string,
): value is RegulatoryEntryKind {
  return (REGULATORY_ENTRY_KINDS as readonly string[]).includes(value);
}

export type RegulatoryPersonDto = {
  username: string;
  displayName: string | null;
};

export type RegulatoryTemperatureRow = {
  pointId: string;
  title: string;
  logDate: string;
  celsius: number | null;
};

export type RegulatoryTaskRow = {
  taskId: string;
  title: string;
  dueDate: string;
  completedAt: string;
};

export type RegulatoryWriteOffRow = {
  id: string;
  name: string;
  quantity: number;
  removedOn: string;
};

export type RegulatoryIncomingRow = {
  id: string;
  journalYmd: string;
  supplierName: string | null;
  documentNumber: string | null;
  fileLabel: string | null;
};

export type RegulatoryHealthBookRow = {
  id: string;
  name: string;
  expiresOn: string | null;
};

export type RegulatoryDddRow = {
  id: string;
  status: string;
  treatedOn: string | null;
  description: string;
  photoCount: number;
};

export type RegulatoryPackDto = {
  storeId: string;
  storeName: string;
  month: string;
  temperatures: RegulatoryTemperatureRow[];
  tasks: RegulatoryTaskRow[];
  writeOffs: RegulatoryWriteOffRow[];
  incoming: RegulatoryIncomingRow[];
  healthBooks: RegulatoryHealthBookRow[];
  ddd: RegulatoryDddRow[];
};

export type RegulatoryTemperatureDetail = {
  kind: "temperature";
  pointId: string;
  title: string;
  pointKind: string;
  note: string | null;
  minCelsius: number | null;
  maxCelsius: number | null;
  comment: string | null;
  commentImagePaths: string[];
  logDate: string;
  celsius: number | null;
  completedAt: string;
  completedBy: RegulatoryPersonDto | null;
};

export type RegulatoryTaskDetail = {
  kind: "task";
  taskId: string;
  title: string;
  taskKind: string;
  trainer: string | null;
  note: string | null;
  comment: string | null;
  commentImagePaths: string[];
  recurrence: string;
  assignee: RegulatoryPersonDto | null;
  dueDate: string;
  completedAt: string;
  completedBy: RegulatoryPersonDto | null;
};

export type RegulatoryWriteOffDetail = {
  kind: "writeOff";
  id: string;
  name: string;
  barcode: string;
  articul: string | null;
  lot: string | null;
  imagePath: string | null;
  quantity: number;
  writeOffQuantity: number;
  expiryDate: string;
  removedAt: string;
  addedBy: RegulatoryPersonDto | null;
};

export type RegulatoryIncomingDetail = {
  kind: "incoming";
  id: string;
  journalYmd: string;
  uploadedAt: string;
  filePath: string;
  fileMime: string;
  fileLabel: string | null;
  addedBy: RegulatoryPersonDto | null;
  supplierName: string | null;
  supplierAddress: string | null;
  supplierTaxId: string | null;
  documentKind: string | null;
  documentNumber: string | null;
  documentDate: string | null;
  recipient: string | null;
  comment: string | null;
  photos: Array<{ id: string; imagePath: string }>;
  entries: Array<{
    id: string;
    productName: string;
    barcode: string | null;
    quantity: number;
    expiryYmd: string;
  }>;
};

export type RegulatoryHealthBookDetail = {
  kind: "healthBook";
  id: string;
  firstName: string;
  lastName: string;
  name: string;
  expiresOn: string | null;
  locations: string[];
};

export type RegulatoryDddDetail = {
  kind: "ddd";
  id: string;
  status: string;
  treatedOn: string | null;
  description: string;
  passedAt: string | null;
  photos: Array<{ id: string; imagePath: string }>;
};

export type RegulatoryEntryDetail =
  | RegulatoryTemperatureDetail
  | RegulatoryTaskDetail
  | RegulatoryWriteOffDetail
  | RegulatoryIncomingDetail
  | RegulatoryHealthBookDetail
  | RegulatoryDddDetail;

export type RegulatoryEntryTarget = {
  kind: RegulatoryEntryKind;
  id: string;
  date?: string;
};
