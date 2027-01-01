/**
 * Capture current app screens for the marketing deck.
 *   npx tsx scripts/capture-marketing-shots.ts
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, devices, request as playwrightRequest } from "playwright";
import sharp from "sharp";
import {
  assignUserViaApi,
  createProductViaApi,
  createStoreViaApi,
} from "../e2e/helpers/auth";
import { DEFAULT_PASSWORD, uniqueBarcode } from "../e2e/helpers/provision";

const BASE = process.env.DEMO_BASE_URL ?? "http://127.0.0.1:3001";
const LOCALE = process.env.MARKETING_LOCALE === "en" ? "en" : "bg";
const OUT =
  process.env.MARKETING_SHOTS_DIR ??
  path.join(
    process.cwd(),
    "assets",
    "demo",
    LOCALE === "en" ? "shots-en" : "shots",
  );
const USERNAME = "centar";
const PASSWORD = DEFAULT_PASSWORD;
const SKIP_SEED = process.env.MARKETING_SKIP_SEED === "1";
const ONLY = new Set(
  (process.env.MARKETING_ONLY ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean),
);

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

function ymdFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const SHELF = [
  { name: "Хляб Добруджа 650г", days: 0, qty: 4 },
  { name: "Кисело мляко Верея 2%", days: 1, qty: 12 },
  { name: "Прясно мляко Верея 3.6%", days: 2, qty: 8 },
  { name: "Кефир Боряна 400г", days: 3, qty: 6 },
  { name: "Шунка Наше Птиче", days: 4, qty: 3 },
  { name: "Кашкавал Балкан 400г", days: 6, qty: 5 },
  { name: "Яйца размер M / 10 бр.", days: 8, qty: 2 },
  { name: "Сирене БДС кофа 400г", days: 12, qty: 7 },
];

const CHECKLISTS = [
  "Сутрешна хигиена",
  "Проверка на витрината",
  "Лична хигиена на екипа",
];

async function ensureDemo() {
  const login = await playwrightRequest.newContext({ baseURL: BASE });
  const existing = await login.post("/api/auth/login", {
    data: { username: USERNAME, password: PASSWORD },
  });
  if (existing.ok()) {
    let storeId: string | undefined;
    let lastError = "";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const me = await login.get("/api/auth/me");
      const meText = await me.text();
      try {
        const meJson = JSON.parse(meText) as {
          user: { stores: { id: string }[] } | null;
        };
        storeId = meJson.user?.stores[0]?.id;
        if (storeId) break;
        lastError = `no store in ${meText.slice(0, 180)}`;
      } catch {
        lastError = `${me.status()} ${meText.slice(0, 180)}`;
      }
      await new Promise((r) => setTimeout(r, 800));
    }
    await login.dispose();
    if (!storeId) throw new Error(`Demo session failed: ${lastError}`);
    return { username: USERNAME, password: PASSWORD, storeId };
  }
  await login.dispose();

  const admin = await playwrightRequest.newContext({ baseURL: BASE });
  await admin.post("/api/auth/login", {
    data: { username: "admin", password: "admin123" },
  });
  const codeRes = await admin.post("/api/admin/registration-codes", {
    data: { note: "marketing deck capture" },
  });
  if (!codeRes.ok()) throw new Error(await codeRes.text());
  const { code } = (await codeRes.json()) as { code: { code: string } };
  await admin.dispose();

  const reg = await playwrightRequest.newContext({ baseURL: BASE });
  const created = await reg.post("/api/auth/register", {
    data: {
      username: USERNAME,
      password: PASSWORD,
      accountType: "retail",
      organizationName: "Магазин Център",
      registrationCode: code.code,
    },
  });
  if (!created.ok()) throw new Error(await created.text());
  const body = (await created.json()) as {
    user: { id: string; clientId: string };
  };
  await reg.dispose();

  const setup = await playwrightRequest.newContext({ baseURL: BASE });
  await setup.post("/api/auth/login", {
    data: { username: "admin", password: "admin123" },
  });
  const store = await createStoreViaApi(
    setup,
    body.user.clientId,
    "Магазин Център",
  );
  await assignUserViaApi(
    setup,
    body.user.id,
    body.user.clientId,
    [store.id],
    "OWNER",
  );
  await setup.dispose();
  return { username: USERNAME, password: PASSWORD, storeId: store.id };
}

async function seed(storeId: string) {
  const ctx = await playwrightRequest.newContext({ baseURL: BASE });
  const login = await ctx.post("/api/auth/login", {
    data: { username: USERNAME, password: PASSWORD },
  });
  if (!login.ok()) throw new Error(await login.text());

  const modules = await ctx.patch("/api/settings/modules", {
    data: {
      storeId,
      healthBooksAccount: true,
      healthBooks: true,
      dddAccount: true,
      ddd: true,
      incomingAccount: true,
      incomingConsent: true,
      temperatureAccount: true,
      temperature: true,
      checklistsAccount: true,
      checklists: true,
      analyticsAccount: true,
      analytics: true,
    },
  });
  if (!modules.ok()) {
    console.warn("modules patch", modules.status(), await modules.text());
  }

  const listed = await ctx.get(
    `/api/inventory?storeId=${encodeURIComponent(storeId)}&limit=50`,
  );
  if (listed.ok()) {
    const body = (await listed.json()) as { entries?: { id: string }[] };
    const ids = (body.entries ?? []).map((e) => e.id);
    if (ids.length) {
      await ctx.post("/api/inventory/bulk-remove", {
        data: { storeId, entryIds: ids, asWriteOff: false },
      });
    }
  }

  for (const item of SHELF) {
    const product = await createProductViaApi(ctx, uniqueBarcode(), item.name);
    const inv = await ctx.post("/api/inventory", {
      data: {
        storeId,
        productId: product.id,
        quantity: item.qty,
        expiryDate: daysFromNow(item.days),
      },
    });
    if (!inv.ok()) throw new Error(await inv.text());
  }

  const tempList = await ctx.get(
    `/api/temperature?storeId=${encodeURIComponent(storeId)}`,
  );
  if (tempList.ok()) {
    const body = (await tempList.json()) as {
      points?: { id: string; title: string }[];
    };
    for (const point of body.points ?? []) {
      await ctx.delete(`/api/temperature/${point.id}`);
    }
  }
  const fridge = await ctx.post("/api/temperature", {
    data: {
      storeId,
      title: "Млечен хладилник",
      kind: "fridge",
      minCelsius: 0,
      maxCelsius: 4,
    },
  });
  const freezer = await ctx.post("/api/temperature", {
    data: {
      storeId,
      title: "Фризер",
      kind: "freezer",
      minCelsius: -22,
      maxCelsius: -18,
    },
  });
  if (fridge.ok()) {
    const created = (await fridge.json()) as { point?: { id: string } };
    if (created.point?.id) {
      await ctx.post(`/api/temperature/${created.point.id}/complete`, {
        data: { completed: true, celsius: 3 },
      });
    }
  }
  if (!freezer.ok()) console.warn("freezer", await freezer.text());

  const tasks = await ctx.get(
    `/api/checklists?storeId=${encodeURIComponent(storeId)}`,
  );
  const existingTitles = new Set<string>();
  if (tasks.ok()) {
    const body = (await tasks.json()) as {
      tasks?: { id: string; title?: string }[];
    };
    const seen = new Set<string>();
    for (const row of body.tasks ?? []) {
      const title = row.title?.trim() ?? "";
      if (!title) continue;
      if (seen.has(title) || !CHECKLISTS.includes(title)) {
        await ctx.delete(`/api/checklists/${row.id}`);
        continue;
      }
      seen.add(title);
      existingTitles.add(title);
    }
  }
  for (const title of CHECKLISTS) {
    if (existingTitles.has(title)) continue;
    const created = await ctx.post("/api/checklists", {
      data: { storeId, title, recurrence: "daily", kind: "store_hygiene" },
    });
    if (!created.ok()) console.warn("checklist", title, await created.text());
  }

  const health = await ctx.get("/api/health-books");
  if (health.ok()) {
    const body = (await health.json()) as { people?: { name?: string }[] };
    const names = new Set((body.people ?? []).map((p) => p.name));
    const people = [
      { name: "Мария Георгиева", days: 40 },
      { name: "Иван Петров", days: 18 },
      { name: "Елена Стоянова", days: 90 },
    ];
    for (const person of people) {
      if (names.has(person.name)) continue;
      const created = await ctx.post("/api/health-books", {
        data: {
          name: person.name,
          expiresOn: ymdFromNow(person.days),
          storeIds: [storeId],
        },
      });
      if (!created.ok()) console.warn("health", await created.text());
    }
  } else {
    console.warn("health list", health.status(), await health.text());
  }

  const ddd = await ctx.post("/api/ddd", { data: { storeId } });
  if (!ddd.ok()) {
    console.warn("ddd", ddd.status(), await ddd.text());
  } else {
    const created = (await ddd.json()) as { visit?: { id: string } };
    if (created.visit?.id) {
      await ctx.patch(`/api/ddd/${created.visit.id}`, {
        data: {
          storeId,
          treatedOn: ymdFromNow(21),
          description: "Планова обработка",
        },
      });
    }
  }

  const listedAfter = await ctx.get(
    `/api/inventory?storeId=${encodeURIComponent(storeId)}&limit=50`,
  );
  if (listedAfter.ok()) {
    const body = (await listedAfter.json()) as { entries?: { id: string }[] };
    const first = body.entries?.[0]?.id;
    if (first) {
      await ctx.post("/api/inventory/bulk-remove", {
        data: { storeId, entryIds: [first], asWriteOff: true },
      });
    }
  }
  await ctx.dispose();
}

async function writeFakeMedia() {
  fs.mkdirSync(OUT, { recursive: true });
  const barcodePath = path.join(OUT, "fake-barcode.png");
  const docPath = path.join(OUT, "fake-document.png");
  const barcodeSvg = `
    <svg width="720" height="960" xmlns="http://www.w3.org/2000/svg">
      <rect width="720" height="960" fill="#d8d2c4"/>
      <rect x="90" y="180" width="540" height="600" rx="18" fill="#f7f4ee"/>
      <text x="360" y="250" text-anchor="middle" font-family="Arial" font-size="28" fill="#222">Верея</text>
      <text x="360" y="290" text-anchor="middle" font-family="Arial" font-size="20" fill="#444">Кисело мляко 2%</text>
      ${Array.from({ length: 42 }, (_, i) => {
        const x = 150 + i * 10;
        const w = i % 3 === 0 ? 6 : i % 2 === 0 ? 3 : 4;
        return `<rect x="${x}" y="360" width="${w}" height="220" fill="#111"/>`;
      }).join("")}
      <text x="360" y="620" text-anchor="middle" font-family="Arial" font-size="22" fill="#111">3800123456789</text>
      <text x="360" y="680" text-anchor="middle" font-family="Arial" font-size="18" fill="#333">Годно до 03.01.2027</text>
    </svg>`;
  const docSvg = `
    <svg width="1280" height="720" xmlns="http://www.w3.org/2000/svg">
      <rect width="1280" height="720" fill="#d8d1c2"/>
      <rect x="70" y="36" width="1140" height="648" fill="#fffef8"/>
      <text x="640" y="100" text-anchor="middle" font-family="Arial" font-size="36" fill="#111">СТОКОВА РАЗПИСКА</text>
      <text x="120" y="160" font-family="Arial" font-size="24" fill="#333">Доставчик: Млечни продукти ЕООД</text>
      <text x="120" y="200" font-family="Arial" font-size="24" fill="#333">Обект: Магазин Център</text>
      <text x="120" y="240" font-family="Arial" font-size="24" fill="#333">Дата: 01.01.2027</text>
      <line x1="120" y1="270" x2="1160" y2="270" stroke="#222"/>
      <text x="120" y="320" font-family="Arial" font-size="24" fill="#111">Кисело мляко Верея 2%          12 бр     02.01.2027</text>
      <text x="120" y="365" font-family="Arial" font-size="24" fill="#111">Прясно мляко Верея 3.6%         8 бр     03.01.2027</text>
      <text x="120" y="410" font-family="Arial" font-size="24" fill="#111">Кефир Боряна 400г               6 бр     04.01.2027</text>
      <text x="120" y="455" font-family="Arial" font-size="24" fill="#111">Кашкавал Балкан 400г            5 бр     07.01.2027</text>
      <text x="120" y="500" font-family="Arial" font-size="24" fill="#111">Сирене БДС кофа 400г            7 бр     13.01.2027</text>
      <text x="120" y="580" font-family="Arial" font-size="24" fill="#333">Приел: Магазин Център</text>
    </svg>`;
  await sharp(Buffer.from(barcodeSvg)).png().toFile(barcodePath);
  await sharp(Buffer.from(docSvg)).png().toFile(docPath);
  return { barcodePath, docPath };
}

async function dismiss(page: import("playwright").Page) {
  for (let i = 0; i < 4; i += 1) {
    const gotIt = page.getByRole("button", { name: /Разбрах|Got it/i }).first();
    if (await gotIt.isVisible().catch(() => false)) {
      await gotIt.click();
      await page.waitForTimeout(300);
      continue;
    }
    break;
  }
}

async function ensureLocale(page: import("playwright").Page) {
  const want = LOCALE === "en" ? "EN" : "БГ";
  const lang = page.locator("button").filter({ hasText: /^(БГ|EN)/ }).first();
  await lang.waitFor({ state: "visible", timeout: 20_000 }).catch(() => undefined);
  const label = ((await lang.textContent().catch(() => "")) || "").trim();
  if (label.startsWith(want)) return;
  if (label.startsWith("БГ") || label.startsWith("EN")) {
    await lang.click();
    const option = page.getByRole("option", { name: want });
    if (await option.isVisible().catch(() => false)) {
      await option.click();
      await page.waitForTimeout(600);
    }
  }
}

async function waitForReady(page: import("playwright").Page) {
  await page
    .locator(".document-processing-spinner")
    .first()
    .waitFor({ state: "hidden", timeout: 20_000 })
    .catch(() => undefined);
  await page.waitForTimeout(700);
}

async function overlayCamera(
  page: import("playwright").Page,
  imagePath: string,
) {
  await page.locator("video").first().waitFor({ state: "visible", timeout: 8_000 }).catch(() => undefined);
  const dataUrl = `data:image/png;base64,${fs.readFileSync(imagePath).toString("base64")}`;
  await page.evaluate((src) => {
    const videos = Array.from(document.querySelectorAll("video"));
    for (const video of videos) {
      const parent = video.parentElement;
      if (!parent) continue;
      parent.style.position = "relative";
      parent.style.overflow = "hidden";
      let img = parent.querySelector("img[data-demo-overlay]") as HTMLImageElement | null;
      if (!img) {
        img = document.createElement("img");
        img.setAttribute("data-demo-overlay", "1");
        parent.appendChild(img);
      }
      img.src = src;
      img.alt = "";
      img.style.cssText =
        "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:6;background:#111;";
      video.style.opacity = "0";
    }
  }, dataUrl);
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const media = await writeFakeMedia();
  const demo = await ensureDemo();
  if (!SKIP_SEED) await seed(demo.storeId);

  const phone = devices["Pixel 7"];
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  });
  const context = await browser.newContext({
    ...phone,
    locale: LOCALE === "en" ? "en-US" : "bg-BG",
    permissions: ["camera"],
  });
  await context.addCookies([
    { name: "expire365-locale", value: LOCALE, url: BASE },
  ]);
  const page = await context.newPage();
  await page.addInitScript(`
    try {
      localStorage.setItem("expire365-pwa-install-dismissed", String(Date.now()));
      localStorage.setItem("expire365-locale", "${LOCALE}");
      document.cookie = "expire365-locale=${LOCALE}; path=/";
    } catch (e) {}
  `);

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.evaluate(
    async ({ user, pass }) => {
      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: user, password: pass }),
      });
    },
    { user: demo.username, pass: demo.password },
  );

  const en = LOCALE === "en";
  const shots: {
    name: string;
    url: string;
    heading: RegExp;
    ready?: RegExp;
    camera?: "barcode" | "document";
    hubPage2?: boolean;
  }[] = [
    {
      name: "hub",
      url: `${BASE}/app?storeId=${demo.storeId}`,
      heading: en ? /Hello/ : /Здравей/,
      ready: en ? /Expiry/ : /Годност/,
    },
    {
      name: "expiry",
      url: `${BASE}/app/expiry?storeId=${demo.storeId}`,
      heading: en ? /Store Expiry List/ : /Списък с годност/,
      ready: /Кисело мляко/,
    },
    {
      name: "scan",
      url: `${BASE}/app/scan?storeId=${demo.storeId}`,
      heading: en ? /Scan item/ : /Сканирай/,
      ready: en ? /Confirm barcode|Start camera|Point at the barcode/ : /Потвърди баркода/,
      camera: "barcode",
    },
    {
      name: "document",
      url: `${BASE}/app/add-document?storeId=${demo.storeId}`,
      heading: en ? /Upload|Scan document/ : /Качване|Сканирай документ/,
      ready: en ? /Upload/ : /Качване/,
      camera: "document",
    },
    {
      name: "temperature",
      url: `${BASE}/app/temperature?storeId=${demo.storeId}`,
      heading: en ? /Temp\. log/ : /дневник/,
      ready: /Млечен хладилник/,
    },
    {
      name: "checklists",
      url: `${BASE}/app/checklists?storeId=${demo.storeId}`,
      heading: en ? /Tasks/ : /Задачи/,
      ready: /Сутрешна хигиена/,
    },
    {
      name: "analytics",
      url: `${BASE}/app/analytics?storeId=${demo.storeId}`,
      heading: en ? /Statistics/ : /Статистика/,
      ready: en ? /This week|Waste|Summary/ : /Накратко|Брак тази седмица/,
    },
    {
      name: "health",
      url: `${BASE}/app/health-books?storeId=${demo.storeId}`,
      heading: en ? /Health books/ : /Здравни книжки/,
      ready: /Иван Петров/,
    },
    {
      name: "ddd",
      url: `${BASE}/app/ddd?storeId=${demo.storeId}`,
      heading: en ? /DDD|Pest control/ : /ДДД/,
      ready: en ? /Next|Add|DDD/ : /Следващо|Добави|ДДД/,
    },
    {
      name: "incoming",
      url: `${BASE}/app/incoming?storeId=${demo.storeId}`,
      heading: en ? /Incoming control/ : /Входящ контрол/,
      ready: en ? /No documents|Add document/ : /Няма документи|Добави документ/,
    },
    {
      name: "regulatory",
      url: `${BASE}/app/regulatory?storeId=${demo.storeId}`,
      heading: en ? /Regulatory/ : /Регулаторен/,
      ready: en ? /Temperatures|Inspector pack/ : /Температури|Пакет за инспектор/,
    },
    {
      name: "schedule",
      url: `${BASE}/app/schedule?storeId=${demo.storeId}`,
      heading: en ? /Schedule/ : /График/,
    },
    {
      name: "hub2",
      url: `${BASE}/app?storeId=${demo.storeId}`,
      heading: en ? /Hello/ : /Здравей/,
      ready: en ? /Expiry/ : /Годност/,
      hubPage2: true,
    },
  ];

  const startFrom = process.env.MARKETING_START_FROM?.trim();
  let started = !startFrom;
  for (const shot of shots) {
    if (ONLY.size && !ONLY.has(shot.name)) continue;
    if (!started) {
      if (shot.name === startFrom) started = true;
      else continue;
    }
    await page
      .goto(shot.url, { waitUntil: "domcontentloaded" })
      .catch(async () => {
        await page.waitForTimeout(800);
        await page.goto(shot.url, { waitUntil: "domcontentloaded" });
      });
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    await ensureLocale(page);
    await dismiss(page);
    if (shot.name === "document") {
      const confirm = page.getByRole("heading", {
        name: en ? /Location confirmation/ : /Потвърждение на обект/,
      });
      await confirm.waitFor({ state: "visible", timeout: 12_000 }).catch(() => undefined);
      const yes = page.getByRole("button", { name: en ? "Yes" : "Да", exact: true }).first();
      if (await yes.isVisible().catch(() => false)) {
        await yes.click();
        await page.waitForTimeout(800);
      }
    }
    if (shot.name === "document") {
      await page.getByText(en ? /Upload/ : /Качване/).first().waitFor({
        state: "visible",
        timeout: 20_000,
      });
    } else if (shot.name === "regulatory") {
      const heading = page.getByRole("heading", { name: shot.heading }).first();
      const visible = await heading
        .waitFor({ state: "visible", timeout: 8_000 })
        .then(() => true)
        .catch(() => false);
      if (!visible) {
        console.log("skip regulatory: inspector screen is not available for the owner demo");
        continue;
      }
    } else {
      await page
        .getByRole("heading", { name: shot.heading })
        .first()
        .waitFor({ state: "visible", timeout: 20_000 });
    }
    if (shot.ready) {
      await page.getByText(shot.ready).first().waitFor({
        state: "visible",
        timeout: 20_000,
      });
    }
    await waitForReady(page);
    if (shot.ready) {
      await page.getByText(shot.ready).first().waitFor({
        state: "visible",
        timeout: 20_000,
      });
    }
    await waitForReady(page);
    if (shot.hubPage2) {
      const page2 = page.getByRole("button", { name: /Страница 2|Page 2/i });
      if (await page2.count()) {
        await page2.click();
        await page.waitForTimeout(700);
      }
    }
    if (shot.camera) {
      const start = page
        .getByRole("button", { name: /Стартирай камерата|Start camera/i })
        .first();
      if (await start.isVisible().catch(() => false)) {
        await start.click();
        await page.waitForTimeout(900);
      }
      await overlayCamera(
        page,
        shot.camera === "barcode" ? media.barcodePath : media.docPath,
      );
      await page.waitForTimeout(300);
    }
    await page.addStyleTag({
      content: "nextjs-portal{display:none!important}",
    });
    await waitForReady(page);
    if (shot.hubPage2) {
      await page
        .getByText(en ? /Statistics/ : /Статистика/)
        .first()
        .waitFor({ state: "visible", timeout: 8_000 });
    } else if (shot.ready) {
      await page.getByText(shot.ready).first().waitFor({
        state: "visible",
        timeout: 8_000,
      });
    }
    const dest = path.join(OUT, `${shot.name}.png`);
    await page.screenshot({ path: dest, fullPage: false });
    console.log("wrote", dest);
  }

  fs.writeFileSync(
    path.join(OUT, "demo-account.json"),
    JSON.stringify({ username: demo.username, storeId: demo.storeId }, null, 2),
  );

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
