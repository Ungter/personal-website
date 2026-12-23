// Shared by the garden and cloud plates: pigment work done on a study before the
// brush reaches it, so colour already varies inside every passage.
import { blend } from "../../palette.js";
import { noise2 } from "../../painter.js";

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** sRGB 0..255 to the linear 0..1 that vertex colours want. */
export const lin = (c) => c.map((v) => (v / 255) ** 2.2);

/**
 * Break the colour of a study with drifting patches of other pigments, then
 * sharpen the local contrast so folds and overlaps read as drawn edges.
 */
export function pigment(img, { seed = 1, tones = [], scale = 90, amount = 0.3, crisp = 0.5, radius = 7, grain = 10, lift = 0 } = {}) {
  const { width: w, height: h, data: d } = img;
  const n = noise2(seed);
  const L = new Float32Array(w * h);
  const A = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    A[i] = d[i * 4 + 3] / 255;
    L[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) * A[i];
  }
  const [lb, ab] = [box(L, w, h, radius), box(A, w, h, radius)];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const k = i * 4;
      if (A[i] < 0.02) continue;
      let c = [d[k], d[k + 1], d[k + 2]];
      const l = L[i] / A[i];
      tones.forEach((t, j) => {
        const patch = n.fbm(x / scale + j * 13.7, y / scale - j * 7.1, 4);
        const m = smooth(0.04, 0.42, patch) * amount;
        if (m <= 0) return;
        const v = blend(c, t, m);
        // keep the value, change only the hue
        const dl = l - (0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2]);
        c = v.map((q) => q + dl * 0.8);
      });
      const edge = clamp((l - lb[i] / Math.max(0.02, ab[i])) * crisp, -52, 44);
      const g = n.fbm(x / 5, y / 5, 2) * grain + edge + lift;
      d[k] = c[0] + g;
      d[k + 1] = c[1] + g;
      d[k + 2] = c[2] + g;
    }
  return img;
}

function box(src, w, h, r) {
  const pass = (a, n, m, sn, sm) => {
    const b = new Float32Array(a.length);
    for (let j = 0; j < m; j++) {
      let acc = 0;
      const o = j * sm;
      for (let i = -r; i <= r; i++) acc += a[o + clamp(i, 0, n - 1) * sn];
      for (let i = 0; i < n; i++) {
        b[o + i * sn] = acc / (2 * r + 1);
        acc += a[o + Math.min(n - 1, i + r + 1) * sn] - a[o + Math.max(0, i - r) * sn];
      }
    }
    return b;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}

/** Draw over a study in plate units. */
export function touch(img, res, draw) {
  const c = new OffscreenCanvas(img.width, img.height);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.putImageData(img, 0, 0);
  g.scale(res, res);
  g.lineCap = g.lineJoin = "round";
  draw(g);
  return g.getImageData(0, 0, img.width, img.height);
}

/**
 * Same picture, fewer bytes: drops points a line can do without, writes colours
 * in three digits where they allow it, and gathers strokes of one colour and
 * width that lie close together in the stacking order. Brushed coats keep their
 * order: there a stroke's streaks have to stay on top of it.
 */
export function slim(body, eps = 0.75, reach = 260) {
  const head = body.slice(0, body.indexOf("<path"));
  const list = [];
  const brush = head.includes("data-brush");
  let near = new Map();
  let i = 0;
  for (const [, tone, width, d] of body.matchAll(/<path stroke="([^"]+)" stroke-width="([^"]+)" d="([^"]+)"\/>/g)) {
    if (++i % reach === 0) near = new Map();
    const short = tone.replace(/^#(.)\1(.)\2(.)\3$/, "#$1$2$3");
    const key = `${short}|${width}`;
    let s = "";
    for (const part of d.split("M").slice(1)) {
      if (part.includes("h0")) {
        s += `M${part}`;
        continue;
      }
      const nums = part.match(/-?\d+/g).map(Number);
      const pts = [[nums[0], nums[1]]];
      for (let k = 2; k + 1 < nums.length; k += 2) pts.push([pts.at(-1)[0] + nums[k], pts.at(-1)[1] + nums[k + 1]]);
      s += `M${pts[0][0]} ${pts[0][1]}l`;
      let from = pts[0];
      thin(pts, eps).slice(1).forEach(([x, y], k) => {
        const [ax, ay] = [x - from[0], y - from[1]];
        s += `${k && ax >= 0 ? " " : ""}${ax}${ay < 0 ? "" : " "}${ay}`;
        from = [x, y];
      });
    }
    const held = near.get(key);
    if (held && !brush) held.d += s;
    else {
      const e = { short, width, d: s };
      near.set(key, e);
      list.push(e);
    }
  }
  return `${head}${list.map((e) => `<path stroke="${e.short}" stroke-width="${e.width}" d="${e.d}"/>`).join("")}</g>`;
}
function thin(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / l;
    if (d > far) [far, at] = [d, i];
  }
  return far <= eps ? [a, b] : [...thin(pts.slice(0, at + 1), eps).slice(0, -1), ...thin(pts.slice(at), eps)];
}

/** Toned ground under the strokes, hatched in rows, so no gap shows the page. */
export function ground(img, tone, { cell = 6, inset = 5 } = {}) {
  const { width: w, height: h, data: d } = img;
  const on = (x, y) => x < 0 || x >= w || (y >= 0 && y < h && d[((y | 0) * w + (x | 0)) * 4 + 3] > 200);
  let s = "";
  for (let y = cell / 2; y < h; y += cell) {
    let from = -1;
    for (let x = 0; x <= w; x += 3) {
      const ok = x < w && on(x - inset, y) && on(x + inset, y) && on(x, y - inset - cell / 2) && on(x, y + inset + cell / 2) && on(x, y);
      if (ok && from < 0) from = x;
      if (!ok && from >= 0) {
        if (x - from > 3) s += `M${from} ${y}h${x - 3 - from}`;
        from = -1;
      }
    }
  }
  return `<path fill="none" stroke="${tone}" stroke-width="${cell + 1}" d="${s}"/>`;
}
