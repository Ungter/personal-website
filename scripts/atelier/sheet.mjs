// node scripts/atelier/sheet.mjs out.png <columns> <cell height> plate[:background][@zoom] …
// Contact sheet of finished plates. @zoom crops into the middle of the plate.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
const [out, cols, cell, ...items] = process.argv.slice(2);
const cells = items.map((item) => {
  const [, name, bg = "#8c93b8", zoom = "1"] = item.match(/^([^:@]+)(?::([^@]+))?(?:@(.+))?$/);
  const file = join(root, "art/plates", `${name}.svg`);
  const src = existsSync(file) ? pathToFileURL(file).href : "";
  return `<div style="background:${bg}"><img src="${src}" style="transform:scale(${zoom})"><i>${name}</i></div>`;
});
const html = `<style>body{margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);gap:6px;background:#ddd;font:12px sans-serif}div{position:relative;height:${cell}px;display:grid;place-items:center;overflow:hidden}img{max-width:97%;max-height:${cell - 14}px;width:auto;height:auto}i{position:absolute;left:4px;bottom:2px;background:#fff9;padding:0 4px}</style>${cells.join("")}`;

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await page.goto(pathToFileURL(join(root, "package.json")).href);
await page.setContent(html);
await page.waitForFunction(() => [...document.images].every((i) => i.complete), undefined, { timeout: 60000 });
await page.waitForTimeout(400);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
