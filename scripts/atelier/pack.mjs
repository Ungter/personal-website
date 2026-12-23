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
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright-core";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "../..");
const from = join(root, "art/plates");
const to = join(root, "public/ink");
const only = process.argv.slice(2);

/** Runs in the page: turns one SVG document into ops and a byte array. */
function encode(source) {
  const doc = document.createElement("div");
  doc.innerHTML = source;
  document.body.replaceChildren(doc);
  const svg = doc.querySelector("svg");
  const box = svg.getAttribute("viewBox").split(/[ ,]+/).map(Number);
  const size = [Number(svg.getAttribute("width")), Number(svg.getAttribute("height"))];
  const colors = [];
  const index = new Map();
  const bytes = [];
  const q = 2;

  const color = (css) => {
    if (!index.has(css)) {
      index.set(css, colors.length);
      colors.push(css);
    }
    return index.get(css);
  };
  const uint = (v) => {
    while (v > 127) {
      bytes.push((v & 127) | 128);
      v >>>= 7;
    }
    bytes.push(v);
  };
  const int = (v) => uint(v < 0 ? -2 * v - 1 : 2 * v);

  /** Drop points a stroke does not need: anything within `slack` of its chord. */
  const slack = Math.max(0.3, Math.min(0.8, (0.45 * box[2]) / size[0]));
  const simplify = (pts) => {
    if (pts.length < 3) return pts;
    const [a, b] = [pts[0], pts[pts.length - 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let [far, at] = [0, 0];
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const off = len ? Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / len : Math.hypot(p[0] - a[0], p[1] - a[1]);
      if (off > far) [far, at] = [off, i];
    }
    if (far <= slack) return [a, b];
    return [...simplify(pts.slice(0, at + 1)).slice(0, -1), ...simplify(pts.slice(at))];
  };

  /** Polylines of a path, or null when it needs real curves. */
  const polylines = (d) => {
    const t = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
    const subs = [];
    let [i, x, y, sx, sy, cmd] = [0, 0, 0, 0, 0, ""];
    let cur = null;
    const num = () => Number(t[i++]);
    const start = (nx, ny) => {
      cur = { pts: [[nx, ny]], closed: false };
      subs.push(cur);
      [x, y, sx, sy] = [nx, ny, nx, ny];
    };
    const to = (nx, ny) => {
      if (!cur) start(x, y);
      cur.pts.push([nx, ny]);
      [x, y] = [nx, ny];
    };
    while (i < t.length) {
      if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
      const rel = cmd === cmd.toLowerCase();
      const [ox, oy] = rel ? [x, y] : [0, 0];
      switch (cmd.toUpperCase()) {
        case "M": start(ox + num(), oy + num()); cmd = rel ? "l" : "L"; break;
        case "L": to(ox + num(), oy + num()); break;
        case "H": to(ox + num(), y); break;
        case "V": to(x, oy + num()); break;
        case "Z": if (cur) cur.closed = true; [x, y] = [sx, sy]; cur = null; break;
        case "Q": {
          const [ax, ay, bx, by] = [ox + num(), oy + num(), ox + num(), oy + num()];
          const [px, py] = [x, y];
          const n = Math.max(2, Math.min(7, Math.round((Math.hypot(ax - px, ay - py) + Math.hypot(bx - ax, by - ay)) / 9)));
          for (let k = 1; k <= n; k++) { const s = k / n; const u = 1 - s; to(u * u * px + 2 * u * s * ax + s * s * bx, u * u * py + 2 * u * s * ay + s * s * by); }
          break;
        }
        default: return null;
      }
    }
    return subs;
  };

  const hex = (css) => {
    const m = css.match(/[\d.]+/g)?.map(Number);
    if (!m || css === "none") return [null, 0];
    return [`#${m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`, m[3] ?? 1];
  };
  const matrix = (el) => {
    const m = el.transform?.baseVal?.consolidate()?.matrix;
    return m ? [m.a, m.b, m.c, m.d, m.e, m.f].map((v) => Number(v.toFixed(4))) : null;
  };
  const byRef = (value) => {
    const id = value?.match(/#([^)"']+)/)?.[1];
    return id ? doc.querySelector(`[id="${id}"]`) : null;
  };
  const outline = (el) => {
    const n = (k) => Number(el.getAttribute(k) ?? 0);
    if (el.tagName === "rect") return `M${n("x")} ${n("y")}h${n("width")}v${n("height")}h${-n("width")}Z`;
    if (el.tagName === "circle") return `M${n("cx") - n("r")} ${n("cy")}a${n("r")} ${n("r")} 0 1 0 ${2 * n("r")} 0a${n("r")} ${n("r")} 0 1 0 ${-2 * n("r")} 0Z`;
    return el.getAttribute("d") ?? "";
  };
  const gradient = (el, painted) => {
    const b = painted.getBBox();
    const n = (k, f) => { const v = el.getAttribute(k); return v === null ? f : v.endsWith("%") ? Number(v.slice(0, -1)) / 100 : Number(v); };
    return {
      line: [n("x1", 0), n("y1", 0), n("x2", 1), n("y2", 0)],
      box: el.getAttribute("gradientUnits") === "userSpaceOnUse" ? [0, 0, 1, 1] : [b.x, b.y, b.width, b.height],
      stops: [...el.querySelectorAll("stop")].map((s) => {
        const c = getComputedStyle(s);
        const [tone, a] = hex(c.stopColor);
        const o = s.getAttribute("offset") ?? "0";
        return [o.endsWith("%") ? Number(o.slice(0, -1)) / 100 : Number(o), tone, a * Number(c.stopOpacity)];
      }),
    };
  };

  // a group that is drawn twice is stored once
  const seen = new Map();
  const again = (el) => {
    if (!seen.has(el)) seen.set(el, walk(el.tagName === "g" ? el : { children: [el] }));
    return seen.get(el);
  };
  const walk = (parent) => {
    const ops = [];
    let run = null;
    for (const el of parent.children) {
      if (["defs", "clipPath", "mask", "linearGradient", "radialGradient", "style", "title"].includes(el.tagName)) continue;
      const css = getComputedStyle(el);
      const t = matrix(el);
      const clipEl = byRef(el.getAttribute("clip-path"));
      const maskEl = byRef(el.getAttribute("mask"));
      const opacity = Number(css.opacity);
      if (el.tagName === "g" || el.tagName === "use") {
        const target = el.tagName === "use" ? byRef(el.getAttribute("href")) : null;
        const kids = target ? again(target) : el.id ? again(el) : walk(el);
        const props = {};
        if (t) props.t = t;
        if (opacity < 1) props.a = opacity;
        if (clipEl) props.clip = [[...clipEl.children].map(outline).join(""), clipEl.children[0]?.getAttribute("clip-rule") ?? "nonzero"];
        if (maskEl) props.mask = walk(maskEl);
        run = null;
        if (Object.keys(props).length) ops.push(["g", props, kids]);
        else ops.push(...kids);
        continue;
      }
      const grad = byRef(el.getAttribute("fill"));
      const [fill, fa] = grad ? [null, 1] : hex(css.fill);
      const [stroke, sa] = css.stroke === "none" ? [null, 0] : hex(css.stroke);
      const alpha = opacity * (stroke ? sa * Number(css.strokeOpacity) : fa * Number(css.fillOpacity));
      const d = outline(el);
      const width = Number.parseFloat(css.strokeWidth);
      const both = fill && stroke;
      const subs = !t && !clipEl && !grad && !both && css.strokeDasharray === "none" && css.fillRule === "nonzero" && (fill || stroke) ? polylines(d) : null;
      if (subs) {
        if (!run) ops.push((run = ["s", bytes.length, 0]));
        run[2]++;
        uint(color(fill ?? stroke));
        // flags: 1 fill, 2 translucent, 4 butt caps
        const butt = !fill && css.strokeLinecap === "butt";
        bytes.push((fill ? 1 : 0) | (alpha < 0.995 ? 2 : 0) | (butt ? 4 : 0));
        if (alpha < 0.995) bytes.push(Math.round(alpha * 255));
        if (!fill) uint(Math.max(1, Math.round(width * 8)));
        uint(subs.length);
        let [px, py] = [0, 0];
        for (const sub of subs) {
          const pts = simplify(sub.pts).map(([a, b]) => [Math.round(a * q), Math.round(b * q)]).filter((p, k, l) => !k || p[0] !== l[k - 1][0] || p[1] !== l[k - 1][1]);
          int(pts[0][0] - px);
          int(pts[0][1] - py);
          [px, py] = pts[0];
          uint((pts.length - 1) * 2 + (sub.closed ? 1 : 0));
          let [lx, ly] = pts[0];
          for (const [a, b] of pts.slice(1)) {
            int(a - lx);
            int(b - ly);
            [lx, ly] = [a, b];
          }
        }
      } else if (d) {
        run = null;
        const op = ["d", d, grad ? gradient(grad, el) : fill, css.fillRule, stroke, width, alpha];
        const wrap = {};
        if (t) wrap.t = t;
        if (clipEl) wrap.clip = [[...clipEl.children].map(outline).join(""), "nonzero"];
        ops.push(Object.keys(wrap).length ? ["g", wrap, [op]] : op);
      }
    }
    return ops;
  };
  const ops = walk(svg);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.slice(i, i + 8192));
  return { head: { box, size, q, colors, ops }, data: btoa(bin) };
}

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
writeFileSync(
  join(root, "lib/ink/sizes.ts"),
  `// Written by scripts/atelier/pack.mjs. Plate sizes, for layout before the ink arrives.\nexport const SIZES = ${JSON.stringify(sizes, null, 2)} as const;\n\nexport type PlateName = keyof typeof SIZES;\n`,
);
console.log(`${(raw / 1048576).toFixed(1)} MB of SVG → ${(packed / 1048576).toFixed(2)} MB of ink`);
