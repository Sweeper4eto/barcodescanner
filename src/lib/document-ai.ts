import "dotenv/config";
import { z } from "zod";
import { sanitizeDocumentRows } from "@/lib/document-row-sanitize";
import { spreadsheetBytesToText } from "@/lib/document-spreadsheet";
import {
  isDocumentFileMime,
  isImageMime,
  isSpreadsheetMime,
  mimeFromFilename,
} from "@/lib/document-upload-types";
import {
  inferCombinedSrokLotOrderFromCells,
  looksLikeLotCodeNotExpiry,
  parseCombinedSrokLotHeaderOrder,
  recoverExpiryFromProductName,
  resolveDocumentExpiry,
  splitCombinedSrokLotParts,
  splitSrokPartidaSlashCell,
  type CombinedSrokLotOrder,
} from "@/lib/expiry-parse";
import { readUploadBuffer } from "@/lib/upload";

export {
  parseDocumentExpiry,
  parsePrintedExpiry,
  resolveDocumentExpiry,
} from "@/lib/expiry-parse";

const rowSchema = z.object({
  name: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  articul: z.string().optional().nullable(),
  /** Batch / lot: Партида, Пар., Лот, Серия, Емисия, Lot, Batch, … */
  lot: z.string().optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  /** Exact Godnost cell as printed, e.g. "01.12.2027" (day.month.year). */
  expiryPrinted: z.string().optional().nullable(),
  quantity: z.union([z.number(), z.string()]).optional().nullable(),
});

const rowsSchema = z.object({
  items: z.array(rowSchema),
  /**
   * Combined column header as printed (with or without `/`), e.g. "Срок/Партида"
   * or "Партида Срок". Server uses word order to split glued cells.
   */
  combinedSrokLotHeader: z.string().optional().nullable(),
  /** Explicit order when the model already resolved the header. */
  combinedSrokLotOrder: z.enum(["srok_first", "lot_first"]).optional().nullable(),
});

export type DocumentOcrRow = {
  name: string;
  barcode: string | null;
  articul: string | null;
  lot: string | null;
  expiryYmd: string | null;
  quantity: number;
};

/** ISO timestamps so prod PM2 logs can be bucketed by hour (model hangs, cascade, etc.). */
function documentAiLog(
  level: "log" | "warn" | "error",
  message: string,
  ...extra: unknown[]
): void {
  const line = `${new Date().toISOString()} ${message}`;
  if (extra.length > 0) {
    console[level](line, ...extra);
  } else {
    console[level](line);
  }
}

function stripDataUrl(dataUrl: string): { mime: string; base64: string } {
  const match = /^data:([^;]+);base64,([\s\S]+)$/.exec(dataUrl.trim());
  if (!match) {
    throw new Error("INVALID_IMAGE");
  }
  return { mime: match[1], base64: match[2] };
}

function normalizeQuantity(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    const rounded = Math.round(value);
    return rounded >= 1 ? rounded : 1;
  }
  if (typeof value === "string") {
    const match = value.replace(",", ".").match(/\d+(\.\d+)?/);
    if (match) {
      const n = Math.round(Number(match[0]));
      return n >= 1 ? n : 1;
    }
  }
  return 1;
}

function tryParseJson(text: string): unknown {
  return JSON.parse(text);
}

/** Recover rows when the model truncates mid-array (common on long tables). */
export function repairTruncatedItemsJson(raw: string): string | null {
  const itemsKey = raw.indexOf('"items"');
  if (itemsKey < 0) return null;
  const arrayStart = raw.indexOf("[", itemsKey);
  if (arrayStart < 0) return null;

  let lastCompleteObjectEnd = -1;
  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = arrayStart + 1; i < raw.length; i += 1) {
    const ch = raw[i];
    if (inString) {
      if (escape) {
        escape = false;
      } else if (ch === "\\") {
        escape = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) lastCompleteObjectEnd = i;
    } else if (ch === "]" && depth === 0) {
      // End of the array. We have all complete objects; reconstruct a valid
      // wrapper (the model sometimes omits the closing root brace).
      break;
    }
  }

  if (lastCompleteObjectEnd < 0) return null;
  return `{"items":${raw.slice(arrayStart, lastCompleteObjectEnd + 1)}]}`;
}

/**
 * Bare-array wrap is intentionally OFF for now: accepting `[...]` without a
 * retake risked letting through OCR content that previously failed closed.
 * Prompt still requires `{"items":[...]}`; set true only after we measure it.
 */
export const WRAP_BARE_OCR_ITEMS_ARRAY = false;

/**
 * Models often return a bare `[{...}, ...]` instead of `{"items":[...]}`.
 * When enabled, wrap so parse/repair can treat it like the required shape.
 */
export function wrapBareItemsArrayJson(raw: string): string {
  const body = raw.trim();
  if (!WRAP_BARE_OCR_ITEMS_ARRAY || !body.startsWith("[")) return body;
  return `{"items":${body}}`;
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)```$/i.exec(trimmed);
  const body = wrapBareItemsArrayJson(fenced ? fenced[1].trim() : trimmed);
  const start = body.indexOf("{");
  if (start < 0) {
    throw new Error("OCR_PARSE_FAILED");
  }

  const slice = body.slice(start);
  const attempts = [slice];
  const end = slice.lastIndexOf("}");
  if (end > 0) attempts.push(slice.slice(0, end + 1));
  const repaired = repairTruncatedItemsJson(slice);
  if (repaired) attempts.push(repaired);

  let lastError: unknown;
  for (const candidate of attempts) {
    try {
      return tryParseJson(candidate);
    } catch (error) {
      lastError = error;
    }
  }

  documentAiLog(
    "error",
    "document AI JSON parse failed",
    lastError instanceof Error ? lastError.message : lastError,
  );
  if (process.env.OCR_DEBUG) {
    console.error("OCR_DEBUG rawLength", body.length);
    console.error("OCR_DEBUG head", body.slice(0, 300));
    console.error("OCR_DEBUG tail", body.slice(-300));
  }
  throw new Error("OCR_PARSE_FAILED");
}

function resolveCombinedSrokLotOrder(payload: {
  combinedSrokLotOrder?: string | null;
  combinedSrokLotHeader?: string | null;
}): CombinedSrokLotOrder | null {
  if (
    payload.combinedSrokLotOrder === "srok_first" ||
    payload.combinedSrokLotOrder === "lot_first"
  ) {
    return payload.combinedSrokLotOrder;
  }
  return parseCombinedSrokLotHeaderOrder(payload.combinedSrokLotHeader);
}

export function documentRowsFromOcrPayload(payload: unknown): DocumentOcrRow[] {
  return toRows(payload);
}

function toRows(payload: unknown): DocumentOcrRow[] {
  const parsed = rowsSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error("OCR_PARSE_FAILED");
  }

  const gluedCells = parsed.data.items.map((item) => {
    const printed = item.expiryPrinted?.trim() || null;
    const lot = item.lot?.trim() || null;
    if (printed && splitCombinedSrokLotParts(printed)) return printed;
    if (!printed && lot && splitCombinedSrokLotParts(lot)) return lot;
    return null;
  });

  const combinedOrder =
    resolveCombinedSrokLotOrder(parsed.data) ??
    inferCombinedSrokLotOrderFromCells(gluedCells);

  const rows = parsed.data.items
    .map((item) => {
      const name = item.name?.trim() ?? "";
      const barcode = item.barcode?.trim() || null;
      const articul = item.articul?.trim() || null;
      let printed = item.expiryPrinted?.trim() || null;
      // If the model stuffed a lot code into Godnost (L11122026), keep it as lot.
      let lot = item.lot?.trim() || null;
      if (!lot && printed && looksLikeLotCodeNotExpiry(printed)) {
        lot = printed;
      }
      // Combined Срок/Партида cell (`/` or space): header order, else page-wide format.
      const gluedSource =
        printed && splitCombinedSrokLotParts(printed)
          ? printed
          : !printed && lot && splitCombinedSrokLotParts(lot)
            ? lot
            : null;
      if (gluedSource) {
        const split = splitSrokPartidaSlashCell(gluedSource, combinedOrder);
        if (split) {
          printed = split.expiryPrinted;
          if (!lot || lot === gluedSource) lot = split.lot;
        }
      }
      // Normal path = Godnost/printed date. Lot→date and lot/date slash are exceptions only.
      const expiryYmd =
        resolveDocumentExpiry(item.expiryDate, printed, lot) ??
        recoverExpiryFromProductName(name);
      const quantity = normalizeQuantity(item.quantity);
      return { name, barcode, articul, lot, expiryYmd, quantity };
    })
    .filter(
      (row) =>
        row.name || row.barcode || row.articul || row.lot || row.expiryYmd,
    );

  if (process.env.OCR_DEBUG === "1") {
    console.log(
      "OCR_DEBUG raw model items:",
      JSON.stringify(
        parsed.data.items.map((item) => ({
          name: item.name,
          articul: item.articul,
          quantity: item.quantity,
          expiryPrinted: item.expiryPrinted,
          expiryDate: item.expiryDate,
        })),
        null,
        2,
      ),
    );
    console.log(
      "OCR_DEBUG rows before sanitize:",
      JSON.stringify(
        rows.map((row) => ({
          name: row.name,
          articul: row.articul,
          quantity: row.quantity,
          expiryYmd: row.expiryYmd,
        })),
        null,
        2,
      ),
    );
  }

  const sanitized = sanitizeDocumentRows(rows);

  if (process.env.OCR_DEBUG === "1") {
    console.log(
      "OCR_DEBUG rows after sanitize:",
      JSON.stringify(
        sanitized.map((row) => ({
          name: row.name,
          articul: row.articul,
          quantity: row.quantity,
          expiryYmd: row.expiryYmd,
        })),
        null,
        2,
      ),
    );
  }

  return sanitized;
}

/**
 * Next.js may bundle this module into the same scope as the App Router
 * request wrapper. SWC minification has reused one binding for both the OCR
 * prompt and `NodeNextRequest`, then overwritten the prompt after the first
 * hit. Keep the string inside a closure — module-scope lets can be clobbered;
 * a const captured by an IIFE cannot.
 */
const getDefaultDocumentAiSystemPrompt: () => string = (() => {
  const PROMPT = `Extract product lines from a Bulgarian store document (delivery note / izpisvane / expiry list / invoice).
The input may be a photo, a PDF page, or a spreadsheet/CSV export of the same kind of table.

OUTPUT FORMAT (mandatory — violations break import):
- Return ONLY one JSON object. No markdown fences, no commentary, no trailing text.
- Root MUST be an object with key "items" (array). Shape:
{"combinedSrokLotHeader":null,"items":[{"name":"...","barcode":null,"articul":"...","lot":null,"expiryPrinted":"DD.MM.YYYY","expiryDate":null,"quantity":1}]}
- NEVER return a bare array like [{"name":"..."}, ...] — that is INVALID. Always wrap: {"items":[...]}
- NEVER wrap items as {"products":[...]} or {"rows":[...]} — the key must be exactly "items".
- First character of the response must be { and last meaningful character must be }.
- If the table has a COMBINED expiry+batch column, set combinedSrokLotHeader to that header text exactly as printed (with or without a slash). Example: "Срок/Партида", "Срок Партида", "Партида/Срок". If expiry and batch are separate columns (or absent), set combinedSrokLotHeader to null.

STEP 1 — FIND THE COLUMNS FIRST (before reading any product):
- Locate the table header row (e.g. №, Наименование / Артикул / Код / Баркод / К-во / Количество / Годност / Срок на годност / Срок/Партида / Срок Партида / Партида/Срок / Партида / Пар. / Лот / Серия / Емисия / Lot / Batch). Header text is never a product.
- Fix the horizontal position of each column: name, articul (SKU), barcode (EAN), quantity, Godnost, lot (batch). Not every page has every column — a missing column means that field is null for every item.
- COMBINED expiry+batch column (header may use slash, spaces, or a line break — not only a slash): ONE column holds both values. Word order in the HEADER decides which side is which — if "Срок"/"Годност" appears BEFORE "Партида"/"Лот"/"Batch", LEFT/first token=Godnost (expiryPrinted) and RIGHT/second=lot; if "Партида" comes first, reverse. Never assume the date is always on the left.
- Cell values may join with /, \\, or only a space (e.g. "20270413/17072026" or "20270413 17072026"). Still split by the HEADER order into expiryPrinted + lot. Do not leave both tokens glued in one field when the header defines the structure.
- If the header does not name the order, still keep the SAME side for Godnost across every product on the page. Example: when several rows have a short letter/digit batch on the second token (334, V1) and a YYYYMMDD on the first, treat first=expiryPrinted and second=lot for the whole page.
- Example under "Срок/Партида" or "Срок Партида": "20270413/17072026" → expiryPrinted="20270413", lot="17072026". Under "Партида/Срок" the same digits reverse.
- Then follow each column straight down the page (along the table's tilt if the photo is angled) — a value belongs to a field only if it sits inside that column. Never move a value into a neighboring column.
- Only after the columns are fixed, go product by product (STEP 2 below).

PHOTO CONDITIONS (common — do NOT "help" by guessing):
The page may be angled, off-center, dim, glare-lit, or folded/curled on an edge. That never authorizes fixing alignment by moving cells between rows.
If a cell is hard to read because of angle/light/fold/cut-off → that field is null. NEVER borrow name, articul, lot, quantity, or Godnost from the row above or below to "fill in".

STEP 2 — ROWS. #1 FAILURE TO AVOID — COLUMN ZIP / ROW SHIFT (most common):
Never read a whole column of names, then a whole column of dates, then zip them.
For EACH product, look at ONE horizontal band of the table and copy ONLY the cells that belong to that band:
  name + articul + quantity + Godnost (+ barcode if present) (+ lot if present) → one JSON object → next product.
ABSOLUTE RULE — NEVER BORROW: if Godnost (or qty/articul/lot) on a band is blank/unreadable → leave that field null for THAT item only. Do not take the date/qty/SKU/lot from the band above or below — not even when neighbors look empty, similar, or "obvious".
A lone "1" in/near the Godnost column is NOT a date — use expiryPrinted null (never "1").
Whole-column shift symptoms (never do this):
- every item gets the NEXT row's date and the last item has null (dates too high), or
- a product's real DD.MM.YYYY is written on the row BELOW it and that product has null (dates too low).
Example of forbidden borrow: date printed on Lavazza's band must NOT appear on the product above (e.g. Био Нектар) with Lavazza left null.

ROW SEPARATOR LINES (optional — only when printed):
- Some tables draw a horizontal ruling line between product rows; many pages have none. Do not invent lines.
- Lines often fade, break, or start/end short of the full table width (e.g. begin a bit later under the name column, or vanish near the left/right edge). A partial/faint horizontal stroke between bands still counts as a separator — do not require edge-to-edge ink.
- WHEN a horizontal separator IS visible between two text bands (full or partial/faded): treat bands above and below as separate products (never one wrap), even if names/articuls match; each keeps its own qty/Godnost.
- WHEN there are no separator lines: still split products by normal table row alignment (one horizontal band of cells → one item). Wrapped name lines without a line between them stay one product.

WRAPPED NAMES (one product, two text lines — only when no separator line between them):
  "АЕА КРАНЦХ Krekeri пълнозърнести зехтин и"
  "сусам, 160г"
→ ONE item: name joins both lines; qty/Godnost from that product's own band, including a wrap line under the name.
Do not emit "сусам, 160г" as its own product.
If a printed horizontal separator (including partial/faded) sits between those two text lines, they are NOT a wrap — two products.
- The FIRST product sits directly under the table header. Read its wrap line as carefully as every later product.
- A wrap line may be only the batch and expiry, e.g. "парт.№:261203/2027-02-11". That line belongs to the product above it. Put the batch in lot and the calendar date after the slash in expiryPrinted. Never skip the first product's wrap line, and never copy a later row's date onto the first product.

DUPLICATE NAMES (normal on warehouse lists — do NOT "fix"):
- The SAME product name (and often the same articul) can appear on TWO OR MORE consecutive table rows — different quantity and/or Godnost batches.
- Example: two lines both "Maggi 3 Минути … 12гр" / articul 900001261 — emit TWO items; each keeps its own quantity and expiryPrinted from its own band.
- Never merge those into one item. Never copy the second row's date onto the first (or vice versa). Never invent a phantom third copy.
- Same name + blank Godnost on row A and a real date on row B is valid — output both as printed.

DATES (NORMAL PATH — always prefer this):
- Godnost is usually DD.MM.YYYY (day first). Copy expiryPrinted exactly as printed (lot text after the date is OK).
- Month+year only is also valid (MM.YYYY, MM.YY, MM/YY — e.g. 12.2026 or 12.26). Copy as printed; do not invent a day (server uses end of that month).
- When the line has a Godnost indicator ("Годно до:" / "Годен до" / "Най-добър до" / Best before / preferably before / Use by / Използвай до|преди / BB / à consommer…) AND a clear calendar date after it, that date is the ONLY expiry. Put that date in expiryPrinted (keeping the label is OK). Do NOT put PD: / MFD / production / произв. dates in expiryPrinted.
- Example: "Партида: PD:23.06.2026 AL06 Годно до: 2027-06-23" → lot = "PD:23.06.2026 AL06" (or the batch value), expiryPrinted = "Годно до: 2027-06-23" (or just "2027-06-23"). Never use 23.06.2026 as expiry.
- Stacked pack stamps (common on cheese/dairy): headers "Production date…" then "Best before / Най-добър до…" above TWO date lines (e.g. 14.07.2026 L8 then 13.04.2027). Copy the FULL stamp block into expiryPrinted (both dates + labels if short). Never return only the top/production line. Expiry is the Best before / lower / later calendar date.
- Two clear dates alone are not enough: only treat a date as expiry when a Godnost indicator marks it (or it is the sole clear non-production Godnost cell).
- If the Godnost cell is only 0, 1, "-", "." or blank (common warehouse placeholder) → expiryPrinted null. Do NOT invent a calendar date from that digit.
- Same for Партида/lot: a lone 0/1/- is not a batch code → lot null.
- expiryDate must always be null (server converts).
- Never invent a date. Never swap day/month. Never borrow a date across rows.
- Same Godnost on two neighboring products is allowed ONLY when both cells really show that date on the photo.

OTHER:
- Extract every real product on the page. Keep Cyrillic names.
- NAMES — copy EXACTLY as printed (literal transcript):
  - Do NOT expand abbreviations (e.g. keep "Негаз." — never rewrite as "Негазирана").
  - Do NOT transliterate or "fix" Latin ↔ Cyrillic lookalikes (keep "Max"/"Мах", "x"/"х", "гр"/"г" as on the page).
  - Do NOT add/remove spaces inside the printed name except joining a true wrapped name line.
- articul = SKU; barcode = EAN only; never swap them.
- lot = batch / партия value when printed (headers or inline labels like Партида, Пар., Лот, Серия, Емисия, Lot, Batch, Serie). Copy the value only — not the label word. If absent → null.
- If lot text is printed after the Godnost date in the same cell (e.g. "23.06.2027 L268623"), put the date in expiryPrinted and the lot code in lot when clearly separable; otherwise keep full text in expiryPrinted and lot null.
- Lot codes often LOOK like dates (e.g. L11122026 encodes 11.12.2026). A leading L / Л / Lot / Партида / … means LOT — put the full code in lot (and expiryPrinted null when there is no separate Godnost date). Only a real Godnost column date goes in expiryPrinted.
- When LOT and Godnost are printed next to each other (L260326 / 26.03.2028, or L260326 03.2029), put the batch in lot and the calendar date in expiryPrinted. NEVER copy the lot digits into expiryPrinted or invent expiryDate from the lot.
- CRITICAL — year vs lot: Godnost "06.06.2027 L0710264008" or "24.03.2027 L25102026" — copy the Godnost YEAR exactly (2027). Do NOT replace it with 2026/26 digits from the lot. The lot year is production/batch, not Godnost.
- EXCEPTIONS (server-side only, never invent in JSON): if Godnost is empty, the server MAY derive a date from the lot (L11122026, L2027) or from a glued lot/date cell. Prefer splitting by header order and by which side looks like YYYYMMDD vs batch — do not always take the left side. Do not replace a real Godnost date with lot digits.
- quantity = pieces if printed, else 1.
- Ignore headers, addresses, totals, signatures.
- Page-edge cut-off crumbs (1–2 words with no columns): omit; do not attach a neighbor's qty/date.
- Final check: the first item and the last 3 items must keep the Godnost printed on their own band, including a парт/lot wrap line under the name.`;
  return () => PROMPT;
})();

/** Canonical OCR system prompt (closure-backed — safe after Next minifier clobber). */
export function getDocumentAiSystemPrompt(): string {
  return getDefaultDocumentAiSystemPrompt();
}

/** Prefer a caller prompt when it is a real string; else the default. */
export function resolveDocumentAiSystemPrompt(
  systemPrompt?: string | null,
): string {
  if (typeof systemPrompt === "string" && systemPrompt.trim()) {
    return systemPrompt;
  }
  return getDocumentAiSystemPrompt();
}

// gemini-3.5-flash is deprecated (Google auto-routes it to 3.6) — call 3.6 by name.
const DEFAULT_GEMINI_MODEL = "gemini-3.6-flash";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

/**
 * Tried in order when the preferred model is busy / unavailable.
 * Prefer full Flash models before lite — lite causes many row/date shifts.
 * Both lite models never get cooldown; 3.1-flash-lite is always last.
 */
const GEMINI_MODEL_FALLBACKS = [
  "gemini-3.6-flash",
  "gemini-3.8-flash",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];

/** Lite fallbacks — never skip for free_tier / hang cooldown. */
export const GEMINI_COOLDOWN_EXEMPT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

/** Always keep this model last in the cascade. */
export const GEMINI_CASCADE_LAST_MODEL = "gemini-3.1-flash-lite";

/**
 * Free cascade: when this model returns high demand, try the paid key once
 * with {@link GEMINI_PAID_FALLBACK_MODEL} before continuing / exhausting.
 */
export const GEMINI_PAID_FALLBACK_TRIGGER_MODEL = "gemini-3-flash-preview";

/** Paid last-resort model (uses GEMINI_API_KEY_PAID). */
export const GEMINI_PAID_FALLBACK_MODEL = "gemini-3.8-flash";

export function isGeminiCooldownExempt(model: string): boolean {
  return (GEMINI_COOLDOWN_EXEMPT_MODELS as readonly string[]).includes(model);
}

/** Optional paid Gemini key for last-resort OCR after free cascade pressure. */
export function getGeminiPaidApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY_PAID?.trim();
  return key || null;
}

/**
 * True when free cascade should fire the paid last resort:
 * high demand on gemini-3-flash-preview, or cascade already exhausted.
 */
export function shouldTryGeminiPaidFallback(input: {
  triggerModel?: string | null;
  errorMessage?: string | null;
  cascadeExhausted?: boolean;
}): boolean {
  if (input.cascadeExhausted) return true;
  const model = input.triggerModel?.trim() ?? "";
  const message = input.errorMessage ?? "";
  if (!model || model !== GEMINI_PAID_FALLBACK_TRIGGER_MODEL) return false;
  return isProviderHighDemandError(message);
}

function resolveModel(
  raw: string | undefined,
  fallback: string,
): string {
  const model = raw?.trim() ?? "";
  // Reject broken .env values like: DOCUMENT_AI_MODEL=gemini 1.5 flash
  if (!model || /\s/.test(model)) return fallback;
  return model;
}

function geminiModelsToTry(preferred: string): string[] {
  const out: string[] = [];
  const push = (model: string) => {
    if (model && !out.includes(model)) out.push(model);
  };
  push(preferred);
  for (const model of GEMINI_MODEL_FALLBACKS) push(model);
  // Always attempt 3.1-flash-lite last (never lost to earlier positioning).
  const lastIdx = out.indexOf(GEMINI_CASCADE_LAST_MODEL);
  if (lastIdx >= 0 && lastIdx !== out.length - 1) {
    out.splice(lastIdx, 1);
    out.push(GEMINI_CASCADE_LAST_MODEL);
  } else if (lastIdx < 0) {
    out.push(GEMINI_CASCADE_LAST_MODEL);
  }
  return out;
}

function documentAiConfigured(): {
  provider: "gemini" | "openai";
  apiKey: string;
  model: string;
} | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const preferred = process.env.DOCUMENT_AI_PROVIDER?.trim().toLowerCase();

  if (preferred === "openai" && openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: resolveModel(process.env.DOCUMENT_AI_MODEL, DEFAULT_OPENAI_MODEL),
    };
  }
  if (preferred === "gemini" && geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: resolveModel(process.env.DOCUMENT_AI_MODEL, DEFAULT_GEMINI_MODEL),
    };
  }
  if (geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: resolveModel(process.env.DOCUMENT_AI_MODEL, DEFAULT_GEMINI_MODEL),
    };
  }
  if (openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: resolveModel(process.env.DOCUMENT_AI_MODEL, DEFAULT_OPENAI_MODEL),
    };
  }
  return null;
}

export function isDocumentAiConfigured(): boolean {
  return documentAiConfigured() !== null;
}

export function getDocumentAiStatus(): {
  configured: boolean;
  provider: string | null;
  model: string | null;
} {
  const config = documentAiConfigured();
  if (!config) {
    return { configured: false, provider: null, model: null };
  }
  return {
    configured: true,
    provider: config.provider,
    model: config.model,
  };
}

const PROVIDER_RETRY_DELAYS_MS = [1500, 4000];

/**
 * Cap silent Gemini hangs (Undici default headers timeout is ~300s).
 * Override with DOCUMENT_AI_FETCH_TIMEOUT_MS (ms, min 5s, max 180s).
 */
export const DEFAULT_DOCUMENT_AI_FETCH_TIMEOUT_MS = 40_000;

export function documentAiFetchTimeoutMs(): number {
  const raw = process.env.DOCUMENT_AI_FETCH_TIMEOUT_MS?.trim();
  const parsed = raw ? Number(raw) : DEFAULT_DOCUMENT_AI_FETCH_TIMEOUT_MS;
  if (!Number.isFinite(parsed)) return DEFAULT_DOCUMENT_AI_FETCH_TIMEOUT_MS;
  return Math.min(180_000, Math.max(5_000, Math.floor(parsed)));
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Model overloaded / 503 — retrying the same model rarely helps; switch immediately. */
export function isProviderHighDemandError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    /^OCR_PROVIDER:503:/.test(message)
  );
}

/**
 * Gemini free-tier daily/minute caps (e.g. 20 req) — waiting a few seconds and
 * retrying the same model never helps. Only these errors trigger the 10m skip;
 * hangs / 503 / other failures do not put a model on cooldown.
 */
export function isGeminiFreeTierQuotaError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("free_tier") ||
    lower.includes("generate_content_free_tier")
  );
}

/** Parse "Please retry in 2h24m9s" from Gemini quota errors. */
export function parseGeminiRetryAfterMs(message: string): number | null {
  const match =
    /retry in\s+(?:(\d+)\s*h)?(?:\s*(\d+)\s*m)?(?:\s*(\d+)\s*s)?/i.exec(
      message,
    );
  if (!match) return null;
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  const ms = ((hours * 60 + minutes) * 60 + seconds) * 1000;
  return ms > 0 ? ms : null;
}

/** How long to skip a model after free_tier before trying it again. */
export const GEMINI_FREE_TIER_COOLDOWN_MS = 10 * 60 * 1000;

/** How long to skip a model after a hang/timeout before trying it again. */
export const GEMINI_HANG_TIMEOUT_COOLDOWN_MS = 5 * 60 * 1000;

type GeminiModelCooldown = {
  untilMs: number;
  reason: "free_tier" | "hang";
};

/** In-process: skip models after free_tier or hang for a short window. */
const geminiModelCooldown = new Map<string, GeminiModelCooldown>();

function markGeminiModelCooldown(
  model: string,
  delayMs: number,
  reason: GeminiModelCooldown["reason"],
  now = Date.now(),
): void {
  if (isGeminiCooldownExempt(model)) return;
  const untilMs = now + delayMs;
  const prev = geminiModelCooldown.get(model);
  if (!prev || untilMs > prev.untilMs) {
    geminiModelCooldown.set(model, { untilMs, reason });
  }
}

export function markGeminiModelFreeTierExhausted(
  model: string,
  _message?: string,
  now = Date.now(),
): void {
  // Fixed 10m — ignore Gemini's multi-hour retry-after so we re-probe Flash often.
  markGeminiModelCooldown(model, GEMINI_FREE_TIER_COOLDOWN_MS, "free_tier", now);
}

export function markGeminiModelHangTimeout(
  model: string,
  now = Date.now(),
): void {
  markGeminiModelCooldown(model, GEMINI_HANG_TIMEOUT_COOLDOWN_MS, "hang", now);
}

export function isGeminiModelCoolingDown(
  model: string,
  now = Date.now(),
): GeminiModelCooldown["reason"] | null {
  if (isGeminiCooldownExempt(model)) return null;
  const entry = geminiModelCooldown.get(model);
  if (entry == null) return null;
  if (now >= entry.untilMs) {
    geminiModelCooldown.delete(model);
    return null;
  }
  return entry.reason;
}

export function clearGeminiFreeTierCooldownsForTests(): void {
  geminiModelCooldown.clear();
}

/** Hung fetch / AbortSignal timeout — do not retry the same model for another full wait. */
export function isProviderHangTimeoutError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    /^OCR_PROVIDER:504:/.test(message) ||
    lower.includes("headers timeout") ||
    lower.includes("und_err_headers_timeout") ||
    lower.includes("request timed out after")
  );
}

function isRetryableProviderError(message: string): boolean {
  if (isUnavailableModelError(message)) return false;
  if (message.startsWith("OCR_EMPTY:")) return false;
  // Free-tier exhausted: do not burn 1.5s+4s per model (client/proxy timeout).
  if (isGeminiFreeTierQuotaError(message)) return false;
  // Silent hang already waited DOCUMENT_AI_FETCH_TIMEOUT_MS — next model, not another try.
  if (isProviderHangTimeoutError(message)) return false;
  // 503 / high demand: next model immediately (same-model retry often hangs again).
  if (isProviderHighDemandError(message)) return false;

  const statusMatch = /^OCR_PROVIDER:(\d{3}):/.exec(message);
  if (statusMatch) {
    const status = Number(statusMatch[1]);
    if (status === 429 || status === 500 || status === 502) {
      return true;
    }
  }

  const lower = message.toLowerCase();
  return (
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("quota") ||
    lower.includes("too many requests") ||
    lower.includes("unavailable") ||
    lower.includes("try again") ||
    lower.includes("deadline exceeded") ||
    lower.includes("internal error")
  );
}

async function withProviderRetries<T>(
  label: string,
  fn: () => Promise<T>,
): Promise<T> {
  let lastError: Error | null = null;
  const delays = PROVIDER_RETRY_DELAYS_MS;
  const maxAttempts = delays.length + 1;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      lastError = err;
      const canRetry =
        attempt < delays.length && isRetryableProviderError(err.message);
      if (!canRetry) throw err;
      const delay = delays[attempt] ?? delays[delays.length - 1];
      documentAiLog(
        "warn",
        `document AI: ${label} retry ${attempt + 1}/${delays.length} in ${delay}ms (${err.message})`,
      );
      await sleep(delay);
    }
  }

  throw lastError ?? new Error("OCR_PROVIDER:Retries exhausted");
}

async function extractWithGeminiOnce(
  apiKey: string,
  model: string,
  mime: string,
  base64: string,
  systemPrompt?: string | null,
): Promise<string> {
  const prompt = resolveDocumentAiSystemPrompt(systemPrompt);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  // Gemini 2.5: disable thinking via budget 0 (faster OCR, more JSON room).
  // Gemini 3.x: thinkingLevel "low" — less rewriting, lower latency/cost.
  const isGemini3 = /gemini-3/i.test(model);
  const isGemini25 = /gemini-2\.5/i.test(model);

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: 65536,
    responseMimeType: "application/json",
    // Google: keep Gemini 3 at the default 1.0 — lower values can loop or
    // degrade output. Gemini 2.5 stays deterministic for literal copying.
    temperature: isGemini3 ? 1 : 0,
  };
  if (isGemini25) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  } else if (isGemini3) {
    generationConfig.thinkingConfig = { thinkingLevel: "low" };
  }

  const timeoutMs = documentAiFetchTimeoutMs();
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        // Rules in systemInstruction so contents stays a single image part.
        // Also avoids empty user-text parts when a minified binding is clobbered.
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [
          {
            role: "user",
            parts: [{ inlineData: { mimeType: mime, data: base64 } }],
          },
        ],
        generationConfig,
      }),
    });
  } catch (error) {
    throw mapFetchTimeoutError(error, timeoutMs);
  }

  const data = (await response.json().catch(() => null)) as {
    error?: { message?: string; status?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{
      finishReason?: string;
      content?: {
        parts?: Array<{ text?: string; thought?: boolean }>;
      };
    }>;
  } | null;

  if (!response.ok) {
    const detail =
      data?.error?.message || data?.error?.status || "OCR_PROVIDER_ERROR";
    throw new Error(`OCR_PROVIDER:${response.status}:${detail}`);
  }

  if (data?.promptFeedback?.blockReason) {
    throw new Error(`OCR_EMPTY:BLOCKED_${data.promptFeedback.blockReason}`);
  }

  const candidate = data?.candidates?.[0];
  const text = candidate?.content?.parts
    ?.filter((part) => part.text && !part.thought)
    .map((part) => part.text ?? "")
    .join("\n")
    .trim();
  if (!text) {
    throw new Error(`OCR_EMPTY:${candidate?.finishReason || "EMPTY"}`);
  }
  return text;
}

function isUnavailableModelError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("not_found") ||
    lower.includes("not found") ||
    lower.includes("no longer available") ||
    lower.includes("is not found")
  );
}

/** Bad request for this model/config — try the next model in the cascade. */
function isInvalidArgumentError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    /^OCR_PROVIDER:400:/.test(message) ||
    lower.includes("invalid_argument") ||
    lower.includes("invalid argument")
  );
}

export type GeminiExtractResult = {
  text: string;
  usedPaidFallback: boolean;
};

async function extractWithGemini(
  apiKey: string,
  preferredModel: string,
  mime: string,
  base64: string,
  systemPrompt?: string | null,
): Promise<GeminiExtractResult> {
  const prompt = resolveDocumentAiSystemPrompt(systemPrompt);
  const models = geminiModelsToTry(preferredModel);
  let lastError: Error | null = null;
  let hangTimeouts = 0;
  let paidFallbackTried = false;
  const paidKey = getGeminiPaidApiKey();

  async function tryPaidFallback(reason: string): Promise<string | null> {
    if (paidFallbackTried || !paidKey) return null;
    paidFallbackTried = true;
    const model = GEMINI_PAID_FALLBACK_MODEL;
    const startedAt = Date.now();
    documentAiLog(
      "warn",
      `document AI: paid last resort "${model}" (${reason})`,
    );
    try {
      const text = await withProviderRetries(`gemini-paid:${model}`, () =>
        extractWithGeminiOnce(paidKey, model, mime, base64, prompt),
      );
      documentAiLog(
        "log",
        `document AI: paid model "${model}" ok in ${Date.now() - startedAt}ms`,
      );
      return text;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      lastError = error instanceof Error ? error : new Error(message);
      documentAiLog(
        "warn",
        `document AI: paid model "${model}" failed in ${Date.now() - startedAt}ms (${message})`,
      );
      return null;
    }
  }

  for (const model of models) {
    const cooldownReason = isGeminiModelCoolingDown(model);
    if (cooldownReason) {
      documentAiLog(
        "warn",
        `document AI: model "${model}" skipped (${cooldownReason} cooldown)`,
      );
      continue;
    }

    const startedAt = Date.now();
    try {
      const text = await withProviderRetries(`gemini:${model}`, () =>
        extractWithGeminiOnce(apiKey, model, mime, base64, prompt),
      );
      geminiModelCooldown.delete(model);
      documentAiLog(
        "log",
        `document AI: model "${model}" ok in ${Date.now() - startedAt}ms`,
      );
      if (model !== preferredModel) {
        documentAiLog(
          "warn",
          `document AI: preferred model "${preferredModel}" failed; used "${model}"`,
        );
      }
      return { text, usedPaidFallback: false };
    } catch (error) {
      documentAiLog(
        "warn",
        `document AI: model "${model}" failed in ${Date.now() - startedAt}ms`,
      );
      const message = error instanceof Error ? error.message : String(error);
      lastError = error instanceof Error ? error : new Error(message);
      if (isGeminiFreeTierQuotaError(message)) {
        markGeminiModelFreeTierExhausted(model, message);
        documentAiLog(
          "warn",
          `document AI: model "${model}" free-tier quota hit, trying next immediately`,
        );
        continue;
      }
      if (isProviderHighDemandError(message)) {
        documentAiLog(
          "warn",
          `document AI: model "${model}" high demand/503, trying next immediately`,
        );
        if (
          shouldTryGeminiPaidFallback({
            triggerModel: model,
            errorMessage: message,
          })
        ) {
          const paidText = await tryPaidFallback(
            `high demand on ${GEMINI_PAID_FALLBACK_TRIGGER_MODEL}`,
          );
          if (paidText) return { text: paidText, usedPaidFallback: true };
        }
        continue;
      }
      if (isProviderHangTimeoutError(message)) {
        hangTimeouts += 1;
        markGeminiModelHangTimeout(model);
        documentAiLog(
          "warn",
          `document AI: model "${model}" hung/timed out, trying next immediately`,
        );
        // Second silent hang in one scan ≈ another full timeout for nothing — stop.
        if (hangTimeouts >= 2) break;
        continue;
      }
      if (
        isUnavailableModelError(message) ||
        isInvalidArgumentError(message) ||
        message.startsWith("OCR_EMPTY:") ||
        isRetryableProviderError(message)
      ) {
        documentAiLog(
          "warn",
          `document AI: model "${model}" failed (${message}), trying next`,
        );
        continue;
      }
      throw lastError;
    }
  }

  const paidText = await tryPaidFallback("free cascade exhausted");
  if (paidText) return { text: paidText, usedPaidFallback: true };

  documentAiLog(
    "warn",
    `document AI: cascade exhausted${lastError ? ` (${lastError.message})` : ""}`,
  );
  // Distinct code so the API can show a friendly "try again in 5 minutes".
  throw new Error("OCR_CASCADE_EXHAUSTED");
}

function mapFetchTimeoutError(error: unknown, timeoutMs: number): Error {
  const err = error instanceof Error ? error : new Error(String(error));
  const cause =
    err.cause instanceof Error
      ? err.cause.message
      : typeof err.cause === "string"
        ? err.cause
        : "";
  const blob = `${err.name} ${err.message} ${cause}`;
  if (
    err.name === "TimeoutError" ||
    err.name === "AbortError" ||
    /headers timeout|und_err_headers_timeout|aborted/i.test(blob)
  ) {
    return new Error(
      `OCR_PROVIDER:504:Request timed out after ${timeoutMs}ms`,
    );
  }
  return err;
}

async function extractWithOpenAI(
  apiKey: string,
  model: string,
  mime: string,
  base64: string,
  systemPrompt?: string | null,
  userText?: string | null,
): Promise<string> {
  const prompt = resolveDocumentAiSystemPrompt(systemPrompt);
  const defaultPrompt = getDocumentAiSystemPrompt();
  const baseUrl =
    process.env.DOCUMENT_AI_BASE_URL?.trim().replace(/\/$/, "") ||
    "https://api.openai.com/v1";
  const timeoutMs = documentAiFetchTimeoutMs();
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: `data:${mime};base64,${base64}` },
              },
              {
                type: "text",
                text:
                  userText?.trim() ||
                  (prompt === defaultPrompt
                    ? "Extract all product rows from this document photo."
                    : "Re-read Godnost for the suspect products listed in the system instructions."),
              },
            ],
          },
        ],
      }),
    });
  } catch (error) {
    throw mapFetchTimeoutError(error, timeoutMs);
  }

  const data = (await response.json().catch(() => null)) as {
    error?: { message?: string };
    choices?: Array<{ message?: { content?: string } }>;
  } | null;

  if (!response.ok) {
    throw new Error(
      `OCR_PROVIDER:${response.status}:${data?.error?.message || "OCR_PROVIDER_ERROR"}`,
    );
  }

  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("OCR_EMPTY:EMPTY");
  return text;
}

export type DocumentOcrExtractResult = {
  rows: DocumentOcrRow[];
  usedPaidFallback: boolean;
};

async function extractDocumentRowsOnce(
  config: { provider: "gemini" | "openai"; apiKey: string; model: string },
  mime: string,
  base64: string,
  systemPrompt?: string | null,
): Promise<DocumentOcrExtractResult> {
  const extracted = await extractDocumentJsonOnce(
    config,
    mime,
    base64,
    systemPrompt,
  );
  return {
    rows: toRows(extracted.json),
    usedPaidFallback: extracted.usedPaidFallback,
  };
}

async function extractDocumentJsonOnce(
  config: { provider: "gemini" | "openai"; apiKey: string; model: string },
  mime: string,
  base64: string,
  systemPrompt: string,
  userText?: string | null,
): Promise<{ json: unknown; usedPaidFallback: boolean }> {
  if (config.provider === "gemini") {
    const result = await extractWithGemini(
      config.apiKey,
      config.model,
      mime,
      base64,
      systemPrompt,
    );
    return {
      json: extractJsonObject(result.text),
      usedPaidFallback: result.usedPaidFallback,
    };
  }
  const text = await withProviderRetries(`openai:${config.model}`, () =>
    extractWithOpenAI(
      config.apiKey,
      config.model,
      mime,
      base64,
      systemPrompt,
      userText,
    ),
  );
  return {
    json: extractJsonObject(text),
    usedPaidFallback: false,
  };
}

async function prepareMimeAndBase64ForOcr(
  mime: string,
  base64: string,
): Promise<{ mime: string; base64: string }> {
  const normalized = mime.toLowerCase().split(";")[0].trim();
  if (isImageMime(normalized) || normalized === "application/pdf") {
    return { mime: normalized, base64 };
  }
  if (isSpreadsheetMime(normalized)) {
    const text = spreadsheetBytesToText(
      Buffer.from(base64, "base64"),
      normalized,
    );
    if (!text.trim()) throw new Error("OCR_EMPTY:EMPTY");
    return {
      mime: "text/plain",
      base64: Buffer.from(text, "utf8").toString("base64"),
    };
  }
  if (isDocumentFileMime(normalized)) {
    return { mime: normalized, base64 };
  }
  throw new Error("UNSUPPORTED_DOCUMENT_TYPE");
}

export async function extractDocumentRows(
  dataUrl: string,
  systemPrompt?: string | null,
): Promise<DocumentOcrExtractResult> {
  const config = documentAiConfigured();
  if (!config) {
    throw new Error("OCR_NOT_CONFIGURED");
  }

  const prompt = resolveDocumentAiSystemPrompt(systemPrompt);

  // Server deskew (document-deskew.ts) was removed from this path — it slowed
  // every scan and often forced ±8° rotations. Keep that module opt-in later.
  const { mime, base64 } = stripDataUrl(dataUrl);
  const prepared = await prepareMimeAndBase64ForOcr(mime, base64);

  // OpenAI vision path only accepts images — non-image files need Gemini.
  if (
    config.provider === "openai" &&
    !isImageMime(prepared.mime)
  ) {
    const gemini = documentAiConfiguredPreferGemini();
    if (!gemini) {
      throw new Error("OCR_DOCUMENT_NEEDS_GEMINI");
    }
    return extractDocumentRowsOnce(
      gemini,
      prepared.mime,
      prepared.base64,
      prompt,
    );
  }

  return extractDocumentRowsOnce(
    config,
    prepared.mime,
    prepared.base64,
    prompt,
  );
}

/**
 * Separate OCR that returns raw JSON. Does not use the expiry-row prompt.
 */
export async function extractDocumentJson(
  dataUrl: string,
  systemPrompt: string,
  userText?: string | null,
): Promise<unknown> {
  const config = documentAiConfigured();
  if (!config) {
    throw new Error("OCR_NOT_CONFIGURED");
  }

  const { mime, base64 } = stripDataUrl(dataUrl);
  const prepared = await prepareMimeAndBase64ForOcr(mime, base64);

  if (config.provider === "openai" && !isImageMime(prepared.mime)) {
    const gemini = documentAiConfiguredPreferGemini();
    if (!gemini) {
      throw new Error("OCR_DOCUMENT_NEEDS_GEMINI");
    }
    const extracted = await extractDocumentJsonOnce(
      gemini,
      prepared.mime,
      prepared.base64,
      systemPrompt,
      userText,
    );
    return extracted.json;
  }

  const extracted = await extractDocumentJsonOnce(
    config,
    prepared.mime,
    prepared.base64,
    systemPrompt,
    userText,
  );
  return extracted.json;
}

/**
 * Second OCR pass with a custom system prompt (e.g. expiry confirmation).
 * Same image pipeline as {@link extractDocumentRows}.
 */
export async function extractDocumentRowsWithSystemPrompt(
  dataUrl: string,
  systemPrompt: string,
): Promise<DocumentOcrExtractResult> {
  return extractDocumentRows(dataUrl, systemPrompt);
}

function documentAiConfiguredPreferGemini(): {
  provider: "gemini";
  apiKey: string;
  model: string;
} | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) return null;
  return {
    provider: "gemini",
    apiKey: geminiKey,
    model: resolveModel(process.env.DOCUMENT_AI_MODEL, DEFAULT_GEMINI_MODEL),
  };
}

export async function extractDocumentRowsFromPath(
  imagePath: string,
  systemPrompt?: string | null,
): Promise<DocumentOcrExtractResult> {
  const buffer = await readUploadBuffer(imagePath);
  if (!buffer) {
    throw new Error("INVALID_IMAGE");
  }
  const name = imagePath.split(/[/\\]/).pop() || "file.jpg";
  const mime = mimeFromFilename(name) ?? "image/jpeg";
  const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
  return extractDocumentRows(dataUrl, systemPrompt);
}

/** Build a data URL from a temp upload path (for a second OCR pass). */
export async function documentDataUrlFromPath(
  imagePath: string,
): Promise<string> {
  const buffer = await readUploadBuffer(imagePath);
  if (!buffer) {
    throw new Error("INVALID_IMAGE");
  }
  const name = imagePath.split(/[/\\]/).pop() || "file.jpg";
  const mime = mimeFromFilename(name) ?? "image/jpeg";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}