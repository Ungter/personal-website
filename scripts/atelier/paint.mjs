// node scripts/atelier/paint.mjs [plate names…]
// Opens the atelier in Chrome, paints the named plates (all by default) and
// writes them to art/plates; pack.mjs then packs those for the page. `--study` also saves the lit study as a PNG.
import { createServer } from "node:http";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = join(here, "../..");
const args = process.argv.slice(2);
const study = args.includes("--study");
const wanted = args.filter((a) => !a.startsWith("--"));
const sheets = readdirSync(join(here, "plates")).filter((f) => f.endsWith(".js"));

const page0 = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
window.plates = {};
const errors = [];
for (const f of ${JSON.stringify(sheets)}) {
  try { Object.assign(window.plates, (await import("/scripts/atelier/plates/" + f)).default); } catch (e) { errors.push(f + ": " + e.stack); }
}
window.failed = errors;
window.ready = true;
</script>`;
const types = { ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/") return res.writeHead(200, { "content-type": "text/html" }).end(page0);
  try {
    const body = readFileSync(join(root, path));
    res.writeHead(200, { "content-type": types[extname(path)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
await new Promise((ok) => server.once("listening", ok));

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=d3d11"] });
const page = await browser.newPage();
page.on("console", (m) => m.type() === "error" && console.error("page:", m.text()));
page.on("pageerror", (e) => console.error("page:", e.message));
page.setDefaultTimeout(600000);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.ready);
for (const f of await page.evaluate(() => window.failed)) console.error(f);

const all = await page.evaluate(() => Object.keys(window.plates));
const names = wanted.length ? all.filter((n) => wanted.some((w) => n === w || (w.endsWith("*") && n.startsWith(w.slice(0, -1))))) : all;
for (const name of names) {
  const t0 = Date.now();
  try {
    const { svg, png, count } = await page.evaluate(
      async ({ name, study }) => {
        const out = await window.plates[name]();
        let png = null;
        if (study && out.study) {
          const c = new OffscreenCanvas(out.study.width, out.study.height);
          c.getContext("2d").putImageData(out.study, 0, 0);
          const buf = new Uint8Array(await (await c.convertToBlob()).arrayBuffer());
          png = "";
          for (let i = 0; i < buf.length; i += 8192) png += String.fromCharCode(...buf.subarray(i, i + 8192));
          png = btoa(png);
        }
        return { svg: out.svg, png, count: out.count };
      },
      { name, study },
    );
    writeFileSync(join(root, "art/plates", `${name}.svg`), svg);
    if (png) writeFileSync(join(process.env.EMPRYO_TMP ?? here, `study-${name}.png`), Buffer.from(png, "base64"));
    console.log(`${name.padEnd(18)} ${String(Math.round(svg.length / 1024)).padStart(5)} KB  ${String(count ?? "").padStart(6)} bristles  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } catch (e) {
    console.error(`${name}: ${e.message}`);
  }
}
await browser.close();
server.close();
