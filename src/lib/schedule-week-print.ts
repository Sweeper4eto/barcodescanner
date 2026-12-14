import { pictureSaveStatus, readIosSaveTarget } from "@/lib/picture-save";
import {
  addDaysYmd,
  formatMinutesAsClock,
  parseYmd,
  scheduleStaffColor,
  scheduleStaffColorMap,
} from "@/lib/schedule";

export type SchedulePrintStaff = {
  id: string;
  username: string;
  displayName?: string | null;
};

export type SchedulePrintShift = {
  userId: string;
  dayIndex: number;
  startMin: number;
  endMin: number;
};

export type SchedulePrintDay = {
  dayIndex: number;
  status: "DRAFT" | "FINALIZED";
  excludedUserIds: string[];
};

export type ScheduleWeekPrintLabels = {
  title: string;
  storeLabel: string;
  weekLabel: string;
  personColumn: string;
  fromColumn: string;
  toColumn: string;
  durationColumn: string;
  /** Finalized day with no shifts. */
  noShifts: string;
  /** Day has no assigned shifts. */
  noSchedule: string;
  dayNames: string[];
  hoursUnit: string;
  minutesUnit: string;
  printHint: string;
};

export type ScheduleWeekPrintArgs = {
  weekStart: string;
  storeName: string;
  staff: SchedulePrintStaff[];
  shifts: SchedulePrintShift[];
  days: SchedulePrintDay[];
  labels: ScheduleWeekPrintLabels;
};

export type ScheduleStoreWeekSlice = {
  storeName: string;
  staff: SchedulePrintStaff[];
  shifts: SchedulePrintShift[];
  days: SchedulePrintDay[];
};

export type ScheduleMultiStoreWeekPrintArgs = {
  weekStart: string;
  stores: ScheduleStoreWeekSlice[];
  labels: ScheduleWeekPrintLabels;
};

/** Max store columns across one export page/row. */
export const SCHEDULE_EXPORT_STORES_PER_ROW = 3;

const BRAND = {
  ink: "#0a0a0a",
  paper: "#ffffff",
  muted: "#52525b",
  soft: "#f0fdf4",
  softAlt: "#ecfdf5",
  line: "#a7f3d0",
  primary: "#34d399",
  primaryDark: "#022c22",
  foreground: "#fafafa",
} as const;

const LOGO_SRC = "/landing/brand-mark.png?v=3";
const PNG_SCALE = 2;
const PNG_PAD = 16;
const PNG_HEADER_H = 52;
const PNG_LOGO_SIZE = 32;
const PNG_STORE_H = 28;
const PNG_DAY_PAD_Y = 6;
const PNG_SHIFT_LINE = 14;
const PNG_COL_GAP = 10;
const PNG_GROUP_GAP = 16;

let logoImage: HTMLImageElement | null = null;

function brandLogoUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}${LOGO_SRC}`;
  }
  return LOGO_SRC;
}

function resolveBrandLogo(): HTMLImageElement | null {
  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    return logoImage;
  }
  if (typeof document === "undefined") return null;
  const existing = document.querySelector('img[src*="brand-mark"]');
  if (
    existing instanceof HTMLImageElement &&
    existing.complete &&
    existing.naturalWidth > 0
  ) {
    logoImage = existing;
    return existing;
  }
  return null;
}

/** Warm the brand mark so PNG export can draw it without awaiting. */
export function preloadScheduleExportLogo(): void {
  if (typeof window === "undefined") return;
  const ready = resolveBrandLogo();
  if (ready) {
    logoImage = ready;
    return;
  }
  if (logoImage) return;
  const img = new Image();
  img.onload = () => {
    logoImage = img;
  };
  img.src = brandLogoUrl();
}

/** Wait briefly for the brand mark so the first picture export still includes it. */
function waitForBrandLogo(timeoutMs = 1200): Promise<HTMLImageElement | null> {
  const ready = resolveBrandLogo();
  if (ready) return Promise.resolve(ready);
  preloadScheduleExportLogo();
  if (typeof window === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const started = Date.now();
    const tick = () => {
      const logo = resolveBrandLogo();
      if (logo) {
        resolve(logo);
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        resolve(null);
        return;
      }
      window.setTimeout(tick, 40);
    };
    tick();
  });
}

const PRINT_CSS = `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      font-family: "Segoe UI", system-ui, sans-serif;
      color: ${BRAND.ink};
      background: ${BRAND.paper};
    }
    body {
      padding: 8px;
      font-size: 11px;
      line-height: 1.25;
    }
    .board-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 14px;
      margin: 0 0 10px;
      border-radius: 8px;
      background: ${BRAND.ink};
      color: #fff;
      border-bottom: 3px solid ${BRAND.primary};
    }
    .board-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .board-logo {
      width: 32px;
      height: 32px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .board-brand-text { min-width: 0; }
    .board-wordmark {
      margin: 0 0 2px;
      font-size: 0.95rem;
      font-weight: 600;
      letter-spacing: -0.02em;
      line-height: 1;
    }
    .board-wordmark .wm-expire { color: ${BRAND.foreground}; }
    .board-wordmark .wm-365 { color: ${BRAND.primary}; }
    .board-header .board-title {
      margin: 0;
      font-size: 0.95rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #fff;
    }
    .board-header .board-week {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 600;
      color: ${BRAND.primary};
      white-space: nowrap;
      flex-shrink: 0;
    }
    .board-footer {
      margin: 10px 0 0;
      padding-top: 6px;
      border-top: 1px solid ${BRAND.line};
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: -0.02em;
      text-align: right;
    }
    .board-footer .wm-expire { color: ${BRAND.ink}; }
    .board-footer .wm-365 { color: ${BRAND.primary}; }
    .board-group { margin: 0 0 12px; }
    .board-group:last-child { margin-bottom: 0; }
    .store-heads,
    .day-band {
      display: grid;
      gap: 0 8px;
      align-items: stretch;
    }
    .cols-1 { grid-template-columns: 1fr; }
    .cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .store-head {
      margin: 0;
      padding: 7px 8px;
      font-size: 0.82rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      text-align: center;
      color: ${BRAND.primaryDark};
      background: ${BRAND.softAlt};
      border: 1px solid ${BRAND.line};
      border-bottom: 2px solid ${BRAND.primary};
      border-radius: 8px 8px 0 0;
    }
    .day-band {
      border-left: 1px solid ${BRAND.line};
      border-right: 1px solid ${BRAND.line};
    }
    .day-band:last-child {
      border-bottom: 1px solid ${BRAND.line};
      border-radius: 0 0 8px 8px;
      overflow: hidden;
    }
    .day-band:nth-child(odd) .day-cell { background: ${BRAND.paper}; }
    .day-band:nth-child(even) .day-cell { background: ${BRAND.soft}; }
    .day-cell {
      min-width: 0;
      padding: 5px 8px;
      border-top: 1px solid ${BRAND.line};
      display: flex;
      flex-direction: column;
      gap: 3px;
      justify-content: flex-start;
    }
    .day-cell + .day-cell { border-left: 1px solid ${BRAND.line}; }
    .day-label {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: ${BRAND.muted};
    }
    .day-shifts {
      display: flex;
      flex-direction: column;
      gap: 1px;
      align-items: flex-end;
      text-align: right;
      min-height: 0.9rem;
    }
    .shift {
      font-size: 0.78rem;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    @media print {
      body { padding: 0; }
      .board-group,
      .day-band { break-inside: avoid; page-break-inside: avoid; }
    }
`;

/** Split stores into rows of up to `perRow` for side-by-side export. */
export function chunkScheduleExportStoreRows<T>(
  stores: T[],
  perRow: number = SCHEDULE_EXPORT_STORES_PER_ROW,
): T[][] {
  const size = Math.max(1, Math.floor(perRow));
  const rows: T[][] = [];
  for (let i = 0; i < stores.length; i += size) {
    rows.push(stores.slice(i, i + size));
  }
  return rows;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDateLabel(ymd: string): string {
  const d = parseYmd(ymd);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function formatDateShort(ymd: string): string {
  const d = parseYmd(ymd);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
}

function staffLabel(staff: SchedulePrintStaff): string {
  return staff.displayName?.trim() || staff.username;
}

function weekRangeLabel(weekStart: string): string {
  const weekEnd = addDaysYmd(weekStart, 6);
  return `${formatDateLabel(weekStart)} - ${formatDateLabel(weekEnd)}`;
}

function weekRangeShort(weekStart: string): string {
  return `${formatDateShort(weekStart)} - ${formatDateShort(addDaysYmd(weekStart, 6))}`;
}

type BoardShiftLine = {
  text: string;
  color: string;
};

type BoardDayCell = {
  label: string;
  shifts: BoardShiftLine[];
};

function buildStoreDayCells(
  weekStart: string,
  slice: ScheduleStoreWeekSlice,
  labels: ScheduleWeekPrintLabels,
  colorByUser: ReadonlyMap<string, string>,
): BoardDayCell[] {
  const staffById = new Map(slice.staff.map((s) => [s.id, s]));
  const dayByIndex = new Map(slice.days.map((d) => [d.dayIndex, d]));

  return labels.dayNames.map((dayName, dayIndex) => {
    const dateYmd = addDaysYmd(weekStart, dayIndex);
    const day = dayByIndex.get(dayIndex);
    const excluded = new Set(day?.excludedUserIds ?? []);
    const dayShifts = slice.shifts
      .filter(
        (s) =>
          s.dayIndex === dayIndex &&
          !excluded.has(s.userId) &&
          s.endMin > s.startMin,
      )
      .sort(
        (a, b) =>
          a.startMin - b.startMin || a.userId.localeCompare(b.userId),
      );

    return {
      label: `${formatDateShort(dateYmd)} ${dayName}`.toUpperCase(),
      shifts: dayShifts.map((shift) => {
        const person = staffById.get(shift.userId);
        const name = person ? staffLabel(person) : shift.userId;
        return {
          text: `${name} ${formatMinutesAsClock(shift.startMin)}-${formatMinutesAsClock(shift.endMin)}`,
          color: scheduleStaffColor(shift.userId, colorByUser),
        };
      }),
    };
  });
}

function colorMapForStores(stores: ScheduleStoreWeekSlice[]): Map<string, string> {
  return scheduleStaffColorMap(
    stores.flatMap((slice) => [
      ...slice.staff.map((person) => person.id),
      ...slice.shifts.map((shift) => shift.userId),
    ]),
  );
}

function buildAlignedGroupHtml(
  weekStart: string,
  group: ScheduleStoreWeekSlice[],
  labels: ScheduleWeekPrintLabels,
  colorByUser: ReadonlyMap<string, string>,
): string {
  const cols = Math.min(
    SCHEDULE_EXPORT_STORES_PER_ROW,
    Math.max(1, group.length),
  );
  const perStoreDays = group.map((slice) =>
    buildStoreDayCells(weekStart, slice, labels, colorByUser),
  );
  const heads = group
    .map(
      (slice) =>
        `<h2 class="store-head">${escapeHtml(slice.storeName || "-")}</h2>`,
    )
    .join("");

  const bands = labels.dayNames
    .map((_, dayIndex) => {
      const cells = group
        .map((_, storeIndex) => {
          const cell = perStoreDays[storeIndex]![dayIndex]!;
          const shiftsHtml = cell.shifts
            .map(
              (shift) =>
                `<div class="shift" style="color:${escapeHtml(shift.color)}">${escapeHtml(shift.text)}</div>`,
            )
            .join("");
          return `<div class="day-cell">
            <div class="day-label">${escapeHtml(cell.label)}</div>
            <div class="day-shifts">${shiftsHtml}</div>
          </div>`;
        })
        .join("");
      return `<div class="day-band cols-${cols}">${cells}</div>`;
    })
    .join("");

  return `<section class="board-group">
    <div class="store-heads cols-${cols}">${heads}</div>
    ${bands}
  </section>`;
}

function buildBoardBodyHtml(args: ScheduleMultiStoreWeekPrintArgs): {
  weekRange: string;
  bodyInnerHtml: string;
} {
  const { weekStart, stores, labels } = args;
  const weekRange = weekRangeLabel(weekStart);
  const weekShort = weekRangeShort(weekStart);
  const colorByUser = colorMapForStores(stores);
  const groups = chunkScheduleExportStoreRows(stores);
  const groupsHtml = groups
    .map((group) =>
      buildAlignedGroupHtml(weekStart, group, labels, colorByUser),
    )
    .join("");

  const logoSrc = escapeHtml(brandLogoUrl());
  const bodyInnerHtml = `
  <header class="board-header">
    <div class="board-brand">
      <img class="board-logo" src="${logoSrc}" alt="" width="32" height="32" />
      <div class="board-brand-text">
        <p class="board-wordmark"><span class="wm-expire">expire</span><span class="wm-365">365</span></p>
        <h1 class="board-title">${escapeHtml(labels.title)}</h1>
      </div>
    </div>
    <p class="board-week">${escapeHtml(weekShort)}</p>
  </header>
  ${groupsHtml}
  <footer class="board-footer"><span class="wm-expire">expire</span><span class="wm-365">365</span></footer>`;

  return { weekRange, bodyInnerHtml };
}

function wrapPrintHtml(
  title: string,
  weekRange: string,
  bodyInnerHtml: string,
  opts?: { landscape?: boolean },
): string {
  const pageStyle = opts?.landscape
    ? "@page { size: A4 landscape; margin: 6mm; }"
    : "@page { size: A4 portrait; margin: 8mm; }";
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)} - ${escapeHtml(weekRange)}</title>
  <style>${PRINT_CSS}
  ${pageStyle}
  </style>
</head>
<body>
${bodyInnerHtml}
</body>
</html>`;
}

/** Build printable HTML for one week of assigned shifts. */
export function buildScheduleWeekPrintHtml(args: ScheduleWeekPrintArgs): string {
  return buildScheduleMultiStoreWeekPrintHtml({
    weekStart: args.weekStart,
    stores: [
      {
        storeName: args.storeName,
        staff: args.staff,
        shifts: args.shifts,
        days: args.days,
      },
    ],
    labels: args.labels,
  });
}

/** One document with store columns and day rows aligned across stores. */
export function buildScheduleMultiStoreWeekPrintHtml(
  args: ScheduleMultiStoreWeekPrintArgs,
): string {
  const { weekRange, bodyInnerHtml } = buildBoardBodyHtml(args);
  return wrapPrintHtml(args.labels.title, weekRange, bodyInnerHtml, {
    landscape: args.stores.length > 1,
  });
}

function mountPrintIframe(html: string, widthPx: number): HTMLIFrameElement | null {
  if (typeof document === "undefined") return null;

  const existing = document.getElementById("schedule-week-print-frame");
  if (existing) existing.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "schedule-week-print-frame";
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "0";
  iframe.style.top = "0";
  iframe.style.width = `${widthPx}px`;
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  iframe.style.zIndex = "-1";
  document.body.appendChild(iframe);

  const frameDoc = iframe.contentWindow?.document;
  if (!frameDoc) {
    iframe.remove();
    return null;
  }

  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();
  return iframe;
}

function openPrintHtml(html: string): boolean {
  const iframe = mountPrintIframe(html, 0);
  if (!iframe) return false;

  const frameWindow = iframe.contentWindow;
  if (!frameWindow) {
    iframe.remove();
    return false;
  }

  const triggerPrint = () => {
    try {
      frameWindow.focus();
      frameWindow.print();
    } finally {
      window.setTimeout(() => {
        iframe.remove();
      }, 1000);
    }
  };

  // Give the brand mark a moment to paint in the print iframe.
  window.setTimeout(triggerPrint, 400);
  return true;
}

export function openScheduleWeekPrint(args: ScheduleWeekPrintArgs): boolean {
  return openPrintHtml(buildScheduleWeekPrintHtml(args));
}

export function openScheduleMultiStoreWeekPrint(
  args: ScheduleMultiStoreWeekPrintArgs,
): boolean {
  return openPrintHtml(buildScheduleMultiStoreWeekPrintHtml(args));
}

type StoreBoardExport = {
  storeName: string;
  days: BoardDayCell[];
};

function buildStoreBoardExports(
  args: ScheduleMultiStoreWeekPrintArgs,
): StoreBoardExport[] {
  const colorByUser = colorMapForStores(args.stores);
  return args.stores.map((slice) => ({
    storeName: slice.storeName,
    days: buildStoreDayCells(args.weekStart, slice, args.labels, colorByUser),
  }));
}

function measureDayBandHeight(cells: BoardDayCell[]): number {
  const maxLines = Math.max(1, ...cells.map((c) => c.shifts.length), 1);
  // Label line + shift lines
  return PNG_DAY_PAD_Y * 2 + 12 + maxLines * PNG_SHIFT_LINE;
}

function measureAlignedGroupHeight(group: StoreBoardExport[]): number {
  let y = PNG_STORE_H;
  const dayCount = group[0]?.days.length ?? 0;
  for (let dayIndex = 0; dayIndex < dayCount; dayIndex += 1) {
    const cells = group.map((store) => store.days[dayIndex]!);
    y += measureDayBandHeight(cells);
  }
  return y;
}

function measureBoardPngHeight(groups: StoreBoardExport[][]): number {
  let y = PNG_PAD + PNG_HEADER_H + 12;
  groups.forEach((group, index) => {
    y += measureAlignedGroupHeight(group);
    if (index < groups.length - 1) y += PNG_GROUP_GAP;
  });
  return y + PNG_PAD;
}

function ellipsize(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string {
  if (ctx.measureText(text).width <= maxW) return text;
  let draw = text;
  while (draw.length > 1 && ctx.measureText(`${draw}…`).width > maxW) {
    draw = draw.slice(0, -1);
  }
  return `${draw}…`;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawScheduleMultiStoreWeekPng(
  args: ScheduleMultiStoreWeekPrintArgs,
): HTMLCanvasElement {
  const { labels, stores, weekStart } = args;
  const weekShort = weekRangeShort(weekStart);
  const boards = buildStoreBoardExports(args);
  const groups = chunkScheduleExportStoreRows(boards);
  const colsHint = Math.min(
    SCHEDULE_EXPORT_STORES_PER_ROW,
    Math.max(1, stores.length),
  );
  // Landscape-ish width so up to 3 columns fit cleanly on one picture.
  const width = colsHint > 1 ? 1280 : 900;
  const height = measureBoardPngHeight(groups);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * PNG_SCALE);
  canvas.height = Math.ceil(height * PNG_SCALE);
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) throw new Error("no-2d-context");
  const ctx: CanvasRenderingContext2D = maybeCtx;

  ctx.scale(PNG_SCALE, PNG_SCALE);
  ctx.fillStyle = BRAND.paper;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = "middle";

  const contentLeft = PNG_PAD;
  const contentWidth = width - PNG_PAD * 2;
  let y = PNG_PAD;

  roundRect(ctx, contentLeft, y, contentWidth, PNG_HEADER_H, 8);
  ctx.fillStyle = BRAND.ink;
  ctx.fill();
  ctx.fillStyle = BRAND.primary;
  ctx.fillRect(contentLeft, y + PNG_HEADER_H - 3, contentWidth, 3);

  const logo = resolveBrandLogo();
  const logoX = contentLeft + 12;
  const logoY = y + (PNG_HEADER_H - PNG_LOGO_SIZE) / 2;
  if (logo) {
    ctx.drawImage(logo, logoX, logoY, PNG_LOGO_SIZE, PNG_LOGO_SIZE);
  }
  const wordX = logo ? logoX + PNG_LOGO_SIZE + 10 : logoX;
  const wordY = y + PNG_HEADER_H / 2 - 8;
  ctx.textAlign = "left";
  ctx.font = `600 16px system-ui, sans-serif`;
  ctx.fillStyle = BRAND.foreground;
  ctx.fillText("expire", wordX, wordY);
  const expireW = ctx.measureText("expire").width;
  ctx.fillStyle = BRAND.primary;
  ctx.fillText("365", wordX + expireW, wordY);

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 13px system-ui, sans-serif`;
  ctx.fillText(labels.title.toUpperCase(), wordX, wordY + 16);

  ctx.fillStyle = BRAND.primary;
  ctx.font = `600 14px system-ui, sans-serif`;
  ctx.textAlign = "right";
  ctx.fillText(weekShort, contentLeft + contentWidth - 12, y + PNG_HEADER_H / 2);
  y += PNG_HEADER_H + 12;

  groups.forEach((group, groupIndex) => {
    const cols = group.length;
    const gaps = Math.max(0, cols - 1) * PNG_COL_GAP;
    const columnWidth = Math.floor((contentWidth - gaps) / cols);
    const groupTop = y;
    const groupHeight = measureAlignedGroupHeight(group);

    // Outer card stroke
    ctx.strokeStyle = BRAND.line;
    ctx.lineWidth = 1;
    roundRect(ctx, contentLeft, groupTop, contentWidth, groupHeight, 8);
    ctx.stroke();

    // Store headers
    group.forEach((store, colIndex) => {
      const left = contentLeft + colIndex * (columnWidth + PNG_COL_GAP);
      ctx.fillStyle = BRAND.softAlt;
      ctx.fillRect(left, y, columnWidth, PNG_STORE_H);
      ctx.fillStyle = BRAND.primary;
      ctx.fillRect(left, y + PNG_STORE_H - 2, columnWidth, 2);
      ctx.fillStyle = BRAND.primaryDark;
      ctx.font = `700 12px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(
        ellipsize(ctx, (store.storeName || "-").toUpperCase(), columnWidth - 16),
        left + columnWidth / 2,
        y + PNG_STORE_H / 2,
      );
      if (colIndex > 0) {
        ctx.strokeStyle = BRAND.line;
        ctx.beginPath();
        ctx.moveTo(left - PNG_COL_GAP / 2, y);
        ctx.lineTo(left - PNG_COL_GAP / 2, y + groupHeight);
        ctx.stroke();
      }
    });
    y += PNG_STORE_H;

    const dayCount = group[0]?.days.length ?? 0;
    for (let dayIndex = 0; dayIndex < dayCount; dayIndex += 1) {
      const cells = group.map((store) => store.days[dayIndex]!);
      const bandH = measureDayBandHeight(cells);
      const bandTop = y;

      group.forEach((store, colIndex) => {
        const left = contentLeft + colIndex * (columnWidth + PNG_COL_GAP);
        const cell = store.days[dayIndex]!;
        ctx.fillStyle = dayIndex % 2 === 1 ? BRAND.soft : BRAND.paper;
        ctx.fillRect(left, bandTop, columnWidth, bandH);
        ctx.strokeStyle = BRAND.line;
        ctx.beginPath();
        ctx.moveTo(left, bandTop);
        ctx.lineTo(left + columnWidth, bandTop);
        ctx.stroke();

        ctx.fillStyle = BRAND.muted;
        ctx.font = `700 9px system-ui, sans-serif`;
        ctx.textAlign = "left";
        ctx.fillText(
          ellipsize(ctx, cell.label, columnWidth - 16),
          left + 8,
          bandTop + PNG_DAY_PAD_Y + 6,
        );

        ctx.font = `700 11px system-ui, sans-serif`;
        ctx.textAlign = "right";
        cell.shifts.forEach((shift, shiftIndex) => {
          ctx.fillStyle = shift.color;
          ctx.fillText(
            ellipsize(ctx, shift.text, columnWidth - 16),
            left + columnWidth - 8,
            bandTop + PNG_DAY_PAD_Y + 6 + 12 + shiftIndex * PNG_SHIFT_LINE,
          );
        });
      });

      y += bandH;
    }

    if (groupIndex < groups.length - 1) y += PNG_GROUP_GAP;
  });

  return canvas;
}

function drawScheduleWeekPng(args: ScheduleWeekPrintArgs): HTMLCanvasElement {
  return drawScheduleMultiStoreWeekPng({
    weekStart: args.weekStart,
    stores: [
      {
        storeName: args.storeName,
        staff: args.staff,
        shifts: args.shifts,
        days: args.days,
      },
    ],
    labels: args.labels,
  });
}

function canvasToPngBlobSync(canvas: HTMLCanvasElement): Blob {
  const dataUrl = canvas.toDataURL("image/png");
  const comma = dataUrl.indexOf(",");
  if (comma < 0) throw new Error("toDataURL-failed");
  const binary = atob(dataUrl.slice(comma + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: "image/png" });
}

function uniquePngFilename(weekStart: string): string {
  const now = new Date();
  const stamp = [
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join("");
  return `schedule-${weekStart}-${stamp}.png`;
}

export type SchedulePngDeliverResult =
  | { status: "saved" }
  | { status: "preview"; url: string; filename: string }
  | { status: "failed" };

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

function deliverPngBlob(blob: Blob, filename: string): SchedulePngDeliverResult {
  if (pictureSaveStatus(readIosSaveTarget(), true) === "preview") {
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

export async function downloadScheduleWeekPng(
  args: ScheduleWeekPrintArgs,
): Promise<SchedulePngDeliverResult> {
  if (typeof document === "undefined") return { status: "failed" };

  try {
    await waitForBrandLogo();
    const canvas = drawScheduleWeekPng(args);
    const blob = canvasToPngBlobSync(canvas);
    return deliverPngBlob(blob, uniquePngFilename(args.weekStart));
  } catch {
    return { status: "failed" };
  }
}

export async function downloadScheduleMultiStoreWeekPng(
  args: ScheduleMultiStoreWeekPrintArgs,
): Promise<SchedulePngDeliverResult> {
  if (typeof document === "undefined") return { status: "failed" };
  if (args.stores.length === 0) return { status: "failed" };

  try {
    await waitForBrandLogo();
    const canvas = drawScheduleMultiStoreWeekPng(args);
    const blob = canvasToPngBlobSync(canvas);
    return deliverPngBlob(blob, uniquePngFilename(args.weekStart));
  } catch {
    return { status: "failed" };
  }
}
