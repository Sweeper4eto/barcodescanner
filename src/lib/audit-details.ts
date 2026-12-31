export const AUDIT_DETAILS_MAX = 900;

export function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "active" : "inactive";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value);
}

export function auditFieldChange(
  label: string,
  before: unknown,
  after: unknown,
): string | null {
  const from = formatAuditValue(before);
  const to = formatAuditValue(after);
  if (from === to) return null;
  return `${label} ${from} → ${to}`;
}

export function auditJoin(parts: Array<string | null | undefined>): string {
  return parts
    .filter((part): part is string => Boolean(part?.trim()))
    .join(" · ")
    .slice(0, AUDIT_DETAILS_MAX);
}

export function auditSubjectWithChanges(
  subject: string,
  changes: Array<string | null>,
): string {
  const changed = changes.filter((part): part is string => Boolean(part));
  if (!changed.length) return auditJoin([subject]);
  return auditJoin([subject, `changes: ${changed.join("; ")}`]);
}

type ClientLike = {
  name: string;
  phone: string | null;
  additionalInfo: string | null;
  monthlyFeePerStore: number;
  active: boolean;
  homeUser: boolean;
  referredByClientId?: string | null;
  scheduleEnabled?: boolean;
};

export function auditClientCreated(client: ClientLike): string {
  return auditJoin([
    `client "${client.name}"`,
    client.phone ? `phone ${client.phone}` : null,
    client.additionalInfo ? `info: ${client.additionalInfo}` : null,
    formatAuditValue(client.active),
    client.homeUser ? "household" : null,
    client.referredByClientId ? `referredBy ${client.referredByClientId}` : null,
  ]);
}

export function auditClientUpdated(before: ClientLike, after: ClientLike): string {
  return auditSubjectWithChanges(`client "${after.name}"`, [
    auditFieldChange("name", before.name, after.name),
    auditFieldChange("phone", before.phone, after.phone),
    auditFieldChange("info", before.additionalInfo, after.additionalInfo),
    auditFieldChange("status", before.active, after.active),
    auditFieldChange(
      "household",
      before.homeUser ? "yes" : "no",
      after.homeUser ? "yes" : "no",
    ),
    auditFieldChange(
      "referredBy",
      before.referredByClientId ?? "—",
      after.referredByClientId ?? "—",
    ),
    before.scheduleEnabled !== undefined || after.scheduleEnabled !== undefined
      ? auditFieldChange(
          "schedule",
          (before.scheduleEnabled ?? true) ? "yes" : "no",
          (after.scheduleEnabled ?? true) ? "yes" : "no",
        )
      : null,
  ]);
}

export function auditClientDeleted(client: ClientLike): string {
  return auditJoin([
    `client "${client.name}"`,
    client.phone ? `phone ${client.phone}` : null,
  ]);
}

type StoreLike = {
  name: string;
  address: string | null;
  phone: string | null;
  additionalInfo: string | null;
  active: boolean;
  monthlyFee?: number;
};

export function auditStoreCreated(store: StoreLike, clientName: string): string {
  return auditJoin([
    `store "${store.name}"`,
    `client "${clientName}"`,
    store.monthlyFee !== undefined ? `fee ${store.monthlyFee} €` : null,
    store.address ? `address ${store.address}` : null,
    store.phone ? `phone ${store.phone}` : null,
    formatAuditValue(store.active),
  ]);
}

export function auditStoreUpdated(
  before: StoreLike,
  after: StoreLike,
  clientName: string,
): string {
  return auditSubjectWithChanges(`store "${after.name}" · client "${clientName}"`, [
    auditFieldChange("name", before.name, after.name),
    auditFieldChange("address", before.address, after.address),
    auditFieldChange("phone", before.phone, after.phone),
    auditFieldChange("info", before.additionalInfo, after.additionalInfo),
    auditFieldChange("fee", before.monthlyFee, after.monthlyFee),
    auditFieldChange("status", before.active, after.active),
  ]);
}

export function auditStoreDeleted(store: StoreLike, clientName: string): string {
  return auditJoin([
    `store "${store.name}"`,
    `client "${clientName}"`,
    store.address ? `address ${store.address}` : null,
  ]);
}

export function auditPaymentRecorded(input: {
  clientName: string;
  year: number;
  month: number;
  activeStoreCount: number;
  feePerStore: number;
  discount: number;
  amountPaid: number;
  notes?: string | null;
}): string {
  const period = `${input.year}-${String(input.month).padStart(2, "0")}`;
  return auditJoin([
    `client "${input.clientName}"`,
    `period ${period}`,
    `${input.activeStoreCount} locations · fees ${input.feePerStore} €`,
    input.discount > 0 ? `discount ${input.discount} €` : null,
    `paid ${input.amountPaid} €`,
    input.notes?.trim() ? `notes: ${input.notes.trim()}` : null,
  ]);
}

type UserAssignmentLike = {
  username: string;
  active: boolean;
  clientName: string | null;
  storeNames: string[];
  clientRole?: string | null;
};

export function auditUserUpdated(before: UserAssignmentLike, after: UserAssignmentLike): string {
  const beforeStores = before.storeNames.length
    ? before.storeNames.join(", ")
    : "—";
  const afterStores = after.storeNames.length ? after.storeNames.join(", ") : "—";

  return auditSubjectWithChanges(`user "${after.username}"`, [
    auditFieldChange("username", before.username, after.username),
    auditFieldChange("client", before.clientName, after.clientName),
    beforeStores !== afterStores ? `locations ${beforeStores} → ${afterStores}` : null,
    auditFieldChange("role", before.clientRole ?? "none", after.clientRole ?? "none"),
    auditFieldChange("status", before.active, after.active),
  ]);
}

export function auditUserDeleted(user: UserAssignmentLike): string {
  return auditJoin([
    `user "${user.username}"`,
    user.clientName ? `client "${user.clientName}"` : null,
    user.storeNames.length ? `stores: ${user.storeNames.join(", ")}` : null,
    formatAuditValue(user.active),
  ]);
}

export function auditUserPasswordSet(username: string): string {
  return `password reset for user "${username}" (must change on next login)`;
}

export function auditUserPasswordChanged(username: string): string {
  return `password changed by user "${username}"`;
}

type ProductLike = {
  name: string;
  barcode: string;
  imagePath: string | null;
};

export function auditProductCreated(product: ProductLike): string {
  return auditJoin([
    `product "${product.name}"`,
    `barcode ${product.barcode}`,
    product.imagePath ? "with image" : "no image",
  ]);
}

export function auditProductUpdated(
  before: ProductLike,
  after: ProductLike,
  inventoryBarcodeUpdates = 0,
): string {
  return auditSubjectWithChanges(`product "${after.name}"`, [
    auditFieldChange("name", before.name, after.name),
    auditFieldChange("barcode", before.barcode, after.barcode),
    before.imagePath !== after.imagePath ? "image updated" : null,
    inventoryBarcodeUpdates > 0
      ? `inventory barcode synced (${inventoryBarcodeUpdates} entries)`
      : null,
  ]);
}

export function auditProductDeleted(
  product: ProductLike,
  removed?: { inventoryEntries: number; buyListEntries: number },
): string {
  return auditJoin([
    `product "${product.name}"`,
    `barcode ${product.barcode}`,
    removed && removed.inventoryEntries > 0
      ? `inventory entries removed (${removed.inventoryEntries})`
      : null,
    removed && removed.buyListEntries > 0
      ? `buy list entries removed (${removed.buyListEntries})`
      : null,
  ]);
}

/** Optional InventoryEntry identity fields stored in audit `details`. */
export function auditInventoryEntryExtras(input: {
  articul?: string | null;
  lot?: string | null;
}): Array<string | null> {
  const articul = input.articul?.trim() || "";
  const lot = input.lot?.trim() || "";
  return [
    articul ? `articul ${articul}` : null,
    lot ? `lot ${lot}` : null,
  ];
}

export function auditInventoryAdded(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
  expiryDate: Date;
  articul?: string | null;
  lot?: string | null;
}): string {
  return auditJoin([
    `product "${input.productName}"`,
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras(input),
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
    `expires ${input.expiryDate.toISOString().slice(0, 10)}`,
  ]);
}

export function auditInventoryMerged(input: {
  productName: string;
  barcode: string;
  addedQty: number;
  totalQty: number;
  storeName: string;
  expiryDate: Date;
  articul?: string | null;
  lot?: string | null;
}): string {
  return auditJoin([
    `product "${input.productName}"`,
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras(input),
    `added ${input.addedQty} → total ${input.totalQty}`,
    `store "${input.storeName}"`,
    `expires ${input.expiryDate.toISOString().slice(0, 10)}`,
  ]);
}

export function auditInventoryRemoved(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
  expiryDate: Date;
  articul?: string | null;
  lot?: string | null;
  /** Units marked as write-off (брак); omit when unknown. */
  writeOffQuantity?: number | null;
}): string {
  const parts = [
    `removed "${input.productName}"`,
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras(input),
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
    `expires ${input.expiryDate.toISOString().slice(0, 10)}`,
  ];
  if (
    input.writeOffQuantity != null &&
    Number.isFinite(input.writeOffQuantity)
  ) {
    parts.push(`write-off ${Math.trunc(input.writeOffQuantity)}`);
  }
  return auditJoin(parts);
}

export function auditInventoryUpdated(input: {
  productName: string;
  barcode: string;
  storeName: string;
  beforeQty: number;
  afterQty: number;
  beforeExpiry: Date;
  afterExpiry: Date;
  beforeArticul?: string | null;
  afterArticul?: string | null;
  beforeLot?: string | null;
  afterLot?: string | null;
}): string {
  return auditSubjectWithChanges(`product "${input.productName}"`, [
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras({
      articul: input.afterArticul,
      lot: input.afterLot,
    }),
    `store "${input.storeName}"`,
    auditFieldChange("qty", input.beforeQty, input.afterQty),
    auditFieldChange("expires", input.beforeExpiry, input.afterExpiry),
    auditFieldChange(
      "articul",
      input.beforeArticul?.trim() || null,
      input.afterArticul?.trim() || null,
    ),
    auditFieldChange(
      "lot",
      input.beforeLot?.trim() || null,
      input.afterLot?.trim() || null,
    ),
  ]);
}

export function auditInventoryPriceReduced(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
  expiryDate: Date;
  discountPercent?: number;
  articul?: string | null;
  lot?: string | null;
}): string {
  return auditJoin([
    `price reduced for "${input.productName}"`,
    input.discountPercent !== undefined
      ? `discount ${input.discountPercent}%`
      : null,
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras(input),
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
    `expires ${input.expiryDate.toISOString().slice(0, 10)}`,
  ]);
}

export function auditInventoryPriceRestored(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
  expiryDate: Date;
  articul?: string | null;
  lot?: string | null;
}): string {
  return auditJoin([
    `price reduction cleared for "${input.productName}"`,
    `barcode ${input.barcode}`,
    ...auditInventoryEntryExtras(input),
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
    `expires ${input.expiryDate.toISOString().slice(0, 10)}`,
  ]);
}

export function auditAuthLogin(role: string, clientName?: string | null): string {
  return auditJoin([
    `role ${role}`,
    clientName ? `client "${clientName}"` : null,
  ]);
}

/** Reason text for login_failed audit rows (never include passwords). */
export function auditAuthLoginFailed(input: {
  reason: string;
  typedUsername?: string;
}): string {
  const typed = input.typedUsername?.trim() ?? "";
  const normalized = typed.toLowerCase();
  return auditJoin([
    input.reason,
    typed && typed !== normalized ? `typed "${typed.slice(0, 40)}"` : null,
  ]);
}

export function auditAuthRegister(username: string): string {
  return `new account "${username}"`;
}

export function auditBuyListAdded(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
}): string {
  return auditJoin([
    `buy list "${input.productName}"`,
    `barcode ${input.barcode}`,
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditBuyListMerged(input: {
  productName: string;
  barcode: string;
  addedQty: number;
  totalQty: number;
  storeName: string;
}): string {
  return auditJoin([
    `buy list "${input.productName}"`,
    `barcode ${input.barcode}`,
    `added ${input.addedQty} → total ${input.totalQty}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditBuyListRemoved(input: {
  productName: string;
  barcode: string;
  quantity: number;
  storeName: string;
}): string {
  return auditJoin([
    `removed buy list "${input.productName}"`,
    `barcode ${input.barcode}`,
    `qty ${input.quantity}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditChecklistCreated(input: {
  title: string;
  recurrence: string;
  storeName: string;
}): string {
  return auditJoin([
    `checklist "${input.title}"`,
    `recurrence ${input.recurrence}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditChecklistUpdated(input: {
  title: string;
  storeName: string;
  changes?: Array<string | null>;
}): string {
  return auditSubjectWithChanges(`checklist "${input.title}"`, [
    `store "${input.storeName}"`,
    ...(input.changes ?? []),
  ]);
}

export function auditChecklistRemoved(input: {
  title: string;
  storeName: string;
}): string {
  return auditJoin([
    `removed checklist "${input.title}"`,
    `store "${input.storeName}"`,
  ]);
}

export function auditChecklistCompleted(input: {
  title: string;
  storeName: string;
  dueDate: string;
}): string {
  return auditJoin([
    `completed checklist "${input.title}"`,
    `due ${input.dueDate}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditChecklistUncompleted(input: {
  title: string;
  storeName: string;
  dueDate: string;
}): string {
  return auditJoin([
    `uncompleted checklist "${input.title}"`,
    `due ${input.dueDate}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditHealthBookCreated(input: {
  name: string;
  expiresOn: string;
}): string {
  return auditJoin([
    `health book "${input.name}"`,
    `expires ${input.expiresOn}`,
  ]);
}

export function auditHealthBookUpdated(input: {
  name: string;
  changes?: Array<string | null>;
}): string {
  return auditSubjectWithChanges(`health book "${input.name}"`, input.changes ?? []);
}

export function auditHealthBookRemoved(input: { name: string }): string {
  return auditJoin([`removed health book "${input.name}"`]);
}

function dddAuditSubject(input: {
  treatedOn: string | null | undefined;
  description: string | null | undefined;
}): string {
  const description = input.description?.trim() || "DDD";
  const date = input.treatedOn?.trim();
  return date ? `DDD "${description}" on ${date}` : `DDD "${description}"`;
}

export function auditDddCreated(input: {
  treatedOn: string | null | undefined;
  description: string | null | undefined;
}): string {
  return auditJoin([`added ${dddAuditSubject(input)}`]);
}

export function auditDddUpdated(input: {
  treatedOn: string | null | undefined;
  description: string | null | undefined;
}): string {
  return auditJoin([`updated ${dddAuditSubject(input)}`]);
}

export function auditDddPassed(input: {
  treatedOn: string | null | undefined;
  description: string | null | undefined;
  photoCount: number;
}): string {
  return auditJoin([
    `marked ${dddAuditSubject(input)} passed`,
    `${input.photoCount} protocol photo${input.photoCount === 1 ? "" : "s"}`,
  ]);
}

export function auditDddRemoved(input: {
  treatedOn: string | null | undefined;
  description: string | null | undefined;
}): string {
  return auditJoin([`removed ${dddAuditSubject(input)}`]);
}

export function auditTemperatureCreated(input: {
  title: string;
  storeName: string;
}): string {
  return auditJoin([
    `temperature point "${input.title}"`,
    `store "${input.storeName}"`,
  ]);
}

export function auditTemperatureUpdated(input: {
  title: string;
  storeName: string;
  changes?: Array<string | null>;
}): string {
  return auditSubjectWithChanges(`temperature point "${input.title}"`, [
    `store "${input.storeName}"`,
    ...(input.changes ?? []),
  ]);
}

export function auditTemperatureRemoved(input: {
  title: string;
  storeName: string;
}): string {
  return auditJoin([
    `removed temperature point "${input.title}"`,
    `store "${input.storeName}"`,
  ]);
}

export function auditTemperatureCompleted(input: {
  title: string;
  storeName: string;
  logDate: string;
  celsius?: number | null;
}): string {
  return auditJoin([
    `logged temperature "${input.title}"`,
    `date ${input.logDate}`,
    input.celsius != null ? `${input.celsius} C` : null,
    `store "${input.storeName}"`,
  ]);
}

export function auditTemperatureUncompleted(input: {
  title: string;
  storeName: string;
  logDate: string;
}): string {
  return auditJoin([
    `cleared temperature "${input.title}"`,
    `date ${input.logDate}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditScheduleShiftsUpdated(input: {
  storeName: string;
  dayYmd: string;
  shifts: Array<{ label: string; start: string; end: string }>;
}): string {
  const list =
    input.shifts.length === 0
      ? "cleared"
      : input.shifts
          .map((row) => `${row.label} ${row.start}-${row.end}`)
          .join(", ");
  return auditJoin([
    `schedule shifts`,
    `date ${input.dayYmd}`,
    list,
    `store "${input.storeName}"`,
  ]);
}

export function auditScheduleParticipantUpdated(input: {
  storeName: string;
  dayYmd: string;
  username: string;
  included: boolean;
}): string {
  return auditJoin([
    input.included ? "schedule participant on" : "schedule participant off",
    `user "${input.username}"`,
    `date ${input.dayYmd}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditScheduleDayStatus(input: {
  storeName: string;
  dayYmd: string;
  finalized: boolean;
}): string {
  return auditJoin([
    input.finalized ? "schedule day finalized" : "schedule day reopened",
    `date ${input.dayYmd}`,
    `store "${input.storeName}"`,
  ]);
}

export function auditScheduleSettingsUpdated(input: {
  storeName?: string | null;
  changes: Array<string | null>;
}): string {
  return auditSubjectWithChanges(
    input.storeName ? `schedule settings · store "${input.storeName}"` : "schedule settings",
    input.changes,
  );
}

export function auditBuyListUpdated(input: {
  productName: string;
  barcode: string;
  storeName: string;
  beforeQty: number;
  afterQty: number;
}): string {
  return auditSubjectWithChanges(`buy list "${input.productName}"`, [
    `barcode ${input.barcode}`,
    `store "${input.storeName}"`,
    auditFieldChange("qty", input.beforeQty, input.afterQty),
  ]);
}

export function auditIncomingAdded(input: {
  supplierName?: string | null;
  fileLabel?: string | null;
  documentNumber?: string | null;
  journalYmd?: string | null;
  storeName: string;
  source: "manual" | "import";
}): string {
  const title =
    input.supplierName?.trim() ||
    input.fileLabel?.trim() ||
    "incoming document";
  return auditJoin([
    `incoming "${title}"`,
    input.documentNumber?.trim() ? `number ${input.documentNumber.trim()}` : null,
    input.journalYmd ? `day ${input.journalYmd}` : null,
    `store "${input.storeName}"`,
    input.source,
  ]);
}

export function auditIncomingUpdated(input: {
  supplierName?: string | null;
  fileLabel?: string | null;
  storeName: string;
  changes?: Array<string | null>;
}): string {
  const title =
    input.supplierName?.trim() ||
    input.fileLabel?.trim() ||
    "incoming document";
  return auditSubjectWithChanges(`incoming "${title}"`, [
    `store "${input.storeName}"`,
    ...(input.changes ?? []),
  ]);
}

export function auditIncomingRemoved(input: {
  supplierName?: string | null;
  fileLabel?: string | null;
  documentNumber?: string | null;
  journalYmd?: string | null;
  storeName: string;
}): string {
  const title =
    input.supplierName?.trim() ||
    input.fileLabel?.trim() ||
    "incoming document";
  return auditJoin([
    `removed incoming "${title}"`,
    input.documentNumber?.trim() ? `number ${input.documentNumber.trim()}` : null,
    input.journalYmd ? `day ${input.journalYmd}` : null,
    `store "${input.storeName}"`,
  ]);
}
