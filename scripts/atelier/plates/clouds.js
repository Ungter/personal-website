import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field } from "../studio.js";
import { clamp, ground, slim, smooth } from "./helpers/pigment.js";

const RES = 1.4;

/** A billow: one big lobe with smaller ones budding round its upper edge, and so on down. */
function billow(r, x, y, size, depth, out, tone, root = null, order = 0) {
  const me = { x, y, r: size, sy: r.range(0.8, 0.98), tone: tone + r.gauss() * 0.1, order, root };
  const top = root ?? me;
  out.push(me);
  if (!depth) return;
  const n = Math.round(size > 60 ? r.range(6, 8) : r.range(2.6, 4.6));
  for (let i = 0; i < n; i++) {
    const a = -Math.PI * (-0.04 + (1.08 * (i + r.range(0.05, 0.95))) / n);
    const k = size * r.range(0.36, 0.66);
    const reach = r() < 0.32 ? r.range(0.15, 0.5) : r.range(0.62, 0.9);
    const [cx, cy] = [x + Math.cos(a) * size * reach * 1.12, y + Math.sin(a) * size * reach * 0.86];
    billow(r, cx, cy, k, depth - 1, out, tone, top, order + 1 + (cy - y) / size + r.gauss() * 0.3);
  }
}

/** Lobes laid back to front, each lit on its crest and sinking into the mass below. */
function bank({ w, h, seed, tiers, wrap = 0, body, crest, line = 0.5, floor, ink, level = () => false }) {
  const n = noise2(seed);
  const col = new Float32Array(w * h * 3);
  const alpha = new Float32Array(w * h);
  const owner = new Int32Array(w * h);
  const placed = [null];
  for (const [t, tier] of tiers.entries()) {
    const r = rng(seed * 31 + t);
    const lobes = [];
    for (const [x, y, size] of tier.towers) billow(r, x, y, size, tier.depth ?? 2, lobes, r.range(-0.12, 0.12));
    lobes.sort((a, b) => (a.root ?? a).y - (b.root ?? b).y || a.order - b.order);
    const all = wrap ? lobes.flatMap((l) => [l, { ...l, x: l.x - wrap, copy: true }, { ...l, x: l.x + wrap, copy: true }]) : lobes;
    for (const l of all) {
      const id = placed.push(l) - 1;
      l.crest = tier.crest;
      l.phase = l.r * 7.3;
      const R = l.r * 1.3;
      const foot = l.root ? l.y + R : h / RES;
      const top = l.root ?? l;
      const wide = l.root ? R : R * 1.7;
      const [x0, x1, y0, y1] = [(l.x - wide) * RES, (l.x + wide) * RES, (l.y - R) * RES, foot * RES].map(Math.round);
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++)
        for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
          const [px, py] = [x / RES, y / RES];
          const [dx, dy] = [(px - l.x) / l.r, (py - l.y) / (l.r * l.sy)];
          // sampled round a cylinder when the bank has to tile
          const nx = wrap ? 9 * Math.cos((px / wrap) * 6.2832) + 40 : px / 60;
          const nz = wrap ? 9 * Math.sin((px / wrap) * 6.2832) + 40 : 0;
          const wob = n.fbm(nx * 1.6 + nz + l.r, py / 34 + nz * 0.7, 3);
          // a tower's own lobe runs on down into the bank instead of closing
          const d = (l.root || dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx) / (1 + 0.62 * dy)) * (1 + 0.12 * wob);
          if (d > 1.28) continue;
          const i = y * w + x;
          if (d > 1) {
            // the hollow a lobe casts on what stands behind it
            const s = 1 - 0.42 * smooth(1.28, 1, d) * smooth(0.5, -0.5, dy);
            for (let c = 0; c < 3; c++) col[i * 3 + c] = tier.hollow[c] + (col[i * 3 + c] - tier.hollow[c]) * s;
            continue;
          }
          const z = Math.sqrt(1 - d * d);
          const mott = n.fbm(nx * 2.4 - nz + 7, py / 22 + nz, 4);
          const mass = clamp((top.y - py) / top.r, -0.8, 1.3);
          const lit = clamp(0.2 + 0.2 * mass - 0.3 * clamp(dy, -1, 0.5) - 0.16 * dx + 0.1 * z + l.tone + mott * 0.5);
          let c = body(lit, t, px, py, mott);
          const up = smooth(-0.1, 0.85, -dy * 0.92 - dx * 0.38);
          const broken = smooth(-0.22, 0.16, n.fbm(nx * 1.3 + 3 + nz, py / 50 - 6 + nz, 3)) * smooth(-0.34, 0.1, n.fbm(nx * 7 + nz * 5, py / 9, 2) + 0.12);
          const k = up * broken * smooth(0.9 - 0.4 * (0.6 + wob), 0.93, d) * tier.crest * (0.45 + 0.7 * smooth(-0.1, 0.9, mass));
          c = blend(c, crest(clamp(0.45 + mott + 0.4 * up), px, py), clamp(k));
          // second contour inside the rim, the drawn scroll of a baroque cloud
          const ringAt = 0.74 + 0.07 * wob;
          c = blend(c, crest(0.25 + mott * 0.5, px, py), Math.exp(-(((d - ringAt) / 0.028) ** 2)) * up * broken * line * tier.crest);
          const keep = (l.root ? smooth(0.62, -0.3, dy + wob * 0.3) : 1) * smooth(1, 0.985, d);
          const a = alpha[i] > 0.5 ? keep : 1;
          for (let q = 0; q < 3; q++) col[i * 3 + q] += (c[q] - col[i * 3 + q]) * a;
          alpha[i] = 1;
          if (a > 0.5) owner[i] = id;
        }
    }
  }
  const img = field(w, h, (x, y) => {
    const i = y * w + x;
    return floor(x / RES, y / RES, [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], alpha[i], n);
  });
  const solid = (x, y) => x < 0 || x >= w || (y >= 0 && y < h && img.data[((y | 0) * w + (x | 0)) * 4 + 3] > 200);
  const lobe = (x, y) => placed[owner[(y | 0) * w + (x | 0)]];
  const round = (l, x, y) => [(x / RES - l.x) / l.r, (y / RES - l.y) / (l.r * l.sy)];
  return {
    img, under: underpaint(placed, img, solid), lines: contours(placed, owner, w, h, solid, ink, seed, Boolean(wrap)),
    /** Strokes roll round the billow they lie on, winding in a little; loose vapour drifts level. */
    flow: (x, y) => {
      const l = lobe(x, y);
      if (!l || level(x / RES, y / RES)) return 0.35 * n.fbm(x / 160, y / 60, 2);
      const [dx, dy] = round(l, x, y);
      if (dy > 0.5 || Math.hypot(dx, dy) < 0.2) return null;
      return Math.atan2(dy, dx) + Math.PI / 2 + 0.3 * n(x / 90, y / 90);
    },
    /** How far a stroke's end lies toward the light on the billow under its middle. */
    lit: (mid, x, y) => {
      const l = lobe(clamp(mid[0], 0, w - 1), clamp(mid[1], 0, h - 1));
      if (!l) return 0;
      const [dx, dy] = round(l, x, y);
      return -0.92 * dy - 0.38 * dx;
    },
  };
}

/** Flat silhouettes behind the strokes, so no gap between them shows the page. */
function underpaint(placed, img, solid) {
  const by = new Map();
  for (const l of placed.slice(1)) {
    const [x, y, k] = [l.x * RES, l.y * RES, l.r * RES * 0.78];
    const rim = Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.3927) * k, y + Math.sin(i * 0.3927) * k * l.sy]);
    if (l.r < 9 || x < 0 || x >= img.width || !rim.every(([a, b]) => solid(a, b))) continue;
    const i = ((y | 0) * img.width + (x | 0)) * 4;
    const tone = `#${[0, 1, 2].map((c) => (img.data[i + c] & 0xf0).toString(16).padStart(2, "0")).join("")}`;
    by.set(tone, `${by.get(tone) ?? ""}M${rim.map((p) => p.map(Math.round).join(" ")).join("L")}z`);
  }
  return [...by].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("");
}

/** One brushed line per entry, drawn in order: { tone, width, pts }. */
const strokes = (list) => {
  const d = (pts) => {
    let [x, y] = pts[0].map(Math.round);
    let s = `M${x} ${y}l`;
    for (const p of pts.slice(1)) {
      const [a, b] = p.map(Math.round);
      s += `${a - x} ${b - y} `;
      [x, y] = [a, b];
    }
    return s.trimEnd();
  };
  return `<g data-brush="1" fill="none" stroke-linecap="round" stroke-linejoin="round">${list.map((l) => `<path stroke="${l.tone}" stroke-width="${l.width}" d="${d(l.pts)}"/>`).join("")}</g>`;
};
const hex = (c) => `#${c.map((v) => Math.round(clamp(v, 0, 255) / 17).toString(16).repeat(2)).join("")}`;
const length = (pts) => pts.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
const half = (v) => Math.max(1, Math.round(v * 2) / 2);

/** Single touches of a small brush along the crests: pressed near the light, lifted down the turn. */
function contours(placed, owner, w, h, solid, ink, seed, tiled) {
  const out = [];
  placed.forEach((l, id) => {
    if (!l || l.copy || l.r < 11) return;
    const r = rng(seed + Math.round(l.phase * 100));
    const own = (x, y) => {
      const i = owner[y * w + (tiled ? (x + w) % w : x)];
      return i === id || (tiled && (i === id + 1 || i === id + 2));
    };
    for (const [at, share, load] of [[0.9, 0.95, 0.1], [0.79, 0.4, 0.07], [0.62, 0.2, 0.06]]) {
      if (r() > share * l.crest) continue;
      const right = r() < 0.68;
      const a0 = -Math.PI * (right ? r.range(0.52, 0.86) : r.range(0.36, 0.56));
      const a1 = a0 + (right ? 1 : -1) * Math.PI * r.range(0.26, 0.62);
      const steps = Math.max(6, Math.round(l.r * 0.3));
      const wave = r.range(0, 6);
      const tone = r.pick(ink);
      const full = l.r * load * RES * r.range(0.45, 1.4);
      const twin = r() < 0.4 && [r.pick(ink), r.range(0.9, 1.7), r.range(0.1, 0.3)];
      let run = [];
      let missed = 0;
      const flush = () => {
        const long = length(run);
        if (long > 20) {
          const width = half(clamp(full, 1.5, Math.min(8, long / 9)));
          out.push({ tone, width, pts: run });
          // a few hairs of the same brush touch down beside it
          const side = run.slice(Math.floor(run.length * (twin[2] ?? 0)));
          if (twin && side.length > 3) out.push({ tone: twin[0], width: half(width * 0.3), pts: side.map(([x, y]) => [x, y + width * twin[1]]) });
        }
        run = [];
      };
      for (let s = 0; s <= steps; s++) {
        const a = a0 + ((a1 - a0) * s) / steps;
        // the stroke winds inward as it lifts, a scroll rather than a parallel
        const k = l.r * (at + 0.025 * Math.sin(a * 4 + wave) - (at < 0.9 ? 0.2 : 0.07) * (s / steps) ** 2);
        const [x, y] = [Math.round((l.x + Math.cos(a) * k) * RES), Math.round((l.y + Math.sin(a) * k * l.sy) * RES)];
        const mine = (tiled || (x >= 0 && x < w)) && y >= 0 && y < h && own(x, y) && solid(x, y);
        if (mine) {
          run.push([x, y]);
          missed = 0;
        } else if (++missed > 1) flush();
      }
      flush();
    }
  });
  return out;
}

/**
 * Lays every stroke so that it leaves from its lit end and lifts into the
 * shadow, and leaves out dabs too short to have been dragged.
 */
const turn = (body, lit = () => 0) =>
  body.replace(/<path stroke="([^"]+)" stroke-width="([^"]+)" d="([^"]+)"\/>/g, (_, tone, width, d) => {
    const s = d.split("M").slice(1).map((part) => {
      const v = part.match(/-?\d+/g).map(Number);
      const pts = [[v[0], v[1]]];
      for (let k = 2; k + 1 < v.length; k += 2) pts.push([pts.at(-1)[0] + v[k], pts.at(-1)[1] + v[k + 1]]);
      if (length(pts) < Math.max(5, width * 1.9)) return "";
      const mid = pts[pts.length >> 1];
      if (lit(mid, ...pts.at(-1)) <= lit(mid, ...pts[0]) + 0.05) return `M${part}`;
      pts.reverse();
      return `M${pts[0].join(" ")}l${pts.slice(1).map(([x, y], k) => [x - pts[k][0], y - pts[k][1]].join(" ")).join(" ")}`;
    }).join("");
    return s && `<path stroke="${tone}" stroke-width="${width}" d="${s}"/>`;
  });

/** Stray touches: a few short drags of every size, following the form. */
function flecks(img, count, tones, seed, flow = () => 0) {
  const r = rng(seed);
  const out = [];
  for (let i = 0; i < count; i++) {
    const [x, y] = [r() * img.width, r() * img.height];
    const width = half(1 + 3 * r() ** 3);
    const a = (flow(x, y) ?? r.range(-0.5, 0.5)) + r.gauss() * 0.7;
    const long = 3 + width * r.range(1, 5);
    const end = [x + Math.cos(a) * long, y + Math.sin(a) * long];
    if ([[x, y], end].some(([u, v]) => u < 6 || v < 0 || u >= img.width - 6 || v >= img.height || img.data[((v | 0) * img.width + (u | 0)) * 4 + 3] < 200)) continue;
    const at = ((y | 0) * img.width + (x | 0)) * 4;
    out.push({ tone: hex(blend([img.data[at], img.data[at + 1], img.data[at + 2]], r.pick(tones), r.range(0.3, 0.75))), width, pts: [[x, y], end] });
  }
  return out;
}

const brush = (over = {}) => ({
  brush: true,
  layers: [
    { w: 34, len: [3, 6], tol: 0, gap: 0.55, jitter: 8, bristles: 4 },
    { w: 18, len: [4, 8], tol: 38, gap: 0.85, jitter: 9, bristles: 3 },
    { w: 9, len: [5, 11], tol: 72, gap: 1.25, jitter: 10, bristles: 2 },
    { w: 4, len: [6, 14], tol: 120, gap: 2.3, jitter: 9 },
  ],
  accents: ACCENT.night, accentRate: 0.15, accentMix: 0.42, sigma: 4, flowWeight: 5, edge: 0.34, seed: 5, quant: 17,
  ...over,
});
const done = (w, h, { img, under, lines, flow, lit }, options, count, tones) => {
  const p = paint(img, { ...options, flow });
  return { svg: plate(w, h, RES, under, turn(slim(p.body), lit), strokes(flecks(img, count, tones, options.seed, flow)), strokes(lines)), study: img, count: p.count };
};
const dims = (w, h) => ({ w: Math.round(w * RES), h: Math.round(h * RES) });
const rgb = (c) => blend(c, c, 0);
/** The foot of a bank: long level pulls that run dry past the last billows. */
const sweep = (seed, count, { from, to, y, tones, scatter = 15 }) => {
  const r = rng(seed);
  return strokes(Array.from({ length: count }, () => {
    const [at, long, sag] = [r.range(from, to), r.range(60, 200), r.gauss() * 4];
    const top = y + scatter * r.gauss();
    const pts = [0, 0.35, 0.7, 1].map((t) => [clamp(at + long * (t - 0.5), 12, 1088) * RES, Math.min(294, top + sag * Math.sin(t * 3.1) + r.gauss()) * RES]);
    return { tone: r.pick(tones), width: half(r.range(3, 13)), pts: r() < 0.5 ? pts.reverse() : pts };
  }));
};
/** Ragged lower and side edges, dragged sideways like a dry brush. `roll` lets the underside billow. */
const dissolve = (n, x, y, w, { bottom, side, roll = 0 }) => {
  const drag = n.fbm(x / 120, y / 7, 4);
  const lump = n.fbm(x / 70 + 5, y / 40, 3);
  const far = Math.min(x, w - x) + drag * 90 + lump * 60 - 1.5 * Math.max(0, y - bottom + 62);
  return y + drag * 34 + lump * 40 + roll * n.fbm(x / 64 - 9, 4, 2) < bottom && far > side;
};

export default {
  "cloud-a"() {
    const [w, h] = [1100, 300];
    const deep = ramp([[0, "#080d2c"], [0.28, "#101b58"], [0.55, "#1d3296"], [0.8, "#3450c2"], [1, "#6a78d2"]]);
    const teal = ramp([[0, "#0c1a44"], [0.35, "#1a4472"], [0.7, "#2f7f97"], [1, "#7fb0b4"]]);
    const gilt = ramp([[0, "#6e4a3c"], [0.35, "#a8702c"], [0.65, "#d09a3c"], [0.88, "#e4c07a"], [1, "#e8cfc4"]]);
    const cloud = bank({
      ...dims(w, h), seed: 4, level: (x, y) => y > 254 || x > 992, ink: [P.ochre, "#d9a64e", "#b9772f", P.midnight, "#e8cfc4"],
      tiers: [
        { crest: 0.8, hollow: rgb("#070b26"), towers: [[190, 160, 60], [335, 132, 92], [560, 168, 72], [715, 142, 92], [890, 172, 62]] },
        { crest: 1, hollow: rgb("#070b26"), towers: [[96, 232, 36], [240, 210, 66], [450, 198, 80], [625, 222, 58], [810, 206, 76], [985, 234, 38]] },
        { crest: 0.75, hollow: rgb("#0a1440"), depth: 1, towers: [[170, 262, 40], [360, 262, 46], [530, 262, 44], [720, 266, 42], [900, 262, 44]] },
      ],
      body: (l, t, px, py, m) => blend(deep(l), teal(l), t === 2 ? 0.55 + m : clamp(smooth(150, 280, py) * 0.5 + m * 0.8, 0, 0.7)),
      crest: (v) => gilt(v),
      floor: (x, y, c, a, n) => [...c, a && dissolve(n, x, y, w, { bottom: 278, side: 34 }) ? 255 : 0],
    });
    cloud.under = sweep(3, 58, { from: 110, to: 930, y: 262, tones: ["#0c1a44", "#101b58", "#133058", "#080d2c", "#17406a"] }) + cloud.under;
    return done(w, h, cloud, brush(), 130, [P.periwinkle, P.midnight, P.ochre]);
  },
  "cloud-b"() {
    const [w, h] = [1100, 300];
    const deep = ramp([[0, "#080b28"], [0.25, "#151a4e"], [0.5, "#2c2f76"], [0.75, "#4d4a96"], [1, "#7b74b8"]]);
    const cold = ramp([[0, "#3a3f82"], [0.5, "#6f79c0"], [0.85, "#98a2dc"], [1, "#c4bdd6"]]);
    const cloud = bank({
      ...dims(w, h), seed: 11, line: 0.35, level: (x, y) => y > 264 || Math.abs(x - 541) > 352, ink: [P.periwinkle, "#6f79c0", "#b9a9c8", P.void],
      tiers: [
        { crest: 0.8, hollow: rgb("#060820"), towers: [[280, 186, 58], [460, 140, 88], [650, 172, 70], [830, 200, 46]] },
        { crest: 0.9, hollow: rgb("#060820"), towers: [[150, 248, 24], [350, 216, 62], [560, 214, 72], [745, 230, 52], [930, 250, 22]] },
      ],
      body: (l, t, px, py, m) => blend(deep(l), P.plum, clamp(m * 1.3, 0, 0.6)),
      crest: (v) => cold(v),
      floor: (x, y, c, a, n) => [...c, a && Math.abs(x - 541 + 30 * n.fbm(y / 40, 2, 2)) < 368 && dissolve(n, x, y, w, { bottom: 254, side: 90, roll: 74 }) ? 255 : 0],
    });
    // wisps trailing off either end: long level pulls that run dry before the edge
    const r = rng(12);
    const wisps = Array.from({ length: 74 }, (_, i) => {
      const right = i % 5 > 1;
      const near = r() ** 1.4;
      const x = right ? 1080 - 165 * near : 20 + 250 * near;
      const long = r.range(50, 190) * (right ? -1 : 1);
      const y = clamp(222 + r.gauss() * (16 + 34 * near) + (right ? -6 : 10), 194 + 8 * r(), 258);
      const at = (t) => [clamp(x + long * t, 8, 1092) * RES, (y + 13 * Math.sin((x + long * t) / 74 + near) + r.gauss() * 2) * RES];
      const pts = [at(0), at(0.33), at(0.66), at(1)];
      return { tone: hex(blend(deep(r.range(0.4, 0.95)), P.plum, r.range(0, 0.4))), width: half(r.range(2, 12) * (0.5 + 0.5 * near)), pts: r() < 0.75 ? pts.reverse() : pts };
    });
    cloud.under = strokes(wisps) + sweep(9, 46, { from: 200, to: 890, y: 243, scatter: 27, tones: ["#0a0d2e", "#11143c", "#1b1a48", "#2c2f76"] }) + cloud.under;
    return done(w, h, cloud, brush({ seed: 8, accents: [P.violet, P.plum, P.navy, P.teal, P.periwinkle] }), 110, [P.periwinkle, P.midnight, P.violet]);
  },
  "cloud-pale"() {
    const [w, h] = [1100, 300];
    const pale = ramp([[0, "#8f93b8"], [0.25, "#aeb3cd"], [0.5, "#c9ccd9"], [0.75, "#dedde0"], [1, "#efeade"]]);
    const cream = ramp([[0, "#dcb9bd"], [0.4, "#ead3cb"], [0.75, "#f5efe2"], [1, "#fbf8ef"]]);
    const paper = rgb("#eceae6");
    const { img, under, lines, flow, lit } = bank({
      ...dims(w, h), seed: 21, wrap: w, line: 0.45, ink: ["#8d92b8", "#a59cc4", "#ffffff", "#fbf4e6", "#c3a4ae"],
      tiers: [
        { crest: 0.95, hollow: rgb("#8286ae"), towers: [[120, 170, 62], [300, 150, 80], [520, 178, 60], [690, 140, 84], [900, 160, 74], [1040, 186, 50]] },
        { crest: 1, hollow: rgb("#9598bb"), towers: [[30, 222, 50], [210, 216, 64], [420, 210, 70], [600, 224, 56], [790, 214, 68], [980, 222, 58]] },
        { crest: 0.8, hollow: rgb("#b4b6cc"), depth: 1, towers: [[110, 262, 44], [320, 262, 48], [510, 264, 44], [700, 264, 48], [890, 262, 46], [1080, 264, 40]] },
      ],
      body: (l, t, px, py, m) => blend(blend(pale(l), P.blush, clamp(m * 1.1, 0, 0.45)), P.violet, clamp(-m * 0.5, 0, 0.14)),
      crest: (v) => cream(v),
      floor: (x, y, c, a, n) => {
        const drag = n.fbm(5 * Math.cos((x / w) * 6.2832) + 30, y / 9 + 5 * Math.sin((x / w) * 6.2832), 3);
        const k = smooth(196, 262, y + drag * 26);
        return [...(a ? blend(c, paper, k) : paper), a || y > 236 ? 255 : 0];
      },
    });
    const soft = brush({ seed: 14, quant: 8, accents: [P.blush, P.ash, "#b7a9cc", "#a9c0c8", P.chalk], accentRate: 0.14, accentMix: 0.24 });
    const main = paint(img, { ...soft, flow });
    // The strip over the seam is painted once and laid on both edges, so the
    // same strokes leave on the right and arrive on the left.
    const m = Math.round(70 * RES);
    const n = noise2(3);
    const home = (x) => (x - m + img.width) % img.width;
    const strip = field(m * 2, img.height, (x, y) => {
      const i = (y * img.width + home(x)) * 4;
      const inside = Math.abs(x - m) < m * (0.74 + 0.4 * n.fbm(y / 26, x > m ? 4 : 9, 3));
      return [img.data[i], img.data[i + 1], img.data[i + 2], inside ? img.data[i + 3] : 0];
    });
    const seam = paint(strip, { ...soft, seed: 15, flow: (x, y) => flow(home(x), y) });
    const floor = `<path fill="#eceae6" d="M0 ${244 * RES}H${img.width}V${img.height}H0z"/>`;
    // dry strokes of bare paper closing over the foot, so the page takes over
    const r = rng(5);
    const hem = Array.from({ length: 170 }, () => {
      const deep = r() ** 1.9;
      const [x, y, long] = [r() * img.width, img.height - 6 - 66 * deep, r.range(60, 230)];
      const [sag, way] = [r.gauss() * 9, r()];
      const pts = [[x, y], [x + long * 0.3, y + sag * 0.7 + r.gauss() * 2], [x + long * 0.66, y + sag + r.gauss() * 2], [x + long, y + r.gauss() * 6]];
      return { tone: r() < 0.8 ? "#eceae6" : r.pick(["#e4e2e4", "#f3f0e8", "#dfdee4"]), width: half(r.range(5, 20) * (1 - 0.68 * deep)), pts: way < 0.5 ? pts : pts.reverse() };
    });
    // what crosses an edge belongs to the seam: a stroke's hairs depend on where it lies
    const crosses = ({ pts, width }) => pts.some(([x]) => x < 8 + width || x > img.width - 8 - width);
    const inner = (l) => !crosses(l);
    const around = (l) => ({ ...l, pts: l.pts.map(([x, y]) => [x + m - (l.pts[0][0] + l.pts.at(-1)[0] > img.width ? img.width : 0), y]) });
    const over = [...lines.filter(crosses), ...hem.filter(crosses)].map(around);
    const strokesOver = turn(slim(seam.body), (mid, x, y) => lit([home(clamp(mid[0], 0, m * 2 - 1)), mid[1]], home(x), y));
    const shared = `<defs><g id="pale-seam">${strokesOver}${strokes(over)}</g></defs>`;
    const at = (x) => `<use href="#pale-seam" transform="translate(${x - m} 0)"/>`;
    const shore = Array.from({ length: 45 }, (_, i) => `${i * 35} ${Math.round(img.height - 28 + 6 * Math.sin(i * 0.4284) + 4 * Math.sin(i * 1.1424 + 2))}`).join("L");
    const foot = `<path fill="#eceae6" d="M${shore}V${img.height}H0z"/>`;
    const loose = flecks(img, 120, ["#ffffff", "#a9acc6", P.blush], 14, flow);
    return { svg: plate(w, h, RES, shared, floor, ground(img, "#cdcfdb", { inset: 15 }), under, turn(slim(main.body), lit), strokes(loose), at(0), at(img.width), foot, strokes(lines.filter(inner)), strokes(hem.filter(inner))), study: img, count: main.count + seam.count * 2 };
  },
  moon() {
    const [w, h] = [600, 600];
    const n = noise2(9);
    const r = rng(9);
    const craters = Array.from({ length: 70 }, () => {
      const [a, d] = [r() * 6.2832, Math.sqrt(r()) * 0.97];
      return [Math.cos(a) * d, Math.sin(a) * d, 0.012 + 0.085 * r() ** 4, r.range(0.5, 1)];
    });
    craters.push([-0.18, 0.62, 0.1, 1], [0.34, 0.5, 0.075, 0.9], [-0.42, -0.1, 0.07, 0.9], [0.5, -0.42, 0.06, 0.8]);
    // one of them would fall in the darkest sea and stare back
    for (const c of craters) if (Math.hypot(c[0] - 0.37, c[1] + 0.08) < 0.12) c[3] *= 0.4;
    const seas = [[-0.3, -0.36, 0.36], [0.12, -0.3, 0.24], [0.36, -0.08, 0.26], [0.62, -0.18, 0.13], [-0.55, 0.06, 0.3], [-0.2, 0.2, 0.22], [0.4, 0.24, 0.14]];
    const skin = ramp([[0, "#2d3578"], [0.22, "#5a63a4"], [0.42, "#9298c4"], [0.6, "#cdc8cc"], [0.78, "#eadfc4"], [0.92, "#f8f0d8"], [1, "#fffaea"]]);
    const height = (x, y) => {
      let k = 0.022 * n.fbm(x * 4, y * 4, 4) + 0.004 * n.fbm(x * 15, y * 15, 2);
      for (const [cx, cy, cr, deep] of craters) {
        const d = Math.hypot(x - cx, y - cy) / cr;
        if (d < 1.7) k += cr * deep * (d < 1 ? 0.5 * d * d - 0.3 : 0.2 * Math.exp(-((d - 1) * 3.4)));
      }
      return k;
    };
    const R = 236;
    const img = field(w * RES, h * RES, (px, py) => {
      const [x, y] = [(px / RES - 300) / R, (py / RES - 300) / R];
      const d = Math.hypot(x, y);
      if (d > 1 + 0.006 * n.fbm(Math.atan2(y, x) * 9, 3, 3)) return [0, 0, 0, 0];
      const e = 0.006;
      const k = height(x, y);
      const slope = ((k - height(x + e, y)) * 0.75 + (k - height(x, y + e)) * 0.66) / e;
      const [wx, wy] = [x + 0.13 * n.fbm(x * 4, y * 4, 4), y + 0.13 * n.fbm(x * 4 + 9, y * 4, 4)];
      let sea = 0;
      for (const [cx, cy, cr] of seas) sea = Math.max(sea, smooth(1.12, 0.7, Math.hypot(wx - cx, wy - cy) / cr));
      let ray = 0;
      for (const [cx, cy, reach] of [[-0.18, 0.62, 0.9], [0.5, -0.42, 0.4]]) {
        const [dd, aa] = [Math.hypot(x - cx, y - cy), Math.atan2(y - cy, x - cx)];
        ray = Math.max(ray, smooth(reach, 0.08, dd) * smooth(0.1, 0.45, n(aa * 5.4 + 4, cx * 40) + 0.3 * n.fbm(x * 9, y * 9, 2)));
      }
      const limb = Math.sqrt(Math.max(0, 1 - d * d));
      const v = 0.78 - slope * 0.4 - sea * (0.4 + 0.5 * n.fbm(x * 3.4, y * 3.4 + 6, 4)) + ray * 0.2 + 0.15 * n.fbm(x * 6 + 3, y * 6, 5) + 0.13 * (-x * 0.6 - y * 0.7) - 0.2 * (1 - limb) ** 1.6;
      let c = skin(clamp(v));
      c = blend(c, P.straw, 0.24 * smooth(0, 0.4, n.fbm(x * 3 + 30, y * 3, 4)) * (1 - sea));
      c = blend(c, P.violet, sea * 0.34 * smooth(-0.1, 0.4, n.fbm(x * 5, y * 5 + 20, 3)));
      return [...c, 255];
    });
    const rings = craters.filter((c) => c[2] > 0.045 && c[3] > 0.45);
    const flow = (px, py) => {
      const [x, y] = [(px / RES - 300) / R, (py / RES - 300) / R];
      const d = Math.hypot(x, y);
      // strokes circle the limb and every crater, and wander like weather between them
      const turns = [[Math.atan2(y, x) + Math.PI / 2, 3 * smooth(0.6, 0.96, d)], [n.curl(x + 5.27, y + 1.27, 2), 1 - smooth(0.6, 0.96, d)]];
      for (const [cx, cy, cr] of rings) {
        const k = Math.hypot(x - cx, y - cy) / cr;
        if (k < 2.2) turns.push([Math.atan2(y - cy, x - cx) + Math.PI / 2 + 0.15, 4 * Math.exp(-(((k - 0.8) / 0.5) ** 2))]);
      }
      let [c, s] = [0, 0];
      for (const [a, k] of turns) [c, s] = [c + k * Math.cos(2 * a), s + k * Math.sin(2 * a)];
      return 0.5 * Math.atan2(s, c);
    };
    const p = paint(img, {
      brush: true,
      layers: [
        { w: 34, len: [3, 7], tol: 0, gap: 0.6, jitter: 11, bristles: 4 },
        { w: 18, len: [5, 9], tol: 36, gap: 0.86, jitter: 13, bristles: 4 },
        { w: 9, len: [6, 12], tol: 62, gap: 1.2, jitter: 13, bristles: 2 },
        { w: 4, len: [7, 14], tol: 104, gap: 2.3, jitter: 9 },
      ],
      accents: [P.blush, P.straw, P.periwinkle, P.violet, P.teal, P.chalk], accentRate: 0.22, accentMix: 0.4, quant: 17, sigma: 4, seed: 6, flow, flowWeight: 5, edge: 0.4,
    });
    const arc = (radius, a, span, drift) => {
      const n = Math.max(2, Math.ceil((Math.abs(span) * radius) / 26));
      return Array.from({ length: n + 1 }, (_, i) => {
        const k = (radius + (drift * i) / n) * RES;
        return [300 * RES + Math.cos(a + (span * i) / n) * k, 300 * RES + Math.sin(a + (span * i) / n) * k];
      });
    };
    // the glow round the disc: long pulls of a drying brush that keep close to the limb
    const halo = Array.from({ length: 190 }, () => {
      const [out, a] = [r() ** 1.7, r() * 6.2832];
      if (n.fbm(Math.cos(a) * 2.6 + 20, Math.sin(a) * 2.6 + out * 2, 3) < -0.1 + 0.34 * out) return null;
      const tone = blend(r() < 0.6 ? P.bone : P.straw, r() < 0.5 ? P.periwinkle : P.blush, r.range(0, 0.8));
      return { out, tone: hex(blend(tone, P.slate, 0.1 + 0.45 * out)), width: half((9 - 6.5 * out) * r.range(0.35, 1.1)), pts: arc(R * (0.995 + 0.15 * out), a, (r() < 0.75 ? 1 : -1) * r.range(0.26, 0.8) * (1 - 0.4 * out), r.gauss() * 6) };
    }).filter(Boolean).sort((a, b) => b.out - a.out);
    // and the limb itself, drawn over the finished paint
    const rim = Array.from({ length: 64 }, (_, i) => {
      const a = ((i + r()) / 64) * 6.2832;
      const near = R * r.range(0.95, 0.99);
      const at = (Math.round((300 + Math.sin(a) * near) * RES) * img.width + Math.round((300 + Math.cos(a) * near) * RES)) * 4;
      const c = blend([img.data[at], img.data[at + 1], img.data[at + 2]], r.pick([P.bone, P.chalk, P.straw, P.blush, P.periwinkle]), r.range(0.1, 0.55));
      return { tone: hex(c), width: half(r.range(3, 11)), pts: arc(near, a, (r() < 0.7 ? 1 : -1) * r.range(0.2, 0.5), r.range(-4, 3)) };
    });
    // wet paint dragged round each crater, the walls in one curling pull after another
    const tone = (x, y) => {
      const at = ((y | 0) * img.width + (x | 0)) * 4;
      return [img.data[at], img.data[at + 1], img.data[at + 2]];
    };
    const swirls = rings.filter((c) => Math.hypot(c[0], c[1]) < 0.86).flatMap(([cx, cy, cr]) =>
      Array.from({ length: Math.round(5 + cr * 110) }, () => {
        const [k, a, span] = [r.range(0.35, 1.25), r() * 6.2832, r.range(0.7, 1.7) * (r() < 0.3 ? -1 : 1)];
        const pts = Array.from({ length: 6 }, (_, i) => {
          const [t, q] = [a + (span * i) / 5, cr * k * (1 - 0.05 * i) * R];
          return [(300 + cx * R + Math.cos(t) * q) * RES, (300 + cy * R + Math.sin(t) * q) * RES];
        });
        const lift = r.gauss() * 22 + (r() < 0.25 ? 14 : 0);
        return { k, tone: hex(tone(...pts[2]).map((v) => v + lift)), width: half(clamp(cr * R * r.range(0.14, 0.42), 2, 9)), pts };
      }).sort((p, q) => p.k - q.k));
    const disc = `<path fill="#cbc6d0" d="M${Array.from({ length: 80 }, (_, i) => [Math.cos(i * 0.07854), Math.sin(i * 0.07854)].map((v) => Math.round((300 + v * (R * 0.985 + r.gauss())) * RES)).join(" ")).join("L")}z"/>`;
    const loose = flecks(img, 90, [P.chalk, P.slate, P.ochre, P.blush], 6, flow);
    return { svg: plate(w, h, RES, strokes(halo), disc, turn(slim(p.body)), strokes(swirls), strokes(rim), strokes(loose)), study: img, count: p.count + halo.length + rim.length };
  },
};
