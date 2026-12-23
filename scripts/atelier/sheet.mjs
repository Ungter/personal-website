// node scripts/atelier/sheet.mjs out.png <columns> <cell height> plate[:background][@zoom[,x,y]] …
// Contact sheet of finished plates, drawn from art/plates by the code the page
// uses (lib/ink), so this is what ships. @zoom crops: x and y, 0 to 1, say where.
// A plate may also be a relative path to an .svg, to compare against another version.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import { encode } from "./encode.mjs";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
const [out, cols, cell, ...items] = process.argv.slice(2);

const server = createServer((req, res) => {
  const file = join(root, "lib/ink", req.url.slice(1));
  if (req.url === "/") return res.writeHead(200, { "content-type": "text/html" }).end("<!doctype html>");
  if (!existsSync(file)) return res.writeHead(404).end();
  const js = readFileSync(file, "utf8");
  res.writeHead(200, { "content-type": "text/javascript" }).end(file.endsWith(".ts") ? stripTypeScriptTypes(js) : js);
}).listen(0);
await new Promise((ok) => server.once("listening", ok));

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
await page.goto(`http://localhost:${server.address().port}/`);
await page.evaluate(async ([cols, cell, count]) => {
  window.render = (await import("/render.ts")).render;
  const [w, rows] = [1800, Math.ceil(count / cols)];
  window.sheet = new OffscreenCanvas(w, rows * cell);
  window.g = window.sheet.getContext("2d");
  window.g.fillStyle = "#ddd";
  window.g.fillRect(0, 0, w, rows * cell);
}, [Number(cols), Number(cell), items.length]);

for (const [i, item] of items.entries()) {
  const [, name, bg = "#8c93b8", zoom = "1", x = "0.5", y = "0.5"] = item.match(/^([^:@]+)(?::([^@]+))?(?:@([^,]+)(?:,([^,]+),([^,]+))?)?$/);
  const file = name.endsWith(".svg") ? name : join(root, "art/plates", `${name}.svg`);
  if (!existsSync(file)) {
    console.error(`${name}: no such plate`);
    continue;
  }
  const { head, data } = await page.evaluate(encode, readFileSync(file, "utf8"));
  const ms = await page.evaluate(
    ({ head, data, i, cols, cell, name, bg, zoom, x, y }) => {
      const plate = { ...head, data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) };
      const { g } = window;
      const cw = 1800 / cols;
      const [w, h] = [cw - 6, cell - 6];
      const k = Math.min(w / head.size[0], h / head.size[1]) * zoom;
      const [pw, ph] = [Math.round(head.size[0] * k), Math.round(head.size[1] * k)];
      const start = performance.now();
      const art = window.render(plate, pw, ph, "fill");
      art.getContext("2d").getImageData(0, 0, 1, 1);
      const took = performance.now() - start;
      g.save();
      g.translate((i % cols) * cw, Math.floor(i / cols) * cell);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      const place = (size, room, at) => (size <= room ? (room - size) / 2 : Math.max(room - size, Math.min(0, room / 2 - size * at)));
      g.drawImage(art, place(pw, w, x), place(ph, h, y));
      g.fillStyle = "#fffc";
      g.fillRect(4, h - 20, name.length * 7 + 8, 16);
      g.fillStyle = "#000";
      g.font = "12px sans-serif";
      g.fillText(name, 8, h - 8);
      g.restore();
      return [pw, ph, Math.round(took)];
    },
    { head, data, i, cols: Number(cols), cell: Number(cell), name, bg, zoom: Number(zoom), x: Number(x), y: Number(y) },
  );
  const ink = gzipSync(Buffer.concat([Buffer.from(JSON.stringify(head)), Buffer.from(data, "base64")]), { level: 9 }).length;
  console.log(`${name.padEnd(18)} ${Math.round(ink / 1024)} KB of ink, ${ms[0]}×${ms[1]} drawn in ${ms[2]} ms`);
}
const png = await page.evaluate(async () => {
  const buf = new Uint8Array(await (await window.sheet.convertToBlob()).arrayBuffer());
  let s = "";
  for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
  return btoa(s);
});
writeFileSync(out, Buffer.from(png, "base64"));
await browser.close();
server.close();
