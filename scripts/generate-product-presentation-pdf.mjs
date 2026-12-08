/**
 * Product presentation PDF (Bulgarian marketing deck).
 * Run: node scripts/generate-product-presentation-pdf.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import PDFDocument from "pdfkit";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outPath = path.join(root, "assets", "offers", "Expire365_Presentation.pdf");
const logoPath = path.join(root, "public", "landing", "brand-mark.png");
const shotExpiry = path.join(root, "assets", "offers", "preview", "shot-expiry.png");
const shotScan = path.join(root, "assets", "offers", "preview", "shot-scan.png");
const shotDoc = path.join(root, "assets", "offers", "preview", "shot-document.png");
const fontR = "C:/Windows/Fonts/arial.ttf";
const fontB = "C:/Windows/Fonts/arialbd.ttf";

const C = {
  bg: "#0b0b0d",
  card: "#16161a",
  line: "#2e2e36",
  text: "#f4f4f5",
  muted: "#a1a1aa",
  green: "#34d399",
  soft: "#1c1917",
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const doc = new PDFDocument({
  size: "A4",
  autoFirstPage: false,
  margins: { top: 0, bottom: 0, left: 0, right: 0 },
  info: {
    Title: "expire365: представяне на продукта",
    Author: "expire365",
    Subject: "Продуктова презентация",
  },
});
const stream = fs.createWriteStream(outPath);
doc.pipe(stream);

const W = 595.28;
const H = 841.89;
const L = 48;
const R = W - 48;
const CW = R - L;
const MAX_Y = H - 56;
let TOTAL = 9;
let pageNum = 0;

function addPaintedPage() {
  doc.addPage({ size: "A4", margin: 0 });
  doc.rect(0, 0, W, H).fill(C.bg);
  pageNum += 1;
}

function footer() {
  doc
    .moveTo(L, H - 48)
    .lineTo(R, H - 48)
    .strokeColor(C.line)
    .lineWidth(0.6)
    .stroke();
  doc.fillColor(C.muted).font(fontR).fontSize(8);
  doc.text("expire365.com", L, H - 36, { width: CW / 2, lineBreak: false });
  doc.text(`${pageNum} / ${TOTAL}`, L, H - 36, {
    width: CW,
    align: "right",
    lineBreak: false,
  });
}

function brandMark(x, y, size = 28) {
  if (fs.existsSync(logoPath)) {
    doc.image(logoPath, x, y, { width: size, height: size });
  }
}

function header(subtitle) {
  brandMark(L, 32, 32);
  doc.fillColor(C.green).font(fontB).fontSize(11).text("expire365", L + 42, 34, {
    lineBreak: false,
  });
  doc.fillColor(C.muted).font(fontR).fontSize(9).text(subtitle, L + 42, 50, {
    width: CW - 42,
    lineBreak: false,
  });
  doc
    .moveTo(L, 76)
    .lineTo(R, 76)
    .strokeColor(C.line)
    .lineWidth(0.6)
    .stroke();
  return 92;
}

function title(y, text, size = 16) {
  doc.fillColor(C.text).font(fontB).fontSize(size).text(text, L, y, {
    width: CW,
    lineBreak: false,
  });
  return y + size + 10;
}

function para(y, text, size = 10) {
  doc.fillColor(C.muted).font(fontR).fontSize(size).text(text, L, y, {
    width: CW,
    align: "left",
    lineGap: 2,
  });
  return doc.y + 8;
}

function bullets(y, items, size = 9.5) {
  for (const item of items) {
    if (y > MAX_Y - 18) break;
    doc.fillColor(C.green).font(fontB).fontSize(size).text("•", L, y, {
      lineBreak: false,
    });
    doc.fillColor(C.muted).font(fontR).fontSize(size).text(item, L + 12, y, {
      width: CW - 12,
      lineGap: 1.2,
    });
    y = doc.y + 5;
  }
  return y;
}

function featureCard(x, y, w, h, heading, body) {
  doc.roundedRect(x, y, w, h, 10).fill(C.card);
  doc
    .roundedRect(x, y, w, h, 10)
    .strokeColor(C.line)
    .lineWidth(0.7)
    .stroke();
  doc
    .fillColor(C.green)
    .font(fontB)
    .fontSize(10)
    .text(heading, x + 12, y + 12, { width: w - 24, lineBreak: false });
  doc
    .fillColor(C.muted)
    .font(fontR)
    .fontSize(8.5)
    .text(body, x + 12, y + 30, { width: w - 24, lineGap: 1.5 });
}

function tryImage(file, x, y, opts) {
  if (!fs.existsSync(file)) return false;
  try {
    doc.image(file, x, y, opts);
    return true;
  } catch {
    return false;
  }
}

// ——— 1 Cover ———
addPaintedPage();
brandMark((W - 96) / 2, 150, 96);
doc.fillColor(C.green).font(fontB).fontSize(28).text("expire365", L, 268, {
  width: CW,
  align: "center",
  lineBreak: false,
});
doc
  .fillColor(C.text)
  .font(fontB)
  .fontSize(16)
  .text("Край на изтеклите стоки и глобите от проверки", L, 310, {
    width: CW,
    align: "center",
  });
doc
  .fillColor(C.muted)
  .font(fontR)
  .fontSize(11)
  .text(
    "Система за управление на сроковете на годност за магазини и вериги",
    L,
    348,
    { width: CW, align: "center" },
  );
doc
  .fillColor(C.muted)
  .font(fontR)
  .fontSize(10)
  .text("Представяне на продукта  ·  декември 2026", L, 380, {
    width: CW,
    align: "center",
    lineBreak: false,
  });
doc.roundedRect(L + 40, 430, CW - 80, 78, 12).fill(C.card);
doc
  .fillColor(C.text)
  .font(fontR)
  .fontSize(10)
  .text(
    "Вече работи на живо в над 45 магазина.\nНе е демо проект. Готов инструмент за ежедневна работа на обекта.",
    L + 56,
    450,
    { width: CW - 112, align: "center", lineGap: 3 },
  );
footer();

// ——— 2 Problem ———
addPaintedPage();
let y = header("Проблемът в магазина");
y = title(y, "Управлението на сроковете на годност на ръка крие рискове", 14);
y = para(
  y,
  "Когато сроковете се водят в тетрадка или на отделни листове, екипът губи време, а бизнесът поема риск от брак и санкции.",
  10,
);
const gap = 12;
const cardW = (CW - gap * 2) / 3;
const cardH = 150;
const problems = [
  [
    "Ръчно записване",
    "Данните за сроковете се водят на хартия. Бавно е и лесно се пропускат редове.",
  ],
  [
    "Залежала стока",
    "Пропуснат срок означава пряка финансова загуба: намаление в последния момент или брак.",
  ],
  [
    "Глоби при проверки",
    "Засечена стока с изтекъл срок води до санкции и стрес за целия обект.",
  ],
];
problems.forEach(([h, b], i) => {
  featureCard(L + i * (cardW + gap), y, cardW, cardH, h, b);
});
y += cardH + 24;
y = para(
  y,
  "Нужен е общ екран за целия екип: какво изтича днес, утре и тази седмица, с ясна отговорност кой е добавил и кой е махнал.",
  10,
);
footer();

// ——— 3 Solution ———
addPaintedPage();
y = header("Решението: expire365");
y = title(y, "Дигитална система за сроковете на годност на едно място", 14);
y = bullets(y, [
  "Заменя тетрадките с точен списък по обект, с цветова спешност",
  "Работи на телефона на персонала. Без тежко обучение",
  "Собственикът вижда обектите, екипа и статистиката от едно място",
  "От тетрадка към контрол в реално време",
]);
y += 8;
const shotH = 280;
const shotW = 150;
const sx = L + (CW - shotW * 2 - 24) / 2;
if (!tryImage(shotExpiry, sx, y, { height: shotH })) {
  doc.roundedRect(sx, y, shotW, shotH, 16).fill(C.card);
}
if (!tryImage(shotScan, sx + shotW + 24, y, { height: shotH })) {
  doc.roundedRect(sx + shotW + 24, y, shotW, shotH, 16).fill(C.card);
}
footer();

// ——— 4 How it works ———
addPaintedPage();
y = header("Как работи приложението");
y = title(y, "Поток около ежедневната работа в магазина", 14);
const steps = [
  [
    "1. Въвеждане",
    "Баркод, ръчно, снимка без баркод, или скан на доставен документ (камера, галерия, PDF/Excel).",
  ],
  [
    "2. Преглед",
    "Списък Годност с търсене, периоди и спешност. Намаление на цена, брак и експорт при нужда.",
  ],
  [
    "3. Екип и контрол",
    "Роли (собственик, управител, персонал), действия с възможност за отмяна, чеклисти и задачи.",
  ],
];
steps.forEach(([h, b], i) => {
  featureCard(L, y, CW, 78, h, b);
  y += 90;
});
y = para(
  y,
  "Партида/лот се извлича от документите при OCR. Няма нужда от отделни рафтове и категории, за да тръгне контролът на сроковете.",
  9.5,
);
footer();

// ——— 5 Reminders ———
addPaintedPage();
y = header("Напомняния и известия");
y = title(y, "Сигнали навреме, преди стоката да изтече", 14);
y = bullets(y, [
  "Push известия на телефона на персонала и собственика",
  "Гъвкави прозорци за напомняне преди изтичане",
  "Време за реакция: намаление, преместване на щанд или друга продажба",
  "Новости в приложението: кратки съобщения за нови функции",
]);
y += 10;
doc.roundedRect(L, y, CW, 120, 12).fill(C.card);
doc
  .fillColor(C.green)
  .font(fontB)
  .fontSize(11)
  .text("Целта", L + 16, y + 18, { lineBreak: false });
doc
  .fillColor(C.muted)
  .font(fontR)
  .fontSize(10)
  .text(
    "Не просто списък, а навит ритъм: сутрин се вижда какво гори, следобед се чисти, а собственикът вижда дали обектът реално се гледа.",
    L + 16,
    y + 42,
    { width: CW - 32, lineGap: 2 },
  );
footer();

// ——— 6 Features that were missing from the old deck ———
addPaintedPage();
y = header("Какво покрива продуктът днес");
y = title(y, "Функции отвъд основния списък с годност", 14);
y = bullets(
  y,
  [
    "Сканиране на баркод + каталог с милиони артикули (име и снимка)",
    "Сканиране на документи с AI/OCR: много страници, корекция, партида, артикул",
    "Качване на документ като файл (PDF, Excel, CSV), не само снимка",
    "Намаление на цена, брак при премахване, експорт на списък (снимка/Excel)",
    "Екип: собственик, управител на обект, персонал; права за премахване",
    "Действия / дневник с отмяна от собственика (вкл. групова отмяна)",
    "Чеклисти по обект (дневни/седмични/месечни) и задачи с изпълнител",
    "Статистика за собственика: брак, намаления, пропуски, покритие по обект",
    "Списък за пазаруване / поръчки, график на смени, много обекти в един акаунт",
    "Прогресивно уеб приложение: икона на телефона, без магазин за приложения",
  ],
  9,
);
y += 6;
doc.roundedRect(L, y, CW, 72, 10).fill(C.card);
doc
  .fillColor(C.text)
  .font(fontR)
  .fontSize(9)
  .text(
    "Постоянно развитие: каталогът Новости има около 100+ описани подобрения, които се публикуват към потребителите след всяка вълна.",
    L + 14,
    y + 18,
    { width: CW - 28, lineGap: 2 },
  );
footer();

// ——— 7 Advantages + AI ———
addPaintedPage();
y = header("Предимства и AI");
y = title(y, "Предимства за бизнеса", 14);
const adv = [
  ["По-малко загуби", "По-малко брак и залежала стока чрез навременен преглед."],
  ["По-малко риск", "По-ясна готовност при проверки и контрол."],
  ["По-добър контрол", "Собственикът вижда обекти, екип и статистика."],
  ["По-малко ръчна работа", "По-бързо въвеждане: баркод, документ, мобилен екран."],
];
const aw = (CW - 12) / 2;
const ah = 88;
adv.forEach(([h, b], i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  featureCard(L + col * (aw + 12), y + row * (ah + 12), aw, ah, h, b);
});
y += 2 * (ah + 12) + 8;
y = title(y, "AI и оптично разпознаване", 13);
y = bullets(y, [
  "Камера към доставен документ: разпознаване на редове, срокове и партиди",
  "Каскада от модели с строги правила: по-малко налучкване на дати",
  "Добавяне със снимка, когато няма баркод",
  "Целта е по-малко ръчно писане, не замяна на персонала",
]);
footer();

// ——— 8 Who ———
addPaintedPage();
y = header("За кого е предназначен");
y = title(y, "Магазини и вериги с продукти със срок на годност", 14);
y = bullets(y, [
  "Отделни обекти и мрежи: всеки магазин вижда своята стока",
  "Лесен старт за персонала: телефон в джоба, без дълго обучение",
  "Пести време: по-малко тетрадки и дублирани списъци",
  "Пести пари: по-малко брак и по-ясна реакция преди изтичане",
  "Подходящ за Minimart и сходни формати, както и за самостоятелни магазини",
]);
y += 14;
if (tryImage(shotDoc, L + (CW - 160) / 2, y, { height: 300 })) {
  /* ok */
} else {
  doc.roundedRect(L + (CW - 160) / 2, y, 160, 300, 16).fill(C.card);
}
footer();

// ——— 9 CTA ———
addPaintedPage();
y = header("Следваща стъпка");
y = title(y, "Искате ли да видите expire365 във вашия магазин?", 15);
y = para(
  y,
  "Свържете се за кратка демонстрация на телефона и отговори на въпросите на екипа.",
  11,
);
y += 20;
doc.roundedRect(L, y, CW, 160, 14).fill(C.card);
doc
  .fillColor(C.green)
  .font(fontB)
  .fontSize(12)
  .text("Контакт", L + 20, y + 22, { lineBreak: false });
doc
  .fillColor(C.text)
  .font(fontR)
  .fontSize(12)
  .text(
    "Георги Николов\n0887 628 654\nexpire365@gmail.com\nhttps://expire365.com",
    L + 20,
    y + 48,
    { width: CW - 40, lineGap: 6 },
  );
y += 190;
doc.roundedRect(L, y, CW, 70, 12).fill(C.soft);
doc
  .fillColor(C.muted)
  .font(fontR)
  .fontSize(9.5)
  .text(
    "Можем да адаптираме демото към вашия обект: прием на стока, списък Годност, екип и статистика.",
    L + 16,
    y + 22,
    { width: CW - 32, lineGap: 2 },
  );
footer();

TOTAL = pageNum;
doc.end();
await new Promise((resolve, reject) => {
  stream.on("finish", resolve);
  stream.on("error", reject);
});
console.log(`Wrote ${outPath} (${pageNum} pages)`);
