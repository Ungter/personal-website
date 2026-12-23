// node scripts/atelier/pack.mjs
// Packs every painted plate into public/ink/<name>.ink: the same strokes, as
// deltas in a gzipped byte stream, about a tenth of the SVG. The page replays
// them on a canvas at whatever size it needs (see lib/ink/).
//
// Layout after gunzip: u32 length of the JSON head, the head, then stroke data.
// Head: { box: viewBox, size: [w, h], q: units per px, colors, ops }.
// Ops:  ["s", offset, count]                         a run of simple paths
//       ["d", path, fill, rule, stroke, width, alpha] one path with curves
//       ["g", { t, a, clip, mask }, ops]              a group
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright-core";
import { encode } from "./encode.mjs";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
const from = join(root, "art/plates");
const to = join(root, "public/ink");
const only = process.argv.slice(2);

mkdirSync(to, { recursive: true });
const names = readdirSync(from).filter((f) => f.endsWith(".svg")).map((f) => f.slice(0, -4));
if (!only.length) rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
let [raw, packed] = [0, 0];
const sizes = {};
for (const name of names) {
  const svg = readFileSync(join(from, `${name}.svg`), "utf8");
  const [, w, h] = svg.match(/<svg[^>]* width="([\d.]+)" height="([\d.]+)"/);
  sizes[name] = [Number(w), Number(h)];
  if (only.length && !only.includes(name)) continue;
  const { head, data } = await page.evaluate(encode, svg);
  const json = Buffer.from(JSON.stringify(head));
  const length = Buffer.alloc(4);
  length.writeUInt32LE(json.length);
  const out = gzipSync(Buffer.concat([length, json, Buffer.from(data, "base64")]), { level: 9 });
  writeFileSync(join(to, `${name}.ink`), out);
  raw += svg.length;
  packed += out.length;
  console.log(`${name.padEnd(18)} ${String(Math.round(svg.length / 1024)).padStart(5)} KB → ${String(Math.round(out.length / 1024)).padStart(4)} KB`);
}
await browser.close();
// browsers keep ink for a day, so a repainted plate needs a new address
const edition = createHash("sha1");
for (const name of names) edition.update(readFileSync(join(to, `${name}.ink`)));
writeFileSync(
  join(root, "lib/ink/sizes.ts"),
  `// Written by scripts/atelier/pack.mjs. Plate sizes, for layout before the ink arrives.\nexport const SIZES = ${JSON.stringify(sizes, null, 2)} as const;\n\nexport type PlateName = keyof typeof SIZES;\n\n/** Changes with the paint. */\nexport const EDITION = "${edition.digest("hex").slice(0, 8)}";\n`,
);
console.log(`${(raw / 1048576).toFixed(1)} MB of SVG → ${(packed / 1048576).toFixed(2)} MB of ink`);
