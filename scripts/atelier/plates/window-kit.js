// Metal and ink for the first-screen plates. The metal is matcap-painted: the
// model is surveyed for normals, occlusion and cast light, then coloured by hand
// rules, because a physical render of polished metal goes smooth and plastic.
import { blend, P, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { expose, material, surface, THREE } from "../studio.js";

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const KINDS = { silver: 0x000000, gold: 0xff0000, iron: 0x00ff00, leaf: 0x0000ff, gem: 0xff00ff, petal: 0x00ffff };
const mats = {};
/** Every mesh carries only a name here; colour is decided in `metal`. */
export const stuff = (kind) => {
  if (!mats[kind]) {
    mats[kind] = material("silver");
    mats[kind].name = kind;
  }
  return mats[kind];
};

const film = (v) => 255 * Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)) ** (1 / 2.2);
const unfilm = (() => {
  const t = new Float32Array(256);
  let k = 0;
  for (let i = 0; i < 256; i++) {
    while (k < 4 && film(k) < i) k += 0.0005;
    t[i] = k;
  }
  return t;
})();

const RAMPS = {
  silver: ramp([[0, P.void], [0.16, "#0e1438"], [0.33, "#2a3468"], [0.48, "#5d6790"], [0.63, "#9da3ba"], [0.79, "#d9d6d0"], [1, P.chalk]]),
  gold: ramp([[0, "#0b0a22"], [0.18, "#26192c"], [0.36, "#5f3d20"], [0.55, "#a8742a"], [0.73, "#d9ab46"], [0.88, "#f0dc98"], [1, P.chalk]]),
  iron: ramp([[0, P.void], [0.24, "#0e153f"], [0.46, "#21317a"], [0.64, "#4c61b4"], [0.82, "#9aa7dc"], [1, "#eceaf0"]]),
  leaf: ramp([[0, P.void], [0.24, "#101a44"], [0.44, "#1f4262"], [0.62, "#477a90"], [0.8, "#9fb6c4"], [1, P.bone]]),
  gem: ramp([[0, P.void], [0.4, "#101a5c"], [0.68, "#2338a8"], [0.86, "#6470cc"], [0.95, "#b9b4dc"], [1, P.bone]]),
  petal: ramp([[0, "#161a4c"], [0.3, "#4a4c9c"], [0.55, "#8c8fd8"], [0.78, "#c4c4ee"], [1, P.chalk]]),
};

/**
 * Returns a study of `model` as painted metal. `light` is the key direction,
 * `patina` how much warm wear creeps in, `hammer` how uneven the surface is.
 */
export function metal(model, w, h, { res = 2, light = [-0.55, 0.62, 0.56], patina = 1, hammer = 1, seed = 5, gloss = 0.55, gain = 1, mask, grain } = {}) {
  const swap = (make) => {
    const cache = new Map();
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.userData.kind ??= o.material.name || "silver";
      if (!cache.has(o.userData.kind)) cache.set(o.userData.kind, make(o.userData.kind));
      o.material = cache.get(o.userData.kind);
    });
  };
  swap(() => new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }));
  const N = expose(model, w, h, { res, passes: 1 });
  swap((k) => new THREE.MeshBasicMaterial({ color: KINDS[k] ?? 0, side: THREE.DoubleSide }));
  const I = expose(model, w, h, { res, passes: 1 });
  swap(() => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }));
  const K = expose(model, w, h, { res, passes: 48, dome: 0, rim: 0, env: 0, keyDir: light });
  const D = expose(model, w, h, { res, passes: 96, key: 0, rim: 0, env: 0 });
  const { width: W, height: H } = N;
  const level = (img, q) => {
    const bins = new Uint32Array(256);
    let n = 0;
    for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] > 200) (bins[img.data[i + 1]]++, n++);
    let acc = 0;
    for (let b = 255; b >= 0; b--) if ((acc += bins[b]) > n * (1 - q)) return unfilm[b] || 1;
    return 1;
  };
  const [kTop, dTop] = [level(K, 0.96), level(D, 0.96)];
  const out = new ImageData(W, H);
  const [n1, n2, n3] = [noise2(seed), noise2(seed + 1), noise2(seed + 2)];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const [win, lamp] = [unit(light), unit([light[0] * -0.9 + 0.12, 0.05, 0.9])];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const a = N.data[i + 3];
      if (a < 6) continue;
      const [u, v] = [x / res, y / res];
      if (mask && !mask(u, v)) continue;
      const rough = n1.fbm(u / 9, v / 9, 4);
      const patch = n2.fbm(u / 46, v / 46, 4);
      let nx = unfilm[N.data[i]] * 2 - 1 + hammer * (0.2 * rough + 0.1 * n3(u / 2.6, v / 2.6));
      let ny = unfilm[N.data[i + 1]] * 2 - 1 + hammer * (0.2 * n2.fbm(u / 9 + 40, v / 9, 3) + 0.1 * n1(u / 2.6 + 9, v / 2.6));
      let nz = Math.max(0.02, unfilm[N.data[i + 2]] * 2 - 1);
      const l = Math.hypot(nx, ny, nz);
      nx /= l;
      ny /= l;
      nz /= l;
      const [rx, ry, rz] = [2 * nz * nx, 2 * nz * ny, 2 * nz * nz - 1];
      const occ = clamp(unfilm[D.data[i + 1]] / dTop);
      const key = clamp(unfilm[K.data[i + 1]] / kTop);
      const hot = smooth(0.78, 0.92, rx * win[0] + ry * win[1] + rz * win[2]);
      const side = smooth(0.9, 0.97, rx * lamp[0] + ry * lamp[1] + rz * lamp[2]);
      const band = Math.exp(-(((ry + 0.1 + 0.12 * patch) / 0.17) ** 2));
      const env = 0.2 + 1.05 * hot * (0.4 + 0.6 * key) + 0.42 * side + 0.34 * smooth(-0.1, 0.7, ry) - 0.3 * band * (1 - nz * 0.6) + 0.26 * smooth(-0.3, -0.85, ry);
      const clay = key * 0.72 + occ * 0.3;
      let t = (env * gloss + clay * (1 - gloss)) * (0.22 + 0.78 * smooth(0.02, 0.75, occ)) * gain;
      t += 0.1 * rough * hammer + 0.05 * patch - 0.22 * Math.max(0, n3.fbm(u / 5, v / 5, 3) - 0.22) * hammer;
      if (grain) t += grain(u, v, nz);
      t = clamp(t);
      t = t * 0.35 + 0.65 * smooth(0.08, 0.9, t);
      const [ir, ig, ib] = [I.data[i] > 110, I.data[i + 1] > 110, I.data[i + 2] > 110];
      const kind = ir ? (ib ? "gem" : "gold") : ig ? (ib ? "petal" : "iron") : ib ? "leaf" : "silver";
      if (kind === "leaf") t *= 0.84;
      let c = RAMPS[kind](t);
      if (kind === "silver" || kind === "iron") {
        // gilding survives in the hollows and where light bounces up off the floor
        const under = smooth(0.15, 0.75, -ny) * 0.95;
        const deep = smooth(0.62, 0.25, occ) * 0.75;
        const g = clamp((Math.max(under, deep) + 0.75 * patch + 0.25 * rough) * patina * (kind === "iron" ? 0.6 : 1));
        c = blend(c, RAMPS.gold(clamp(t * 1.02 + 0.07)), smooth(0.25, 0.8, g));
      } else if (kind === "gold") c = blend(c, RAMPS.silver(t), smooth(0.05, 0.5, patch + 0.3 * rough) * 0.75);
      else if (kind === "leaf") c = blend(c, patch > 0 ? P.violet : P.ochre, smooth(0.1, 0.5, Math.abs(patch)) * 0.4 * (1 - t));
      out.data[i] = c[0];
      out.data[i + 1] = c[1];
      out.data[i + 2] = c[2];
      out.data[i + 3] = a;
    }
  return out;
}

/** Sweep a relief along a path. at(s, d) places a point; z(s, d) is its height. */
export const sweep = (at, z, [s0, s1], [d0, d1], nu, nv, mat) =>
  surface((u, v) => {
    const [s, d] = [s0 + (s1 - s0) * u, d0 + (d1 - d0) * v];
    const p = at(s, d);
    return [p[0], p[1], z(s, d)];
  }, nu, nv, mat);

/**
 * A carved leaf from a to b: domed, with a raised rib, lobes that sweep toward
 * the tip with a flute down each, and a tip that rolls up off the ground.
 */
export function blade(a, b, width, mat, { lobes = 4, z = 0, roll = 0.3, sag = 0, dome = 0.26, cut = 0.4 } = {}) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const [tx, ty] = [dx / len, dy / len];
  return surface((t, v) => {
    const s = v * 2 - 1;
    const e = Math.abs(s);
    const env = Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.9)) ** 0.62 * (1 - 0.25 * t);
    const phase = (t * lobes) % 1;
    const bite = 1 - cut + cut * Math.sin(Math.PI * phase) ** 0.55;
    const half = (width / 2) * env * (e < 0.55 ? 1 : 1 + (bite - 1) * ((e - 0.55) / 0.45));
    const along = t * len * 0.88 + e * e * width * 0.3 * (1 - t * 0.6);
    const bow = sag * len * Math.sin(Math.PI * t);
    const flute = Math.cos((phase - 0.5) * TAU) * width * 0.045 * smooth(0.15, 0.6, e);
    const rib = width * (0.07 * Math.exp(-((s / 0.12) ** 2)) - 0.05 * Math.exp(-(((e - 0.24) / 0.1) ** 2)));
    const up = dome * width * env * (1 - e ** 2.2) + flute + rib + roll * len * 0.6 * Math.sin(Math.PI * clamp(t * 1.02 - 0.08)) ** 2 * t;
    return [a[0] + tx * along - ty * (s * half + bow), a[1] + ty * along + tx * (s * half + bow), z + up];
  }, 60, 22, mat);
}

// ── ink ───────────────────────────────────────────────────────────────────
const f1 = (v) => String(Math.round(v * 10) / 10);
/** Relative path through points, one decimal. */
export const trace = (pts, close = false, u = 10) => {
  let [px, py] = [Math.round(pts[0][0] * u), Math.round(pts[0][1] * u)];
  let d = "M" + px / u + " " + py / u;
  let first = true;
  for (const [x, y] of pts.slice(1)) {
    const [ix, iy] = [Math.round(x * u), Math.round(y * u)];
    if (ix === px && iy === py) continue;
    const [ax, ay] = [f1((ix - px) / u), f1((iy - py) / u)];
    d += (first ? "l" : ax[0] === "-" ? "" : " ") + ax + (ay[0] === "-" ? "" : " ") + ay;
    [px, py] = [ix, iy];
    first = false;
  }
  return d + (first ? "h0" : "") + (close ? "z" : "");
};
/** Collects marks by colour and weight so a thousand of them stay cheap. */
export function marks(u = 10) {
  const by = new Map();
  const put = (k, d) => by.set(k, (by.get(k) ?? "") + d);
  let n = 0;
  return {
    line: (pts, c, w = 1, o = 1) => (n++, put("s|" + c + "|" + f1(w) + "|" + o, trace(pts, false, u))),
    fill: (pts, c, o = 1) => (n++, put("f|" + c + "|0|" + o, trace(pts, true, u))),
    get count() { return n; },
    svg: () =>
      '<g stroke-linecap="round" stroke-linejoin="round">' +
      [...by].map(([k, d]) => {
        const [t, c, w, o] = k.split("|");
        const op = o === "1" ? "" : ' opacity="' + o + '"';
        return t === "f" ? '<path fill="' + c + '"' + op + ' d="' + d + '"/>' : '<path fill="none" stroke="' + c + '" stroke-width="' + w + '"' + op + ' d="' + d + '"/>';
      }).join("") + "</g>",
  };
}
/** Dark ground under the strokes, drawn in rows, so no gap shows the page through. */
export function ground(img, tone, step = 5) {
  const { width: w, height: h, data } = img;
  const solid = (x, y) => y >= 0 && y < h && data[(y * w + x) * 4 + 3] > 200;
  let d = "";
  let [px, py] = [0, 0];
  for (let y = step; y < h; y += step) {
    let from = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && solid(x, y) && solid(x, y - step) && solid(x, y + step);
      if (on && from < 0) from = x;
      else if (!on && from >= 0) {
        if (x - from > step * 2 + 2) {
          d += (d ? "m" : "M") + (from + step - px) + " " + (y - py) + "h" + (x - from - step * 2);
          [px, py] = [x - step, y];
        }
        from = -1;
      }
    }
  }
  return '<path stroke="' + tone + '" stroke-width="' + (step + 1) + '" d="' + d + '"/>';
}
/** Drops points a curve does not need. */
function ease(pts, tol) {
  if (pts.length < 3) return pts;
  const [p, q] = [pts[0], pts[pts.length - 1]];
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
  const l = Math.hypot(dx, dy) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < pts.length - 1; i++) {
    const e = Math.abs((pts[i][0] - p[0]) * dy - (pts[i][1] - p[1]) * dx) / l;
    if (e > far) [far, at] = [e, i];
  }
  return far < tol ? [p, q] : [...ease(pts.slice(0, at + 1), tol), ...ease(pts.slice(at), tol).slice(1)];
}
/** Same strokes, fewer bytes: straightened runs, short colours, neighbours chained by relative moves. */
export function thrift(body, tol = 0.9) {
  const sep = (v, first) => (v < 0 || first ? "" : " ") + v;
  return body.replace(/ d="([^"]+)"/g, (all, d) => {
    if (d.includes("h")) return all;
    const subs = d.split("M").slice(1).map((s) => {
      const n = s.match(/-?\d+/g).map(Number);
      const pts = [[n[0], n[1]]];
      for (let i = 2; i + 1 < n.length; i += 2) pts.push([pts[pts.length - 1][0] + n[i], pts[pts.length - 1][1] + n[i + 1]]);
      return ease(pts, tol);
    });
    let [cx, cy] = [0, 0];
    let o = "";
    while (subs.length) {
      let [b, q, back] = [0, Infinity, false];
      subs.forEach((s, i) => [s[0], s[s.length - 1]].forEach(([x, y], end) => { const e = Math.abs(x - cx) + Math.abs(y - cy); if (e < q) [q, b, back] = [e, i, end > 0]; }));
      let [s] = subs.splice(b, 1);
      if (back) s = [...s].reverse();
      o += (o ? "m" : "M") + sep(s[0][0] - cx, true) + sep(s[0][1] - cy);
      [cx, cy] = s[0];
      s.slice(1).forEach(([x, y], i) => { o += (i ? sep(x - cx) : "l" + (x - cx)) + sep(y - cy); [cx, cy] = [x, y]; });
      if (s.length < 2) o += "h0";
    }
    return ' d="' + o + '"';
  }).replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3/g, "#$1$2$3");
}
export const arcOf = (cx, cy, r, a0, a1, n = Math.max(3, Math.ceil((Math.abs(a1 - a0) * r) / 9))) =>
  Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a0 + ((a1 - a0) * i) / n) * r, cy + Math.sin(a0 + ((a1 - a0) * i) / n) * r]);
/** A graver's broken circle: arcs that skip, wobble and change weight. */
export function graved(m, cx, cy, r, tones, w, seed, { keep = 0.72, run = [0.15, 0.7] } = {}) {
  const k = rng(seed);
  for (let a = 0; a < TAU; ) {
    const da = k.range(...run);
    if (k() < keep) m.line(arcOf(cx, cy, r + k.gauss() * 0.5, a, Math.min(TAU, a + da * 0.92)), k.pick(tones), w * k.pick([0.6, 1, 1.4]));
    a += da;
  }
}

/**
 * A loaded brush dragged until it runs dry: parallel hairs that split and skip
 * toward the end of the stroke. width is a function of 0..1.
 */
export function brush(m, pts, width, r, { tones = ["#0c1030"], hair = 1.15, dry = 0.5, o = 1 } = {}) {
  const n = pts.length;
  const w = typeof width === "function" ? width : () => width;
  const most = Math.max(...pts.map((_, i) => w(i / (n - 1))));
  const count = Math.max(1, Math.round(most / hair));
  for (let h = 0; h < count; h++) {
    const u = count === 1 ? 0 : (h / (count - 1)) * 2 - 1;
    const start = Math.floor(r() * r() * n * 0.12);
    let run = [];
    const lay = () => {
      if (run.length > 1) m.line(ease(run, 0.14), r.pick(tones), hair * r.pick([0.9, 1.2, 1.5]), o);
      run = [];
    };
    for (let i = start; i < n; i++) {
      const t = i / (n - 1);
      const half = Math.max(0, w(t) / 2 - hair * 0.4);
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = u * half + r.gauss() * 0.1;
      run.push([pts[i][0] - ((b[1] - a[1]) / l) * off, pts[i][1] + ((b[0] - a[0]) / l) * off]);
      if (r() < dry * (0.03 + 0.16 * t * t) * (0.4 + Math.abs(u))) lay();
    }
    lay();
  }
}
/** Torn paper outline: slow wander plus fine tooth. */
export function torn(w, h, depth, seed, step = 7) {
  const n = noise2(seed);
  const bite = (t, k) => depth * (0.55 + 0.75 * n.fbm(t / 90, k, 2) + 0.4 * n(t / 9, k + 7) + 0.16 * n(t / 2.5, k + 3));
  const pts = [];
  for (let x = depth; x < w - depth; x += step) pts.push([x, bite(x, 1)]);
  for (let y = depth; y < h - depth; y += step) pts.push([w - bite(y, 2), y]);
  for (let x = w - depth; x > depth; x -= step) pts.push([x, h - bite(x, 3)]);
  for (let y = h - depth; y > depth; y -= step) pts.push([bite(y, 4), y]);
  return pts;
}

/** A thin turned ring drawn as an engraver would: dark edges, broken lights that follow the lamp. */
export function hoop(m, cx, cy, q, w, tones, seed, res = 1) {
  const r = rng(seed);
  const n = noise2(seed);
  const [dark, mid, lit, peak, under] = tones;
  const lay = (off, lw, c, keep, gate) => {
    for (let a = 0; a < TAU; ) {
      const da = r.range(30, 150) / q;
      const face = Math.cos(a + 2.25) ** 2 * 0.8 + 0.3 * n(a * 3, off);
      if (r() < keep && (!gate || face > gate)) m.line(ease(arcOf(cx * res, cy * res, (q + off * w + r.gauss() * 0.12 * w) * res, a, a + da * 1.04), 0.25), r.pick(c), Math.max(0.6, lw * w * res * r.range(0.8, 1.2)));
      a += da;
    }
  };
  lay(0, 1.12, dark, 1);
  lay(0.05, 0.72, mid, 0.97);
  lay(-0.22, 0.34, under, 0.66);
  lay(0.16, 0.36, lit, 0.7, 0.2);
  lay(0.2, 0.22, peak, 0.8, 0.52);
}
export const HOOPS = {
  gold: [["#0b0a22", "#26192c"], ["#a8742a", P.ochre, "#7d5a28"], [P.gold, "#d9ab46"], [P.straw, P.bone], [P.sienna, "#5f3d20", P.plum]],
  silver: [[P.void, "#0e1438"], [P.slate, "#7a84a8", "#46507e"], [P.ash, "#9da3ba"], [P.chalk, P.bone], [P.ochre, "#2a3468", "#7d5a28"]],
};
