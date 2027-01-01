/**
 * Refresh public homepage screenshots from current marketing captures.
 *   npx tsx scripts/refresh-landing-shots.ts
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import sharp from "sharp";

const ROOT = process.cwd();
const SHOTS = path.join(ROOT, "assets", "demo", "shots");
const LANDING = path.join(ROOT, "public", "landing");

async function toWebp(srcName: string, destName: string) {
  const src = path.join(SHOTS, srcName);
  const dest = path.join(LANDING, destName);
  await sharp(src)
    .resize({ width: 720, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(dest);
  console.log("wrote", dest);
}

async function writePreview() {
  const expiry = fs
    .readFileSync(path.join(SHOTS, "expiry.png"))
    .toString("base64");
  const temp = fs
    .readFileSync(path.join(SHOTS, "temperature.png"))
    .toString("base64");
  const health = fs
    .readFileSync(path.join(SHOTS, "health.png"))
    .toString("base64");
  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    html, body { margin: 0; width: 920px; height: 400px; overflow: hidden; }
    body {
      background:
        radial-gradient(circle at 20% 20%, rgba(52,211,153,0.22), transparent 42%),
        #07090b;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 18px;
      padding: 22px 24px 0;
      box-sizing: border-box;
      font-family: Segoe UI, sans-serif;
    }
    .phone {
      width: 168px;
      height: 342px;
      border-radius: 22px;
      overflow: hidden;
      border: 1px solid rgba(52,211,153,0.35);
      box-shadow: 0 18px 40px rgba(0,0,0,0.45);
      background: #000;
    }
    .phone img { width: 100%; display: block; }
    .phone.mid { transform: translateY(-16px); }
  </style>
</head>
<body>
  <div class="phone"><img src="data:image/png;base64,${expiry}" alt="" /></div>
  <div class="phone mid"><img src="data:image/png;base64,${temp}" alt="" /></div>
  <div class="phone"><img src="data:image/png;base64,${health}" alt="" /></div>
</body>
</html>`;

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: 920, height: 400 },
    deviceScaleFactor: 2,
  });
  await page.setContent(html, { waitUntil: "load" });
  const dest = path.join(LANDING, "preview-panel.png");
  await page.screenshot({ path: dest, type: "png" });
  await browser.close();
  console.log("wrote", dest);
}

async function main() {
  await toWebp("scan.png", "shot-scan.webp");
  await toWebp("document.png", "shot-document.webp");
  await toWebp("expiry.png", "shot-expiry.webp");
  await writePreview();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
