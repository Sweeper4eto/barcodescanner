/**
 * Shared expiry date parsing for document OCR and voice add.
 * Month+year without a day → last calendar day of that month
 * (e.g. 12.26 / 12.2026 / 12/26 → 2026-12-31).
 * Also understands spoken BG/EN phrases (e.g. "трети май 2030 година").
 */

function isValidCalendarYmd(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (year < 2000 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeYear(year: number): number {
  if (year < 100) return year + 2000;
  return year;
}

/** Last day of month as YYYY-MM-DD, or null if month/year invalid. */
export function endOfMonthYmd(year: number, month: number): string | null {
  const y = normalizeYear(year);
  if (month < 1 || month > 12) return null;
  if (y < 2000 || y > 2100) return null;
  // Day 0 of next month = last day of `month` (1-based).
  const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate();
  if (!isValidCalendarYmd(y, month, lastDay)) return null;
  return `${y}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
}

function formatYmd(year: number, month: number, day: number): string | null {
  const y = normalizeYear(year);
  if (!isValidCalendarYmd(y, month, day)) return null;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Month+year only (no day) → end of that month.
 * Accepts: 12.2026, 12.26, 12/26, 12-2026, 2026-12, and trailing junk.
 */
export function parseMonthYearExpiry(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  // ISO month: 2026-12 or 2026-12 …
  const isoMonth = /^(\d{4})-(\d{1,2})(?:\s+.*)?$/.exec(raw);
  if (isoMonth) {
    return endOfMonthYmd(Number(isoMonth[1]), Number(isoMonth[2]));
  }

  // Month.year / Month/year / Month-year (2- or 4-digit year).
  // Anchored so full day.month.year (three groups) does not match.
  const my = /^(\d{1,2})[./\-](\d{2,4})(?:\s+.*)?$/.exec(raw);
  if (!my) return null;

  const month = Number(my[1]);
  const year = Number(my[2]);
  return endOfMonthYmd(year, month);
}

const BG_MONTHS: Record<string, number> = {
  януари: 1,
  февруари: 2,
  март: 3,
  април: 4,
  май: 5,
  юни: 6,
  юли: 7,
  август: 8,
  септември: 9,
  октомври: 10,
  ноември: 11,
  декември: 12,
};

const EN_MONTHS: Record<string, number> = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

/** Bulgarian ordinal / day words → 1–31 (masc + fem — STT mixes genders). */
const BG_DAYS: Record<string, number> = {
  първи: 1,
  първо: 1,
  първа: 1,
  втори: 2,
  второ: 2,
  втора: 2,
  трети: 3,
  трето: 3,
  трета: 3,
  четвърти: 4,
  четвърта: 4,
  пети: 5,
  пето: 5,
  пета: 5,
  шести: 6,
  шесто: 6,
  шеста: 6,
  седми: 7,
  седмо: 7,
  седма: 7,
  осми: 8,
  осмо: 8,
  осма: 8,
  девети: 9,
  девето: 9,
  девета: 9,
  десети: 10,
  десето: 10,
  десета: 10,
  единадесети: 11,
  единайсети: 11,
  единадесето: 11,
  единайсето: 11,
  дванадесети: 12,
  дванайсети: 12,
  дванадесето: 12,
  дванайсето: 12,
  тринадесети: 13,
  тринайсети: 13,
  тринадесето: 13,
  тринайсето: 13,
  четиринадесети: 14,
  четиринайсети: 14,
  петнадесети: 15,
  петнайсети: 15,
  шестнадесети: 16,
  шестнайсети: 16,
  седемнадесети: 17,
  седемнайсети: 17,
  осемнадесети: 18,
  осемнайсети: 18,
  деветнадесети: 19,
  деветнайсети: 19,
  двадесети: 20,
  двайсети: 20,
  двадесето: 20,
  двайсето: 20,
  тридесети: 30,
  трийсети: 30,
  тридесето: 30,
  трийсето: 30,
};

const EN_ORDINALS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
  tenth: 10,
  eleventh: 11,
  twelfth: 12,
  thirteenth: 13,
  fourteenth: 14,
  fifteenth: 15,
  sixteenth: 16,
  seventeenth: 17,
  eighteenth: 18,
  nineteenth: 19,
  twentieth: 20,
  thirtieth: 30,
  thirtyfirst: 31,
  "thirty-first": 31,
};

/**
 * Feminine ordinals for years (година is feminine):
 * "двадесет и пета" / "25-та" → 2025.
 */
const BG_YEAR_FEM: Record<string, number> = {
  първа: 1,
  втора: 2,
  трета: 3,
  четвърта: 4,
  пета: 5,
  шеста: 6,
  седма: 7,
  осма: 8,
  девета: 9,
  десета: 10,
  единадесета: 11,
  единайсета: 11,
  дванадесета: 12,
  дванайсета: 12,
  тринадесета: 13,
  тринайсета: 13,
  четиринадесета: 14,
  четиринайсета: 14,
  петнадесета: 15,
  петнайсета: 15,
  шестнадесета: 16,
  шестнайсета: 16,
  седемнадесета: 17,
  седемнайсета: 17,
  осемнадесета: 18,
  осемнайсета: 18,
  деветнадесета: 19,
  деветнайсета: 19,
  двадесета: 20,
  двайсета: 20,
  тридесета: 30,
  трийсета: 30,
};

function normalizeSpoken(value: string): string {
  // Note: JS \b is ASCII-only — do not use it with Cyrillic tokens.
  return value
    .trim()
    .toLowerCase()
    .replace(/[„“"'`,;]+/g, " ")
    .replace(/\s+/g, " ")
    // "две хиляди (и) двадесет и пета" → "двадесет и пета"
    .replace(/(^|\s)две\s+хиляди(?:\s+и)?(\s|$)/giu, " ")
    // Date role words: "14-ти месец май 2029 година" → "14-ти май 2029"
    .replace(/(^|\s)(?:месец|месеца|месеци)(\s|$)/giu, " ")
    .replace(/(^|\s)(?:ден|дена|денят|число)(\s|$)/giu, " ")
    .replace(/(^|\s)година(\s|$)/giu, " ")
    .replace(/(^|\s)год\.?(\s|$)/giu, " ")
    .replace(/(^|\s)г\.(\s|$)/giu, " ")
    .replace(/\byear\b/gi, " ")
    .replace(/\bmonth\b/gi, " ")
    .replace(/\bday\b/gi, " ")
    // "май месец" already handled; "на 3 май" → "3 май"
    .replace(/(^|\s)на(?=\s+\d)/giu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Map 0–99 (or full 20xx) into a calendar year 2000–2100. */
function yearFromShort(n: number): number | null {
  if (n >= 2000 && n <= 2100) return n;
  if (n >= 0 && n <= 99) {
    const y = 2000 + n;
    return y <= 2100 ? y : null;
  }
  return null;
}

function lookupMonth(token: string): number | null {
  return BG_MONTHS[token] ?? EN_MONTHS[token] ?? null;
}

function parseBgCompoundDay(text: string): { day: number; rest: string } | null {
  // "двадесет и трети …" / "двайсет и първи …" / "тридесет и първи …"
  const compound =
    /^(двадесет|двайсет|тридесет|трийсет)\s+и\s+(първи|първо|втори|второ|трети|трето|четвърти|пети|пето|шести|седми|осми|девети|десети)(?:\s+|$)(.*)$/u.exec(
      text,
    );
  if (!compound) return null;
  const tens = compound[1]!.startsWith("три") ? 30 : 20;
  const ones = BG_DAYS[compound[2]!] ?? 0;
  if (!ones) return null;
  return { day: tens + ones, rest: compound[3]!.trim() };
}

function parseDayToken(
  text: string,
): { day: number; rest: string } | null {
  const compound = parseBgCompoundDay(text);
  if (compound) return compound;

  // "3ти" / "3-ти" / "3 ти" (Bulgarian numeric ordinal)
  const bgNumericOrd =
    /^(\d{1,2})\s*-?\s*(?:ти|та|то|ми|ви|ия)(?:\s+|$)(.*)$/u.exec(text);
  if (bgNumericOrd) {
    return {
      day: Number(bgNumericOrd[1]),
      rest: bgNumericOrd[2]!.trim(),
    };
  }

  const numeric = /^(\d{1,2})(?:-?(?:st|nd|rd|th))?(?:\s+|$)(.*)$/u.exec(text);
  if (numeric) {
    return { day: Number(numeric[1]), rest: numeric[2]!.trim() };
  }

  // \p{L} — Cyrillic-safe (JS \b is ASCII-only and breaks "трети …").
  const word = /^([\p{L}\-]+)(?:\s+|$)(.*)$/u.exec(text);
  if (!word) return null;
  const token = word[1]!;
  const day = BG_DAYS[token] ?? EN_ORDINALS[token] ?? null;
  if (day == null) return null;
  return { day, rest: word[2]!.trim() };
}

const MONTH_ALT =
  "януари|февруари|март|април|май|юни|юли|август|септември|октомври|ноември|декември|january|february|march|april|may|june|july|august|september|october|november|december";

/** Year fragment used in embedded spoken-date regexes. */
const YEAR_EMBED =
  "(?:\\d{4}|\\d{2}\\s*-?\\s*(?:та|ма|ва|ра|ти)|двадесет\\s+и\\s+[\\p{L}]+|двайсет\\s+и\\s+[\\p{L}]+|тридесет\\s+и\\s+[\\p{L}]+|[\\p{L}]+)";

/**
 * After "броя" / "pieces" the rest is almost always the expiry date.
 */
export function textAfterQuantityPhrase(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  const match =
    /(?:\d{1,4}|(?:десет|едина(?:де)?сет|двана(?:де)?сет|трина(?:де)?сет|четирина(?:де)?сет|петна(?:де)?сет|шестна(?:де)?сет|седемна(?:де)?сет|осемна(?:де)?сет|деветна(?:де)?сет|двадесет(?:\s+и\s+[\p{L}]+)?|двайсет(?:\s+и\s+[\p{L}]+)?|тридесет(?:\s+и\s+[\p{L}]+)?|един|една|едно|два|две|три|четири|пет|шест|седем|осем|девет))\s*(?:броя|брой|броят|бр\.?|количество|pieces?|pcs\.?)\s+/iu.exec(
      raw,
    ) ??
    /(?:броя|брой|бр\.?|pieces?|pcs\.?)\s+(\d{1,4})\s+/iu.exec(raw);
  if (!match || match.index == null) return null;
  const tail = raw.slice(match.index + match[0].length).trim();
  return tail || null;
}

function findSpokenDateInNormalized(text: string): string | null {
  if (!text) return null;

  // Numeric date embedded: "… 15.11.2026 …"
  const numericEmbedded =
    /(\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4})/.exec(text) ??
    /(\d{1,2}[./\-]\d{2,4})/.exec(text);
  if (numericEmbedded) {
    const hit = parseDocumentExpiry(numericEmbedded[1]);
    if (hit) return hit;
  }

  // Day + month + year somewhere in the string.
  const embedded = new RegExp(
    `(\\d{1,2}\\s*-?\\s*(?:ти|та|то|ми|ви|ма|ва|ра)|\\d{1,2}|[\\p{L}]+)\\s+(${MONTH_ALT})\\s+(${YEAR_EMBED})`,
    "iu",
  ).exec(text);
  if (embedded) {
    const phrase = `${embedded[1]} ${embedded[2]} ${embedded[3]}`;
    const hit = parseSpokenExpiry(phrase);
    if (hit) return hit;
  }

  // Month + year only — but NOT if a day-like token sits right before the month.
  const monthYear = new RegExp(
    `(${MONTH_ALT})\\s+(${YEAR_EMBED})`,
    "iu",
  ).exec(text);
  if (monthYear && monthYear.index != null) {
    const before = text.slice(0, monthYear.index).trim();
    const prev = before.split(/\s+/).filter(Boolean).pop() ?? "";
    const looksLikeDay =
      Boolean(prev) &&
      (BG_DAYS[prev] != null ||
        EN_ORDINALS[prev] != null ||
        /^\d{1,2}(?:-?(?:ти|та|то|ми|ви|ма|ва|ра|st|nd|rd|th))?$/u.test(prev));
    if (!looksLikeDay) {
      const hit = parseSpokenExpiry(`${monthYear[1]} ${monthYear[2]}`);
      if (hit) return hit;
    } else {
      const retry = parseSpokenExpiry(
        `${prev} ${monthYear[1]} ${monthYear[2]}`,
      );
      if (retry) return retry;
    }
  }

  return null;
}

/**
 * Find a spoken/numeric date inside a longer phrase
 * (e.g. "тунквана вафла … 3ти май 2031 година").
 * Prefers the tail after "броя" — that is almost always the date.
 */
export function findSpokenDateInText(
  value: string | null | undefined,
): string | null {
  if (!value) return null;

  const afterQty = textAfterQuantityPhrase(value);
  if (afterQty) {
    const fromTail =
      parseSpokenExpiry(afterQty) ??
      parseDocumentExpiry(afterQty) ??
      findSpokenDateInNormalized(normalizeSpoken(afterQty));
    if (fromTail) return fromTail;
  }

  const full = parseSpokenExpiry(value) ?? parseDocumentExpiry(value);
  if (full) return full;

  const text = normalizeSpoken(value);
  if (!text) return null;
  return findSpokenDateInNormalized(text);
}

/**
 * Spoken / short year at the start of `text`.
 * "2025", "25", "25-та", "двадесет и пета" → 2025.
 */
export function parseSpokenYearToken(
  text: string,
): { year: number; rest: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // "25-та" / "28-ма" / "21-ва" / "22-ра" / "28 ма" (година already stripped)
  const ta =
    /^(\d{2})\s*-?\s*(?:та|ма|ва|ра|ти)(?:\s+|$)(.*)$/u.exec(trimmed);
  if (ta) {
    const year = yearFromShort(Number(ta[1]));
    if (year != null) return { year, rest: ta[2]!.trim() };
  }

  // Plain number year: 2025 or 25 (2-digit only when clearly a year tail)
  const num = /^(\d{2,4})(?:\s+|$)(.*)$/u.exec(trimmed);
  if (num) {
    const raw = Number(num[1]);
    // Prefer 4-digit; allow 2-digit 20–99 as 2020–2099 (not days 01–19 alone).
    if (num[1]!.length === 4 || (num[1]!.length === 2 && raw >= 20)) {
      const year = yearFromShort(raw);
      if (year != null) return { year, rest: num[2]!.trim() };
    }
  }

  // "двадесет и пета/пети" — STT often mixes fem year vs masc ordinal endings.
  const compound =
    /^(двадесет|двайсет|тридесет|трийсет)\s+и\s+(първа|първи|първо|втора|втори|второ|трета|трети|трето|четвърта|четвърти|пета|пети|пето|шеста|шести|шесто|седма|седми|седмо|осма|осми|осмо|девета|девети|девето|десета|десети|десето)(?:\s+|$)(.*)$/u.exec(
      trimmed,
    );
  if (compound) {
    const tens = compound[1]!.startsWith("три") ? 30 : 20;
    const onesWord = compound[2]!;
    const ones =
      BG_YEAR_FEM[onesWord] ??
      BG_DAYS[onesWord] ??
      0;
    if (ones) {
      const year = yearFromShort(tens + ones);
      if (year != null) return { year, rest: compound[3]!.trim() };
    }
  }

  // Single feminine year word: "пета", "двадесета", "петнайсета"
  const word = /^([\p{L}\-]+)(?:\s+|$)(.*)$/u.exec(trimmed);
  if (word) {
    const n = BG_YEAR_FEM[word[1]!];
    if (n != null) {
      const year = yearFromShort(n);
      if (year != null) return { year, rest: word[2]!.trim() };
    }
  }

  return null;
}

/**
 * Spoken BG/EN dates, e.g.:
 * - "трети май 2030 година" → 2030-05-03
 * - "14-ти месец май 2029 година" → 2029-05-14
 * - "15 юни 28 ма" → 2028-06-15
 * - "трети май двадесет и пета" / "3 май 25-та" → 2025-05-03
 * - "май месец 2030" / "май двадесет и шеста" → end of that month
 * - "двадесет и пета" / "25-та" alone → 2025-12-31 (end of year)
 * - "third of May 2030" / "May 3 2030"
 */
export function parseSpokenExpiry(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  let text = normalizeSpoken(value);
  if (!text) return null;

  // "third of may 2030" / "3rd of may 2030"
  text = text.replace(/\b(\d{1,2}|[a-zа-яёъью\-]+)\s+of\s+/u, "$1 ");

  // English "may 3 2030" / "may 3rd, 2030"
  const enMonthFirst =
    /^([a-z]+)\s+(\d{1,2})(?:-?(?:st|nd|rd|th))?,?\s+(\d{2,4})\b/u.exec(text);
  if (enMonthFirst) {
    const month = EN_MONTHS[enMonthFirst[1]!];
    if (month) {
      const year = yearFromShort(Number(enMonthFirst[3]));
      if (year != null) {
        return formatYmd(year, month, Number(enMonthFirst[2]));
      }
    }
  }

  // Day + month name + year: "трети май двадесет и пета", "3 май 25-та", "15 юни 28 ма"
  const withDay = parseDayToken(text);
  if (withDay) {
    const monthMatch = /^([\p{L}]+)(?:\s+|$)(.*)$/u.exec(withDay.rest);
    if (monthMatch) {
      const month = lookupMonth(monthMatch[1]!);
      if (month) {
        const yearTok = parseSpokenYearToken(monthMatch[2]!);
        if (yearTok) {
          return formatYmd(yearTok.year, month, withDay.day);
        }
        // Day + month, no year → end of that month (rare voice case)
        if (!monthMatch[2]!.trim()) {
          return null;
        }
      }
    }
  }

  // Month name + year only: "май 2030", "май месец двадесет и девета" → end of month
  const monthOnly = /^([\p{L}]+)(?:\s+|$)(.*)$/u.exec(text);
  if (monthOnly) {
    const month = lookupMonth(monthOnly[1]!);
    if (month) {
      const yearTok = parseSpokenYearToken(monthOnly[2]!);
      if (yearTok) {
        return endOfMonthYmd(yearTok.year, month);
      }
      // Month alone with no year — not enough
    }
  }

  // Year only: "двадесет и пета" / "25-та" / "28 ма" → 31 Dec of that year
  const yearOnly = parseSpokenYearToken(text);
  if (yearOnly && !yearOnly.rest) {
    return endOfMonthYmd(yearOnly.year, 12);
  }

  return null;
}

/**
 * Lot / batch codes often encode a calendar date (e.g. L11122026 → 11.12.2026),
 * but a leading L/Л (or Lot / Партида / …) means batch — never Godnost.
 * Also "L 23232323" / "L  11122026" (space after L) are lots.
 */
export function looksLikeLotCodeNotExpiry(
  value: string | null | undefined,
): boolean {
  if (!value) return false;
  const raw = value.trim();
  if (!raw) return false;
  // L11122026 / L: 020826 / L 23232323 / л 11.12.2026 / L-268623
  if (/^[LЛlл][\s.:\-_]*[\dA-Za-zА-Яа-я]/.test(raw)) return true;
  if (
    /^(LOT|BATCH|SER(?:IE)?|ПАР(?:Т(?:ИДА)?)?|ЛОТ|СЕР(?:ИЯ)?)\b/i.test(raw)
  ) {
    return true;
  }
  return false;
}

/** Lexicographic max on YYYY-MM-DD = furthest calendar day. */
export function pickLatestExpiryYmd(
  ymds: Array<string | null | undefined>,
): string | null {
  let best: string | null = null;
  for (const ymd of ymds) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) continue;
    if (!best || ymd > best) best = ymd;
  }
  return best;
}

/** True when a date match at `index` looks attached to a lot/batch prefix. */
function hasLotPrefixBefore(raw: string, index: number): boolean {
  const before = raw.slice(Math.max(0, index - 16), index);
  return /(?:^|[^A-Za-zА-Яа-яЁё])(?:L|Л|LOT|ЛОТ|BATCH|ПАР(?:Т(?:ИДА)?)?|СЕР(?:ИЯ)?)\s*[:.\-_]?\s*$/i.test(
    before,
  );
}

/**
 * True when a date is tied to manufacture / production (PD:, MFD, произв.),
 * not Godnost. Univista-style lines: "PD:23.06.2026 … Годно до: 2027-06-23".
 */
function hasProductionPrefixBefore(raw: string, index: number): boolean {
  const before = raw.slice(Math.max(0, index - 24), index);
  return /(?:^|[^A-Za-zА-Яа-яЁё])(?:PD|MFD|MFG|PROD(?:UCTION)?|ПРОИЗВ(?:ЕД(?:ЕН|ЕН)?(?:О|А)?)?)\s*[:.\-]?\s*$/i.test(
    before,
  );
}

/** Labels that introduce the real use-by / best-before date. */
const GODNOST_LABEL_RE =
  /годно(?:ст)?\s*до|годен\s*до|най-?\s*доб(?:ър|ер)\s*до|best\s*before|preferably\s+before|use\s*by|exp(?:iry)?(?:\s*date)?|\bbb\b|използвай\s*(?:до|преди)|consommer(?:\s+de\s+pr[eé]f[eé]rence)?(?:\s+avant)?/giu;

/**
 * How far after a Godnost label to look for dates.
 * Pack labels often put multilingual "Best before / Най-добър до / …" text
 * between the label and the stacked calendar dates (~70+ chars).
 */
const GODNOST_DATE_WINDOW_CHARS = 280;

/**
 * Dates that sit after an explicit Godnost / use-by label.
 * Prefer these over PD / manufacture dates on the same line or in a stacked
 * block under dual Production + Best before headers.
 */
export function extractGodnostLabeledExpiryYmds(
  value: string | null | undefined,
): string[] {
  if (!value) return [];
  const raw = value.trim();
  if (!raw) return [];

  const found = new Set<string>();
  for (const match of raw.matchAll(GODNOST_LABEL_RE)) {
    const start = (match.index ?? 0) + match[0].length;
    const rest = raw.slice(start);
    // Only hard-stop on a new stamped production field, not bare "lot"/"prod"
    // words inside multilingual headers that sit between the label and dates.
    const cut = rest.search(/\b(?:pd\s*:|mfd\s*:|mfg\s*:)/iu);
    const window = (cut >= 0 ? rest.slice(0, cut) : rest).slice(
      0,
      GODNOST_DATE_WINDOW_CHARS,
    );
    for (const ymd of extractDocumentExpiryYmds(window, {
      allowProductionPrefixed: true,
    })) {
      found.add(ymd);
    }
  }
  return [...found];
}

function hasDigitBefore(raw: string, index: number): boolean {
  return index > 0 && /\d/.test(raw.charAt(index - 1));
}

/**
 * True when `MM.YYYY` at `index` is the tail of `DD.MM.YYYY`
 * (e.g. skip "12.2026" inside "11.12.2026").
 */
function isMonthYearTailOfDmy(
  raw: string,
  index: number,
  sep: string,
): boolean {
  if (index <= 0) return false;
  const before = raw.slice(0, index);
  const escaped = sep.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\d{1,2}${escaped}$`).test(before);
}

/**
 * Embedded month+year dates in a longer cell (incl. next to a lot code).
 * Examples: "L260326 03.2029", "BB 12.2027", "03.2029".
 */
function extractEmbeddedMonthYearYmds(raw: string): string[] {
  const found: string[] = [];
  const myRe = /(\d{1,2})([./\-])(\d{2}|\d{4})(?![0-9./\-])/g;
  for (const match of raw.matchAll(myRe)) {
    const index = match.index ?? 0;
    const sep = match[2]!;
    if (hasLotPrefixBefore(raw, index)) continue;
    if (hasDigitBefore(raw, index)) continue;
    if (isMonthYearTailOfDmy(raw, index, sep)) continue;
    const ymd = endOfMonthYmd(Number(match[3]), Number(match[1]));
    if (ymd) found.push(ymd);
  }
  return found;
}

/**
 * Visible calendar dates standing in/beside a lot cell (not compact L+digits alone).
 * Used so a real Godnost next to the batch code wins over a model ISO copied from the lot.
 */
export function extractLotAdjacentExpiryYmds(
  value: string | null | undefined,
): string[] {
  if (!value) return [];
  const raw = value.trim();
  if (!raw) return [];
  return extractDocumentExpiryYmds(raw);
}

/** Pure numeric date-like blob (no words). Do not fall back to spoken parsing. */
function looksLikeNumericDateBlob(raw: string): boolean {
  return /^\d{1,4}[./\-]\d{1,2}(?:[./\-]\d{1,4})?$/.test(raw.trim());
}

type ExtractDocumentExpiryOptions = {
  /** When false (default), skip PD:/manufacture-prefixed dates. */
  allowProductionPrefixed?: boolean;
};

/**
 * NORMAL PATH: find every visible calendar date in a string
 * (DD.MM.YYYY, ISO, month.year, spoken). Lot-prefixed digit runs are skipped
 * so "L11122026" is not read here (that is an exception fallback).
 * Dates after / or \ (e.g. L123/15.06.2027) are normal calendar matches.
 * PD:/manufacture-prefixed dates are skipped unless allowProductionPrefixed.
 */
export function extractDocumentExpiryYmds(
  value: string | null | undefined,
  options?: ExtractDocumentExpiryOptions,
): string[] {
  if (!value) return [];
  const raw = value.trim();
  if (!raw) return [];
  const allowProduction = options?.allowProductionPrefixed === true;

  const found = new Set<string>();

  // Prefer ISO first so we can skip overlapping false DMY hits inside ISO values.
  const isoSpans: Array<{ start: number; end: number }> = [];
  const isoRe = /(\d{4})-(\d{2})-(\d{2})/g;
  for (const match of raw.matchAll(isoRe)) {
    const index = match.index ?? 0;
    if (hasLotPrefixBefore(raw, index)) continue;
    if (!allowProduction && hasProductionPrefixBefore(raw, index)) continue;
    const ymd = formatYmd(Number(match[1]), Number(match[2]), Number(match[3]));
    if (!ymd) continue;
    found.add(ymd);
    isoSpans.push({ start: index, end: index + match[0].length });
  }

  // Same separator twice so "268623/15.06.2027" does not match as 23/15.06.
  const dmyRe = /(\d{1,2})([./\-])(\d{1,2})\2(\d{2,4})/g;
  for (const match of raw.matchAll(dmyRe)) {
    const index = match.index ?? 0;
    const end = index + match[0].length;
    if (hasLotPrefixBefore(raw, index)) continue;
    if (!allowProduction && hasProductionPrefixBefore(raw, index)) continue;
    // Avoid "27-07-30" inside "2027-07-30".
    if (hasDigitBefore(raw, index)) continue;
    if (isoSpans.some((span) => index < span.end && end > span.start)) continue;
    const ymd = formatYmd(Number(match[4]), Number(match[3]), Number(match[1]));
    if (ymd) found.add(ymd);
  }

  if (found.size > 0) return [...found];

  // Month+year beside a lot / label (L260326 03.2029) before rejecting pure lot codes.
  const embeddedMonthYear = extractEmbeddedMonthYearYmds(raw);
  if (embeddedMonthYear.length > 0) return embeddedMonthYear;

  // Whole-string month/year / spoken: not for pure lot codes (L2027 etc.).
  if (looksLikeLotCodeNotExpiry(raw)) return [];

  // Month+year only → last day of that month (12.26 → 2026-12-31).
  const monthYear = parseMonthYearExpiry(raw);
  if (monthYear) return [monthYear];

  // Compact DDMMYY / DDMMYYYY (170827) is NOT here — last-resort in resolveDocumentExpiry.

  // Numeric blobs that failed calendar checks are not spoken dates.
  if (looksLikeNumericDateBlob(raw)) return [];

  // Spoken BG/EN ("трети май 2030 година").
  const spoken = parseSpokenExpiry(raw);
  if (spoken) return [spoken];
  return [];
}

/**
 * Prefer a clear date only when Godnost is indicated.
 *
 * Main rule: two (or more) clear calendar dates + a Godnost / use-by label
 * ("Годно до", "Годен до", "Най-добър до", Best before, Use by, BB, …)
 * → take the clear date(s) after that label (latest if several labeled),
 * including dates on following lines under multilingual pack headers.
 *
 * Without a Godnost label: use non-production clear dates; if several remain,
 * furthest wins as a weak fallback (not the primary rule).
 * Production-only (PD:) dates are skipped unless they sit after a Godnost label.
 */
export function pickPreferredDocumentExpiryYmd(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  const labeled = extractGodnostLabeledExpiryYmds(raw);
  if (labeled.length > 0) return pickLatestExpiryYmd(labeled);

  return pickLatestExpiryYmd(extractDocumentExpiryYmds(raw));
}

/** Parse common EU/BG date strings into YYYY-MM-DD (latest if several). */
export function parseDocumentExpiry(
  value: string | null | undefined,
): string | null {
  return pickPreferredDocumentExpiryYmd(value);
}

/**
 * True when `isoYmd` looks like a US day/month swap of a single Bulgarian DMY date.
 * Example: printed 12.01.2026 → 2026-01-12 vs model ISO 2026-12-01.
 */
export function isLikelyDayMonthSwapIso(
  isoYmd: string | null | undefined,
  dmyYmd: string | null | undefined,
): boolean {
  if (!isoYmd || !dmyYmd) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(dmyYmd)) {
    return false;
  }
  const [py, pm, pd] = dmyYmd.split("-").map(Number);
  const [iy, im, id] = isoYmd.split("-").map(Number);
  if (py !== iy || pm == null || pd == null || im == null || id == null) {
    return false;
  }
  if (pm === pd) return false;
  return im === pd && id === pm;
}

/** Clear calendar dates from a printed cell (including ISO; excluding lot digit runs). */
export function extractClearPrintedExpiryYmds(
  value: string | null | undefined,
): string[] {
  if (!value) return [];
  const raw = value.trim();
  if (!raw) return [];
  if (isNonDateGodnostPlaceholder(raw)) return [];

  const labeled = extractGodnostLabeledExpiryYmds(raw);
  if (labeled.length > 0) return labeled;

  return extractDocumentExpiryYmds(raw);
}

/**
 * NORMAL PATH: printed Godnost cell.
 * Never treat as US month/day.
 * With a Godnost label + clear date after it → that date.
 * Pure ISO-only cells return null here so resolveDocumentExpiry can apply the swap guard
 * against expiryDate; multi-date / labeled cells still resolve here.
 * Pure lot codes with no visible calendar date return null (exception path may run later).
 */
export function parsePrintedExpiry(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  // Reject ISO-only printed cells — those belong in expiryDate (day/month swap guard).
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;

  return pickLatestExpiryYmd(extractClearPrintedExpiryYmds(raw));
}

/**
 * Strip a leading lot/batch label (L, Lot, Партида, …). Returns null if no label.
 */
export function stripLotLabelPrefix(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;
  const match =
    /^(?:L|Л|LOT|ЛОТ|BATCH|ПАР(?:Т(?:ИДА)?)?|СЕР(?:ИЯ)?|SER(?:IE)?)[\s.:\-_]*(.*)$/iu.exec(
      raw,
    );
  if (!match) return null;
  const rest = match[1]!.trim();
  return rest.length > 0 ? rest : null;
}

/** Labels that mark a compact DDMMYY / DDMMYYYY as Godnost (not a lot). */
const COMPACT_USE_BY_LABEL_RE =
  /(?:използвай\s*(?:до|преди)|годно(?:ст)?(?:\s*до)?|best\s*before|use\s*by|exp(?:iry)?(?:\s*date)?)\s*[:.\-]?\s*(\d{6}|\d{8})\b/iu;

/**
 * EXCEPTION / LAST RESORT: compact DDMMYY / DDMMYYYY without separators
 * (170827 → 17.08.2027, 15062027 → 15.06.2027), including after
 * "Използвай до" / "Използвай преди". Not used in the normal path.
 * Skips digit runs attached to an L / Lot / Партида prefix.
 */
export function parseCompactExpiryFallback(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  const labeled = COMPACT_USE_BY_LABEL_RE.exec(raw);
  if (labeled) {
    const fromLabel = parseCompactDigitExpiry(labeled[1]!);
    if (fromLabel) return fromLabel;
  }

  const digitsOnly = raw.replace(/\s+/g, "");
  if (/^\d{6}$/.test(digitsOnly) || /^\d{8}$/.test(digitsOnly)) {
    return parseCompactDigitExpiry(digitsOnly);
  }

  // Plain compact blob in a longer cell (not after a lot label).
  const found: string[] = [];
  for (const match of raw.matchAll(/\d{6}(?:\d{2})?/g)) {
    const index = match.index ?? 0;
    const digits = match[0]!;
    if (digits.length !== 6 && digits.length !== 8) continue;
    if (hasLotPrefixBefore(raw, index)) continue;
    const ymd = parseCompactDigitExpiry(digits);
    if (ymd) found.push(ymd);
  }
  return pickLatestExpiryYmd(found);
}

/**
 * Compact digit blob → calendar day when the digits clearly encode a date.
 * 8: DDMMYYYY / YYYYMMDD; 6: YYYYMM, DDMMYY, MMYYYY; 4: YYYY → end of year.
 */
export function parseCompactDigitExpiry(digits: string): string | null {
  if (!/^\d+$/.test(digits)) return null;

  if (digits.length === 8) {
    const dmy = formatYmd(
      Number(digits.slice(4, 8)),
      Number(digits.slice(2, 4)),
      Number(digits.slice(0, 2)),
    );
    const ymd = formatYmd(
      Number(digits.slice(0, 4)),
      Number(digits.slice(4, 6)),
      Number(digits.slice(6, 8)),
    );
    const yearPrefixed = Number(digits.slice(0, 4));
    // Prefer YYYYMMDD when the first four digits are a plausible year.
    if (yearPrefixed >= 2000 && yearPrefixed <= 2100) {
      return ymd ?? dmy;
    }
    return dmy ?? ymd;
  }

  if (digits.length === 6) {
    // YYYYMM → end of month (e.g. 202712)
    const year = Number(digits.slice(0, 4));
    const month = Number(digits.slice(4, 6));
    if (year >= 2000 && year <= 2100) {
      return endOfMonthYmd(year, month);
    }
    // DDMMYY (BG delivery lists often print 170827 for 17.08.2027)
    const dmyy = formatYmd(
      Number(digits.slice(4, 6)),
      Number(digits.slice(2, 4)),
      Number(digits.slice(0, 2)),
    );
    if (dmyy) return dmyy;
    // MMYYYY
    return endOfMonthYmd(Number(digits.slice(2, 6)), Number(digits.slice(0, 2)));
  }

  if (digits.length === 4) {
    // L2027 → 2027-12-31
    const year = Number(digits);
    if (year >= 2000 && year <= 2100) return endOfMonthYmd(year, 12);
  }

  return null;
}

/** @deprecated Prefer parseCompactDigitExpiry; kept as lot-path alias. */
function parseCompactLotDateDigits(digits: string): string | null {
  return parseCompactDigitExpiry(digits);
}

/** Parse one fragment that may be a date (with dots or compact digits). */
function parseLotDateFragment(fragment: string): string | null {
  const trimmed = fragment.trim();
  if (!trimmed) return null;
  const separated = pickLatestExpiryYmd(extractDocumentExpiryYmds(trimmed));
  if (separated) return separated;
  const monthYear = parseMonthYearExpiry(trimmed);
  if (monthYear) return monthYear;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 4 || digits.length === 6 || digits.length === 8) {
    return parseCompactLotDateDigits(digits);
  }
  return null;
}

/** Compact 8-digit blob that is clearly YYYYMMDD (year 20xx), not DDMMYYYY. */
export function parseYearFirstCompactYmd(
  value: string | null | undefined,
): string | null {
  if (!value || looksLikeLotCodeNotExpiry(value)) return null;
  const digits = value.replace(/\D/g, "");
  if (!/^\d{8}$/.test(digits)) return null;
  const year = Number(digits.slice(0, 4));
  if (year < 2000 || year > 2100) return null;
  const ymd = parseCompactDigitExpiry(digits);
  return ymd && ymd.startsWith(`${year}-`) ? ymd : null;
}

export type CombinedSrokLotOrder = "srok_first" | "lot_first";

export type SrokPartidaSlashSplit = {
  expiryPrinted: string;
  lot: string;
  expiryYmd: string;
};

const COMBINED_SROK_HEADER_RE =
  /срок(?:\s*на\s*годност)?|годност|godnost|expir|best\s*before|use\s*by/iu;
const COMBINED_LOT_HEADER_RE =
  /партид|пар\.|лот\b|batch|\blot\b|сери|емиси/iu;

/**
 * Read combined-column order from the table header text.
 * Works with or without `/` (e.g. "Срок/Партида", "Срок Партида", "Партида Срок").
 */
export function parseCombinedSrokLotHeaderOrder(
  header: string | null | undefined,
): CombinedSrokLotOrder | null {
  if (!header) return null;
  const raw = header.trim();
  if (!raw) return null;
  const srokAt = raw.search(COMBINED_SROK_HEADER_RE);
  const lotAt = raw.search(COMBINED_LOT_HEADER_RE);
  if (srokAt < 0 || lotAt < 0) return null;
  return srokAt < lotAt ? "srok_first" : "lot_first";
}

/** Two tokens joined by `/`, `\`, or whitespace. */
export function splitCombinedSrokLotParts(
  value: string | null | undefined,
): [string, string] | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw) return null;

  if (/[/\\]/.test(raw)) {
    const parts = raw
      .split(/[/\\]/)
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    if (parts.length < 2) return null;
    return [parts[0]!, parts.slice(1).join("/")];
  }

  const tokens = raw.split(/\s+/).filter((part) => part.length > 0);
  if (tokens.length === 2) return [tokens[0]!, tokens[1]!];
  return null;
}

function ymdFromCombinedPart(part: string): string | null {
  if (looksLikeLotCodeNotExpiry(part)) return null;
  return (
    parseYearFirstCompactYmd(part) ??
    parseLotDateFragment(part) ??
    parseDocumentExpiry(part)
  );
}

/**
 * Token shape in a combined expiry+batch cell (for document-wide column inference).
 * "lot" = letters / short non-date codes (e.g. 334, 02791V1). "date" = calendar-like.
 */
export function classifyCombinedSrokLotToken(
  part: string | null | undefined,
): "date" | "lot" | "ambiguous" {
  if (!part) return "ambiguous";
  const raw = part.trim();
  if (!raw) return "ambiguous";
  if (looksLikeLotCodeNotExpiry(raw)) return "lot";
  if (/[A-Za-zА-Яа-я]/.test(raw) && !ymdFromCombinedPart(raw)) return "lot";

  const yearFirst = parseYearFirstCompactYmd(raw);
  if (yearFirst) return "date";

  const digits = raw.replace(/\D/g, "");
  // Short digit-only blobs are batch codes, not calendar dates (334, 338).
  if (/^\d+$/.test(raw) && digits.length > 0 && digits.length <= 5) return "lot";

  if (parseLotDateFragment(raw) || parseDocumentExpiry(raw)) return "date";
  if (/[A-Za-zА-Яа-я]/.test(raw)) return "lot";
  return "ambiguous";
}

/**
 * When the header does not say Срок vs Партида order, infer from all glued cells
 * on the page: if one side is consistently date-shaped and the other lot-shaped
 * (letters / short codes), use that column order. Requires agreement across
 * every clear row (no contradictions).
 */
export function inferCombinedSrokLotOrderFromCells(
  cells: Array<string | null | undefined>,
): CombinedSrokLotOrder | null {
  let srokFirst = 0;
  let lotFirst = 0;

  for (const cell of cells) {
    const parts = splitCombinedSrokLotParts(cell);
    if (!parts) continue;
    const leftKind = classifyCombinedSrokLotToken(parts[0]);
    const rightKind = classifyCombinedSrokLotToken(parts[1]);
    if (leftKind === "ambiguous" || rightKind === "ambiguous") continue;
    if (leftKind === rightKind) continue;
    if (leftKind === "date" && rightKind === "lot") srokFirst += 1;
    else if (leftKind === "lot" && rightKind === "date") lotFirst += 1;
  }

  if (srokFirst > 0 && lotFirst === 0) return "srok_first";
  if (lotFirst > 0 && srokFirst === 0) return "lot_first";
  return null;
}

function splitFromOrderedParts(
  left: string,
  right: string,
  order: CombinedSrokLotOrder,
): SrokPartidaSlashSplit | null {
  if (order === "srok_first") {
    const ymd = ymdFromCombinedPart(left);
    if (!ymd) return null;
    return { expiryPrinted: left, lot: right, expiryYmd: ymd };
  }
  const ymd = ymdFromCombinedPart(right);
  if (!ymd) return null;
  return { expiryPrinted: right, lot: left, expiryYmd: ymd };
}

/**
 * Split a combined warehouse cell into Godnost + batch.
 * 1) If header / document-wide order is known, trust that.
 * 2) Else pick by shape (YYYYMMDD vs batch / L-code / dotted date).
 * Cells may use `/`, `\`, or only a space between the two values.
 */
export function splitSrokPartidaSlashCell(
  value: string | null | undefined,
  order: CombinedSrokLotOrder | null = null,
): SrokPartidaSlashSplit | null {
  const parts = splitCombinedSrokLotParts(value);
  if (!parts) return null;
  const [left, right] = parts;

  if (order) {
    const ordered = splitFromOrderedParts(left, right, order);
    if (ordered) return ordered;
  }

  const leftYearFirst = parseYearFirstCompactYmd(left);
  const rightYearFirst = parseYearFirstCompactYmd(right);
  const leftLotish = looksLikeLotCodeNotExpiry(left);
  const rightLotish = looksLikeLotCodeNotExpiry(right);
  const leftDotted = !leftLotish ? parseLotDateFragment(left) : null;
  const rightDotted = !rightLotish ? parseLotDateFragment(right) : null;

  // L… / date  or  date / L…
  if (leftLotish && (rightYearFirst || rightDotted)) {
    return {
      expiryPrinted: right,
      lot: left,
      expiryYmd: (rightYearFirst ?? rightDotted)!,
    };
  }
  if (rightLotish && (leftYearFirst || leftDotted)) {
    return {
      expiryPrinted: left,
      lot: right,
      expiryYmd: (leftYearFirst ?? leftDotted)!,
    };
  }

  // Only one side is clear YYYYMMDD (common: 20270413/17072026 or reverse).
  if (leftYearFirst && !rightYearFirst) {
    return { expiryPrinted: left, lot: right, expiryYmd: leftYearFirst };
  }
  if (rightYearFirst && !leftYearFirst) {
    return { expiryPrinted: right, lot: left, expiryYmd: rightYearFirst };
  }

  // Only one side is a dotted/compact calendar date.
  if (leftDotted && !rightDotted) {
    return { expiryPrinted: left, lot: right, expiryYmd: leftDotted };
  }
  if (rightDotted && !leftDotted) {
    return { expiryPrinted: right, lot: left, expiryYmd: rightDotted };
  }

  return null;
}

/**
 * EXCEPTION ONLY (not normal Godnost parsing).
 * Slash/backslash cells: pick the Godnost side by shape (see splitSrokPartidaSlashCell),
 * else fall back to a date after the slash (L268623/15.06.2027).
 * Call only after the normal printed/ISO path returned null.
 */
export function parseExpiryAfterLotSlash(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const raw = value.trim();
  if (!raw || !/[/\\]/.test(raw)) return null;

  const split = splitSrokPartidaSlashCell(raw);
  if (split) return split.expiryYmd;

  const parts = raw
    .split(/[/\\]/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length < 2) return null;

  // Prefer segments after the first slash (rightmost first).
  for (let i = parts.length - 1; i >= 1; i -= 1) {
    const ymd = parseLotDateFragment(parts[i]!);
    if (ymd) return ymd;
  }
  return null;
}

/**
 * Date encoded only in the lot HEAD digits (before any / or \ date).
 * L260326 → 2026-03-26; L260326/26.03.2028 → still 2026-03-26 (echo of batch).
 * Never returns the calendar date after the slash — that is real Godnost.
 */
export function parseLotCodeDigitEcho(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const head = value.trim().split(/[/\\]/)[0]?.trim() ?? "";
  if (!head) return null;

  if (looksLikeLotCodeNotExpiry(head)) {
    const rest = stripLotLabelPrefix(head);
    if (!rest) return null;
    // Only the batch token itself (compact or a single dotted date), not text after.
    const compact = /^(\d{6}|\d{8})\b/.exec(rest);
    if (compact) return parseCompactDigitExpiry(compact[1]!);
    // Longer codes still start with DDMMYY / DDMMYYYY (L0710264008 → 07.10.2026).
    const longDigits = /^(\d{9,})\b/.exec(rest.replace(/\s+/g, ""));
    if (longDigits) {
      const digits = longDigits[1]!;
      const d6 = parseCompactDigitExpiry(digits.slice(0, 6));
      if (d6) return d6;
      const d8 = parseCompactDigitExpiry(digits.slice(0, 8));
      if (d8) return d8;
    }
    if (/^\d{1,2}[./\-]\d{1,2}[./\-]\d{2,4}$/.test(rest)) {
      return parseDocumentExpiry(rest);
    }
    if (/^\d{4}$/.test(rest) || /^\d{6}$/.test(rest.replace(/\s+/g, ""))) {
      return parseLotDateFragment(rest);
    }
    return null;
  }

  // Bare lot field with only compact digits (no L label).
  const digits = head.replace(/\s+/g, "");
  if (/^\d{6}$/.test(digits) || /^\d{8}$/.test(digits)) {
    return parseCompactDigitExpiry(digits);
  }
  return null;
}

/**
 * EXCEPTION / LAST RESORT only (not normal Godnost parsing).
 * When Godnost is empty: derive a date from a lot/batch code
 * (L11122026, L 11122026, L2027, or lot/date with / or \).
 * Never call this to override a real printed expiry.
 */
export function parseExpiryEncodedInLotCode(
  value: string | null | undefined,
): string | null {
  if (!value) return null;

  // lot/date or lot\date — works with or without a leading L.
  const fromSlash = parseExpiryAfterLotSlash(value);
  if (fromSlash) return fromSlash;

  if (!looksLikeLotCodeNotExpiry(value)) return null;
  const rest = stripLotLabelPrefix(value);
  if (!rest) return null;

  // Slash may remain after stripping the label (L268623/15.06.2027).
  const fromSlashRest = parseExpiryAfterLotSlash(rest);
  if (fromSlashRest) return fromSlashRest;

  // Digits / dotted date after L or "L " (L11.12.2026, L 11122026).
  const separated = parseLotDateFragment(rest);
  if (separated) return separated;

  return null;
}

/**
 * Warehouse lists often print a lone 0/1/- in Годност when there is no date.
 * That is not a calendar day — never treat it as expiry, and do not trust a
 * model ISO invented from it (e.g. "1" → 2001-01-31).
 */
export function isNonDateGodnostPlaceholder(
  value: string | null | undefined,
): boolean {
  if (!value) return false;
  const raw = value.trim();
  if (!raw) return false;
  if (/^\d$/.test(raw)) return true;
  return /^(0+|-+|\.+|n\/?a|няма|н\.?\s*п\.?)$/i.test(raw);
}

/** Drop OCR dates that are impossibly old for a live delivery / expiry list. */
export function isPlausibleDocumentExpiryYmd(
  ymd: string,
  now: Date = new Date(),
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const year = Number(ymd.slice(0, 4));
  if (year < 2000 || year > 2100) return false;
  const todayYmd = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("-");
  // More than ~5 years before "today" is almost always a model hallucination.
  const [y, m, d] = todayYmd.split("-").map(Number);
  const cutoff = new Date(Date.UTC(y! - 5, m! - 1, d!));
  const cutoffYmd = [
    cutoff.getUTCFullYear(),
    String(cutoff.getUTCMonth() + 1).padStart(2, "0"),
    String(cutoff.getUTCDate()).padStart(2, "0"),
  ].join("-");
  return ymd >= cutoffYmd;
}

function acceptResolvedExpiry(
  ymd: string | null | undefined,
): string | null {
  if (!ymd) return null;
  return isPlausibleDocumentExpiryYmd(ymd) ? ymd : null;
}

/**
 * Last resort when Godnost fields are empty but the product name still
 * carries the printed batch/date, e.g. "… парт.№:261203/2027-02-11".
 * Requires a lot marker or an ISO date so pack sizes like "1кг" stay ignored.
 */
export function recoverExpiryFromProductName(
  name: string | null | undefined,
): string | null {
  if (!name) return null;
  const raw = name.trim();
  if (!raw) return null;
  const marked = /парт|партид|\bлот\b|\blot\b|\bbatch\b/iu.test(raw);
  const iso = /\b\d{4}-\d{2}-\d{2}\b/.test(raw);
  if (!marked && !iso) return null;
  return acceptResolvedExpiry(pickPreferredDocumentExpiryYmd(raw));
}

/**
 * Prefer an explicit L… lot field; else an L… token glued after a printed date.
 * Bare compact digits in `lot` (170827) are often alternate Godnost encodings,
 * not production stamps.
 */
function lotHintForProduction(
  lot: string | null | undefined,
  printed: string | null | undefined,
): string | null {
  const trimmedLot = lot?.trim();
  if (trimmedLot && looksLikeLotCodeNotExpiry(trimmedLot)) return trimmedLot;
  const fromPrinted = printed?.match(/\b([LЛlл][^\s,;]+)/u);
  return fromPrinted?.[1] ?? null;
}

/**
 * Production / batch date embedded in a lot code (L25102026, L0710264008).
 * Used only for suspicion checks (alert) — never to rewrite Godnost.
 */
export function parseLotEmbeddedProductionYmd(
  lot: string | null | undefined,
): string | null {
  if (!lot) return null;
  return (
    parseLotCodeDigitEcho(lot) ??
    parseLotCodeDigitEcho(lot.split(/[/\\]/)[0] ?? lot)
  );
}

/**
 * True when a resolved Godnost date falls before a clear L-lot production
 * stamp (often means the model mixed lot "26" into a 2027 Godnost year).
 * Does NOT change the date — callers may alert for human review.
 */
export function isGodnostBeforeLotProduction(
  godnostYmd: string | null | undefined,
  lot: string | null | undefined,
  printed?: string | null,
): boolean {
  if (!godnostYmd || !/^\d{4}-\d{2}-\d{2}$/.test(godnostYmd)) return false;
  const production = parseLotEmbeddedProductionYmd(
    lotHintForProduction(lot, printed),
  );
  if (!production) return false;
  return godnostYmd < production;
}

/**
 * Resolve expiry for one OCR item.
 *
 * Rule: if any real calendar / Godnost date exists, always use it.
 * Lot-derived dates are last resort only (never preferred over a real date).
 *
 * NORMAL PATH (lot never wins here):
 * 1. Visible Godnost in expiryPrinted (DD.MM.YYYY, month.year, ISO, …)
 * 2. Visible calendar date standing beside the lot (slash, space, month.year)
 * 3. Model ISO expiryDate
 * 4. Compact Godnost / "Използвай до|преди" digits on the printed cell
 *
 * A pure ISO printed cell still yields to expiryDate later (day/month swap).
 * It does count as Godnost here, so a different date found only in the lot
 * cannot replace it.
 *
 * Values that merely restate compact digits from the lot (L260326 → 26.03.2026)
 * are lot echoes, not Godnost. Ignored while another real date exists.
 * A printed DD.MM.YYYY that happens to equal the lot day is kept when it is
 * the only Godnost on the row (lot L13112027-L1 next to 13.11.2027).
 *
 * LAST RESORT only when nothing above produced a date:
 * lot-encoded digits (L11122026, L: 020826, L2027, L13112027-L1) or compact digits on lot.
 */
export function resolveDocumentExpiry(
  expiryDate: string | null | undefined,
  expiryPrinted?: string | null | undefined,
  lot?: string | null | undefined,
): string | null {
  // Explicit non-date in Godnost (lone "1", "0", "-"): ignore model ISO.
  // Lot last-resort only when the lot itself looks like a real date code.
  if (isNonDateGodnostPlaceholder(expiryPrinted)) {
    if (isNonDateGodnostPlaceholder(lot)) return null;
    return acceptResolvedExpiry(parseExpiryEncodedInLotCode(lot));
  }

  // Echo = batch digits only. Bare compact on expiryPrinted is Godnost, not a lot.
  const lotDigitEcho =
    parseLotCodeDigitEcho(lot) ??
    (looksLikeLotCodeNotExpiry(expiryPrinted)
      ? parseLotCodeDigitEcho(expiryPrinted)
      : null);

  const isLotEcho = (ymd: string | null | undefined): boolean =>
    Boolean(ymd && lotDigitEcho && ymd === lotDigitEcho);

  // --- Real dates only (never lot-digit echoes) ---
  // ISO-only printed cells stay on the expiryDate swap-guard path, but they
  // are still a printed Godnost. A lot date must not replace them.
  const fromPrinted = parsePrintedExpiry(expiryPrinted);
  const printedRaw = expiryPrinted?.trim() ?? "";
  const fromPrintedIso = /^\d{4}-\d{2}-\d{2}$/.test(printedRaw)
    ? acceptResolvedExpiry(parseDocumentExpiry(printedRaw))
    : null;
  const lotAdjacent = extractLotAdjacentExpiryYmds(lot);
  const printedClear =
    fromPrinted && !isLotEcho(fromPrinted) ? fromPrinted : null;
  // ISO that only repeats the lot day is not Godnost; the date beside the lot can win.
  const printedIsoClear =
    fromPrintedIso &&
    !isLotEcho(fromPrintedIso) &&
    !lotAdjacent.includes(fromPrintedIso)
      ? fromPrintedIso
      : null;
  const visible = pickLatestExpiryYmd([
    printedClear,
    // Calendar date beside the lot is real Godnost only when printed Godnost is missing.
    ...(printedClear || printedIsoClear ? [] : lotAdjacent),
  ]);
  const acceptedVisible = acceptResolvedExpiry(visible);
  if (acceptedVisible) return acceptedVisible;

  const fromExpiryDate = parseDocumentExpiry(expiryDate);
  if (fromExpiryDate && !isLotEcho(fromExpiryDate)) {
    const accepted = acceptResolvedExpiry(fromExpiryDate);
    if (accepted) return accepted;
  }

  const fromPrintedLoose = parseDocumentExpiry(expiryPrinted);
  if (fromPrintedLoose && !isLotEcho(fromPrintedLoose)) {
    const accepted = acceptResolvedExpiry(fromPrintedLoose);
    if (accepted) return accepted;
  }

  const fromCompactPrinted = parseCompactExpiryFallback(expiryPrinted);
  if (fromCompactPrinted && !isLotEcho(fromCompactPrinted)) {
    const accepted = acceptResolvedExpiry(fromCompactPrinted);
    if (accepted) return accepted;
  }

  // --- Lot last resort (only when no real date exists) ---
  if (!isNonDateGodnostPlaceholder(lot)) {
    const fromLot = acceptResolvedExpiry(
      parseExpiryEncodedInLotCode(lot) ??
        parseExpiryEncodedInLotCode(expiryPrinted) ??
        parseCompactExpiryFallback(lot) ??
        parseLotCodeDigitEcho(lot),
    );
    if (fromLot) return fromLot;
  }

  // Printed Godnost can equal the lot day and still be the real date.
  // Keep it only after every other source failed (so a later ISO still wins).
  if (isLotEcho(fromPrinted) || isLotEcho(fromPrintedLoose)) {
    return acceptResolvedExpiry(fromPrinted ?? fromPrintedLoose);
  }
  return null;
}
