/**
 * Professional product demo (English UI):
 * already signed in → hub → expiry → scan → document → HACCP screens → AI assistant → contact
 *
 *   npx tsx scripts/record-marketing-demo.ts
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  chromium,
  devices,
  request as playwrightRequest,
  type Page,
} from "playwright";

const BASE = process.env.DEMO_BASE_URL ?? "http://127.0.0.1:3001";
const OUT_DIR = path.join(process.cwd(), "assets", "demo");
const SHOTS = path.join(OUT_DIR, "shots");
const VIDEO_DIR = path.join(OUT_DIR, "_raw");
const USERNAME = "centar";
const PASSWORD = "password123";
const FFMPEG =
  process.env.FFMPEG_PATH ??
  path.join(
    process.env.TEMP ?? "",
    "expire365-ffmpeg",
    "node_modules",
    "ffmpeg-static",
    "ffmpeg.exe",
  );

async function pause(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

function logoDataUri(): string {
  const logoPath = path.join(process.cwd(), "public", "icons", "icon-192.png");
  return `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`;
}

async function showCard(
  page: Page,
  opts: { kicker: string; title: string; body: string; holdMs: number },
) {
  const logo = logoDataUri();
  await page.setContent(
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <style>
    html, body { margin: 0; height: 100%; }
    body {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      font-family: "Segoe UI", system-ui, sans-serif;
      background:
        radial-gradient(900px 500px at 20% 0%, #1f4a38 0%, transparent 55%),
        #0a0c0e;
      color: #f4f4f5;
      padding: 32px 24px;
      box-sizing: border-box;
      text-align: center;
    }
    img { width: 72px; height: 72px; object-fit: contain; margin-bottom: 18px; }
    .kicker { color: #34d399; font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
    h1 { font-size: 28px; line-height: 1.25; margin: 12px 0; }
    p { margin: 0; color: #d4d4d8; font-size: 16px; line-height: 1.5; max-width: 20rem; }
  </style>
</head>
<body>
  <img src="${logo}" alt="" />
  <div class="kicker">${opts.kicker}</div>
  <h1>${opts.title}</h1>
  <p>${opts.body}</p>
</body>
</html>`,
    { waitUntil: "domcontentloaded" },
  );
  await page.getByRole("heading", { name: opts.title }).waitFor({
    state: "visible",
    timeout: 8_000,
  });
  await pause(opts.holdMs);
}

async function hideChrome(page: Page) {
  await page
    .addStyleTag({ content: "nextjs-portal{display:none!important}" })
    .catch(() => undefined);
}

async function coverApp(page: Page) {
  await page
    .evaluate(
      "(() => { window.__demoRevealed = false; if (document.documentElement) document.documentElement.classList.add('demo-cover'); })()",
    )
    .catch(() => undefined);
}

async function revealApp(page: Page) {
  await page
    .evaluate(
      "(() => { window.__demoRevealed = true; if (document.documentElement) document.documentElement.classList.remove('demo-cover'); })()",
    )
    .catch(() => undefined);
}

async function ensureEnglish(page: Page) {
  const lang = page.locator("button").filter({ hasText: /^(БГ|EN)/ }).first();
  await lang.waitFor({ state: "visible", timeout: 2_000 }).catch(() => undefined);
  const label = ((await lang.textContent().catch(() => "")) || "").trim();
  if (label.startsWith("БГ")) {
    await lang.click({ force: true });
    const option = page.getByRole("option", { name: "EN" });
    if (await option.isVisible().catch(() => false)) {
      await option.click({ force: true });
      await pause(700);
    }
  }
}

async function waitReady(
  page: Page,
  text: RegExp,
  opts: { reveal?: boolean } = {},
) {
  await coverApp(page);
  await hideChrome(page);
  await ensureEnglish(page);
  await page.getByText(text).first().waitFor({ state: "visible", timeout: 20_000 });
  await page
    .locator(".document-processing-spinner, [role='status']")
    .first()
    .waitFor({ state: "hidden", timeout: 2_500 })
    .catch(() => undefined);
  await pause(300);
  if (opts.reveal !== false) {
    await revealApp(page);
    const stillCovered = await page
      .evaluate("document.documentElement.classList.contains('demo-cover')")
      .catch(() => false);
    if (stillCovered) await revealApp(page);
    await page.getByText(text).first().waitFor({ state: "visible", timeout: 8_000 });
  }
}

async function overlayCamera(
  page: Page,
  imagePath: string,
  fit: "cover" | "contain" = "cover",
) {
  const dataUrl = `data:image/png;base64,${fs.readFileSync(imagePath).toString("base64")}`;
  await page.locator("video").first().waitFor({ state: "visible", timeout: 12_000 });
  await page.evaluate(`(() => {
    document.querySelectorAll("video").forEach((video) => {
      video.style.opacity = "0";
      const parent = video.parentElement;
      if (parent) parent.style.background = "#161410";
    });
  })()`);
  await page.evaluate(`(() => {
    const src = ${JSON.stringify(dataUrl)};
    const fit = ${JSON.stringify(fit)};
    const w = window;
    w.__demoCamSrc = src;
    w.__demoCamFit = fit;
    const apply = () => {
      const current = w.__demoCamSrc;
      if (!current) return;
      const videos = document.querySelectorAll("video");
      for (let i = 0; i < videos.length; i += 1) {
        const video = videos[i];
        const rect = video.getBoundingClientRect();
        if (rect.width < 80 || rect.height < 80) continue;
        const parent = video.parentElement;
        if (!parent) continue;
        const pos = getComputedStyle(parent).position;
        if (pos === "static") parent.style.position = "relative";
        parent.style.overflow = "hidden";
        let img = parent.querySelector("img[data-demo-overlay]");
        if (!img) {
          img = document.createElement("img");
          img.setAttribute("data-demo-overlay", "1");
          parent.appendChild(img);
        }
        if (img.getAttribute("src") !== current) img.setAttribute("src", current);
        img.alt = "";
        img.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:" + (w.__demoCamFit || "cover") + ";z-index:6;background:#161410;";
        video.style.opacity = "0";
      }
    };
    apply();
    if (!w.__demoCamTimer) w.__demoCamTimer = window.setInterval(apply, 80);
  })()`);
  await page.waitForFunction(
    `(() => {
      const img = document.querySelector("img[data-demo-overlay]");
      if (!img || !img.complete || img.naturalWidth < 10) return false;
      const rect = img.getBoundingClientRect();
      return rect.width > 120 && rect.height > 160;
    })()`,
    undefined,
    { timeout: 8_000 },
  );
  const box = await page.locator("img[data-demo-overlay]").first().boundingBox();
  console.log(
    `Overlay ${path.basename(imagePath)} ${box ? `${Math.round(box.width)}x${Math.round(box.height)}` : "missing"}`,
  );
}

async function openHubTile(page: Page, label: RegExp) {
  const tile = page.locator("button.home-hub-tile").filter({ hasText: label }).first();
  if (await tile.count()) {
    await tile.click();
    return true;
  }
  return false;
}

async function main() {
  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  const account = JSON.parse(
    fs.readFileSync(path.join(SHOTS, "demo-account.json"), "utf8"),
  ) as { storeId: string };

  const api = await playwrightRequest.newContext({ baseURL: BASE });
  const login = await api.post("/api/auth/login", {
    data: { username: USERNAME, password: PASSWORD },
  });
  if (!login.ok()) throw new Error(await login.text());
  const state = await api.storageState();
  await api.dispose();

  const phone = devices["Pixel 7"];
  const browser = await chromium.launch({
    headless: true,
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  });

  const warm = await browser.newContext({
    ...phone,
    locale: "en-US",
    storageState: state,
  });
  await warm.addCookies([{ name: "expire365-locale", value: "en", url: BASE }]);
  const warmPage = await warm.newPage();
  for (const route of [
    `/app?storeId=${account.storeId}`,
    `/app/expiry?storeId=${account.storeId}`,
    `/app/scan?storeId=${account.storeId}`,
    `/app/add-document?storeId=${account.storeId}`,
    `/app/temperature?storeId=${account.storeId}`,
    `/app/checklists?storeId=${account.storeId}`,
    `/app/health-books?storeId=${account.storeId}`,
    `/app/assistant?storeId=${account.storeId}`,
  ]) {
    await warmPage.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 45_000 }).catch(() => undefined);
  }
  await warm.close();
  const context = await browser.newContext({
    ...phone,
    locale: "en-US",
    permissions: ["camera"],
    storageState: state,
    recordVideo: {
      dir: VIDEO_DIR,
      size: { width: phone.viewport!.width, height: phone.viewport!.height },
    },
  });
  await context.addCookies([
    { name: "expire365-locale", value: "en", url: BASE },
  ]);
  const page = await context.newPage();
  let completed = false;
  const coverLogo = logoDataUri();
  await page.setContent(
    "<!doctype html><html><body style='margin:0;background:#0a0c0e'></body></html>",
    { waitUntil: "domcontentloaded" },
  );
  await page.addInitScript(`(() => {
    try {
      localStorage.setItem("expire365-pwa-install-dismissed", String(Date.now()));
      localStorage.setItem("expire365-locale", "en");
      document.cookie = "expire365-locale=en; path=/";
    } catch (e) {}
    const style = document.createElement("style");
    style.textContent = "html.demo-cover,html.demo-cover body{background:#0a0c0e!important}html.demo-cover body{opacity:0!important}html.demo-cover::after{content:'';position:fixed;inset:0;background:#0a0c0e url(" + ${JSON.stringify(coverLogo)} + ") center/72px no-repeat;z-index:2147483646;pointer-events:none}nextjs-portal{display:none!important}";
    const boot = () => {
      if (!document.documentElement) return;
      if (!style.parentNode) document.documentElement.appendChild(style);
      if (location.pathname.indexOf("/app") === 0 && !window.__demoRevealed) {
        document.documentElement.classList.add("demo-cover");
      }
    };
    boot();
    const hide = () => {
      boot();
      document.querySelectorAll("nextjs-portal").forEach((node) => {
        node.style.display = "none";
      });
    };
    const start = () => {
      if (!document.documentElement) return;
      new MutationObserver(hide).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.documentElement) start();
    else document.addEventListener("DOMContentLoaded", start);
  })()`);

  try {
    console.log("Intro");
    await showCard(page, {
      kicker: "expire365",
      title: "Track expiry before it is too late",
      body: "Expiry, team, and HACCP records for stores.",
      holdMs: 3200,
    });

    console.log("Hub");
    await page.goto(`${BASE}/app?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await hideChrome(page);
    await ensureEnglish(page);
    await page
      .locator("button")
      .filter({ hasText: /^EN/ })
      .first()
      .waitFor({ state: "visible", timeout: 12_000 });
    await page
      .locator("button.home-hub-tile")
      .filter({ hasText: /Expiry/ })
      .first()
      .waitFor({ state: "visible", timeout: 20_000 });
    await revealApp(page);
    await pause(2200);
    const page2 = page.getByRole("button", { name: /Page 2/i }).first();
    if (await page2.count()) {
      await page2.click();
      await page
        .locator("button.home-hub-tile")
        .filter({ hasText: /Temp\. log|Health books|DDD|Statistics/ })
        .first()
        .waitFor({ state: "visible", timeout: 8_000 })
        .catch(() => undefined);
      await pause(2200);
      await page
        .getByRole("button", { name: /Page 1/i })
        .first()
        .click()
        .catch(() => undefined);
      await pause(900);
    }

    console.log("Expiry");
    await coverApp(page);
    if (!(await openHubTile(page, /Expiry/))) {
      await page.goto(`${BASE}/app/expiry?storeId=${account.storeId}`, {
        waitUntil: "domcontentloaded",
      });
    }
    await waitReady(page, /Кисело мляко/);
    await page.mouse.wheel(0, 280);
    await pause(1200);
    await page.mouse.wheel(0, -180);
    await pause(800);
    const item = page.getByText("Кисело мляко Верея 2%").first();
    await item.click();
    await page.getByText("Price reduced").first().waitFor({ state: "visible", timeout: 8_000 });
    await pause(2200);
    await page.keyboard.press("Escape");
    await pause(700);

    console.log("Scan");
    await page.goto(`${BASE}/app/scan?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await waitReady(page, /Confirm barcode|Start camera|Point at the barcode/, {
      reveal: false,
    });
    const startScan = page.getByRole("button", { name: /Start camera/i });
    const cameraAlreadyOn = await page.locator("video").first().isVisible().catch(() => false);
    if (!cameraAlreadyOn && (await startScan.isVisible().catch(() => false))) {
      await startScan.click({ force: true }).catch(() => undefined);
    }
    await page.locator("video").first().waitFor({ state: "visible", timeout: 12_000 });
    await overlayCamera(page, path.join(SHOTS, "fake-barcode.png"));
    await revealApp(page);
    await pause(2800);

    console.log("Document");
    await page.goto(`${BASE}/app/add-document?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await hideChrome(page);
    await ensureEnglish(page);
    const yes = page.getByRole("button", { name: "Yes", exact: true }).first();
    await yes.waitFor({ state: "visible", timeout: 10_000 }).catch(() => undefined);
    if (await yes.isVisible().catch(() => false)) {
      await yes.click();
    }
    await page.getByText("Upload").first().waitFor({ state: "visible", timeout: 15_000 });
    await overlayCamera(
      page,
      path.join(SHOTS, "fake-document-portrait.png"),
      "contain",
    );
    await revealApp(page);
    await pause(3200);

    console.log("Temperature");
    await page.goto(`${BASE}/app/temperature?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await waitReady(page, /Млечен хладилник/);
    await pause(1600);

    console.log("Tasks");
    await page.goto(`${BASE}/app/checklists?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await waitReady(page, /Сутрешна хигиена/);
    await page.getByText("Tasks").first().waitFor({ state: "visible", timeout: 8_000 });
    await pause(2800);

    console.log("Health");
    await page.goto(`${BASE}/app/health-books?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await waitReady(page, /Иван Петров/);
    await pause(2600);

    console.log("Assistant");
    await page.goto(`${BASE}/app/assistant?storeId=${account.storeId}`, {
      waitUntil: "domcontentloaded",
    });
    await waitReady(page, /AI assistant/);
    await page
      .getByRole("button", { name: "What expires soon?" })
      .waitFor({ state: "visible", timeout: 8_000 });
    await pause(1600);
    await page.getByRole("button", { name: "What expires soon?" }).click();
    await page.getByText("Looking that up…").waitFor({
      state: "visible",
      timeout: 8_000,
    }).catch(() => undefined);
    await page.getByText("Looking that up…").waitFor({
      state: "hidden",
      timeout: 50_000,
    });
    const unavailable = page.getByText("AI assistant is not available at the moment.");
    if (await unavailable.isVisible().catch(() => false)) {
      throw new Error("Assistant reply failed");
    }
    await page
      .locator("[data-testid='assistant-messages']")
      .getByText("What expires soon?")
      .waitFor({ state: "visible", timeout: 8_000 });
    const replyCount = await page
      .locator("[data-testid='assistant-messages'] > div")
      .count();
    if (replyCount < 2) {
      throw new Error("Assistant reply missing");
    }
    await pause(4200);

    console.log("Outro");
    await showCard(page, {
      kicker: "expire365.com",
      title: "Want a demo?",
      body: "expire365@gmail.com  ·  +359 887 628 654",
      holdMs: 4200,
    });
    completed = true;
  } catch (err) {
    console.error(err);
    throw err;
  } finally {
    const video = page.video();
    await page.close();
    await context.close();
    await browser.close();

    if (!video) {
      throw new Error("No video captured");
    }
    const rawPath = await video.path();
    const webm = path.join(OUT_DIR, "expire365-app-demo.webm");
    const mp4 = path.join(OUT_DIR, "expire365-app-demo.mp4");
    fs.copyFileSync(rawPath, webm);
    const converted = spawnSync(
      FFMPEG,
      [
        "-y",
        "-i",
        webm,
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        mp4,
      ],
      { stdio: "inherit" },
    );
    if (converted.status !== 0) {
      throw new Error("ffmpeg conversion failed");
    }
    if (!completed) {
      throw new Error("Demo recording did not finish");
    }
    const marketing = path.join(
      "E:\\Work_Home\\Projects\\Demo and marketing materials",
      "Demo - Expire365.mp4",
    );
    if (process.env.DEMO_COPY_MARKETING === "1") {
      fs.copyFileSync(mp4, marketing);
      console.log(`Copied to ${marketing}`);
    } else {
      console.log("Marketing copy skipped until QA");
    }
    try {
      fs.rmSync(VIDEO_DIR, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
    const mb = (fs.statSync(mp4).size / (1024 * 1024)).toFixed(2);
    console.log(`Demo video: ${mp4} (${mb} MB)`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
