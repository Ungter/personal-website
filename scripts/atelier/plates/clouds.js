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
function bank({ w, h, seed, tiers, wrap = 0, body, crest, line = 0.5, floor, ink }) {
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
    const all = wrap ? lobes.flatMap((l) => [l, { ...l, x: l.x - wrap }, { ...l, x: l.x + wrap }]) : lobes;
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
  return { img, under: underpaint(placed, img, solid), lines: contours(placed, owner, w, h, solid, ink, seed) };
}

/** Flat silhouettes behind the strokes, so no gap between them shows the page. */
function underpaint(placed, img, solid) {
  const by = new Map();
  for (const l of placed.slice(1)) {
    const [x, y, k] = [l.x * RES, l.y * RES, l.r * RES * 0.84];
    const rim = Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * 0.3927) * k, y + Math.sin(i * 0.3927) * k * l.sy]);
    if (l.r < 14 || x < 0 || x >= img.width || !rim.every(([a, b]) => solid(a, b))) continue;
    const i = ((y | 0) * img.width + (x | 0)) * 4;
    const tone = `#${[0, 1, 2].map((c) => (img.data[i + c] & 0xf0).toString(16).padStart(2, "0")).join("")}`;
    by.set(tone, `${by.get(tone) ?? ""}M${rim.map((p) => p.map(Math.round).join(" ")).join("L")}z`);
  }
  return [...by].map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("");
}

/** Broken pen-and-gilt lines along the crests, laid over the finished paint. */
function contours(placed, owner, w, h, solid, ink, seed) {
  const by = new Map();
  placed.forEach((l, id) => {
    if (!l || l.r < 9) return;
    const r = rng(seed + Math.round(l.phase * 100));
    for (const [at, share] of [[0.95, 0.8], [0.8, 0.42], [0.64, 0.2]]) {
      if (r() > share * l.crest) continue;
      const [a0, a1] = [-Math.PI * r.range(0.72, 1.06), -Math.PI * r.range(0.02, 0.36)];
      const steps = Math.max(8, Math.round(l.r * 0.5));
      const wave = r.range(0, 6);
      const tone = r.pick(ink);
      const width = r.pick([1, 1, 1.5, 1.5, 2]);
      let run = [];
      const flush = () => {
        if (run.length > 2) by.set(`${tone}|${width}`, `${by.get(`${tone}|${width}`) ?? ""}M${run.join("L")}`);
        run = [];
      };
      for (let s = 0; s <= steps; s++) {
        const a = a0 + ((a1 - a0) * s) / steps;
        // the inner line winds inward, a scroll rather than a parallel
        const k = l.r * (at + 0.025 * Math.sin(a * 5 + wave) - (at < 0.9 ? 0.16 * (s / steps) ** 2 : 0));
        const [x, y] = [Math.round((l.x + Math.cos(a) * k) * RES), Math.round((l.y + Math.sin(a) * k * l.sy) * RES)];
        const mine = x >= 0 && x < w && y >= 0 && y < h && owner[y * w + x] === id && solid(x, y);
        if (!mine || r() < 0.07) flush();
        else run.push(`${x} ${y}`);
      }
      flush();
    }
  });
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[...by].map(([k, d]) => `<path stroke="${k.split("|")[0]}" stroke-width="${k.split("|")[1]}" d="${d}"/>`).join("")}</g>`;
}

const brush = (over = {}) => ({
  layers: [
    { w: 28, len: [2, 6], tol: 0, gap: 0.72, jitter: 9, bristles: 4 },
    { w: 13, len: [3, 9], tol: 40, gap: 1.05, jitter: 12, bristles: 3 },
    { w: 6, len: [3, 12], tol: 66, gap: 1.3, jitter: 12, bristles: 1 },
    { w: 3, len: [3, 14], tol: 108, gap: 2, jitter: 9 },
  ],
  accents: ACCENT.night, accentRate: 0.2, accentMix: 0.42, sigma: 5, seed: 5, quant: 17, specks: 700, speckTones: [P.periwinkle, P.midnight, P.ochre],
  ...over,
})
const done = (w, h, img, options, under, lines) => {
  const p = paint(img, options);
  return { svg: plate(w, h, RES, under, slim(p.body), lines), study: img, count: p.count };
};
const dims = (w, h) => ({ w: Math.round(w * RES), h: Math.round(h * RES) });
const rgb = (c) => blend(c, c, 0);
/** Ragged lower and side edges, dragged sideways like a dry brush. */
const dissolve = (n, x, y, w, { bottom, side }) => {
  const drag = n.fbm(x / 120, y / 7, 4);
  const lump = n.fbm(x / 70 + 5, y / 40, 3);
  const far = Math.min(x, w - x) + drag * 90 + lump * 60 - 1.5 * Math.max(0, y - bottom + 62);
  return y + drag * 34 + lump * 40 < bottom && far > side;
};

export default {
  "cloud-a"() {
    const [w, h] = [1100, 300];
    const deep = ramp([[0, "#080d2c"], [0.28, "#101b58"], [0.55, "#1d3296"], [0.8, "#3450c2"], [1, "#6a78d2"]]);
    const teal = ramp([[0, "#0c1a44"], [0.35, "#1a4472"], [0.7, "#2f7f97"], [1, "#7fb0b4"]]);
    const gilt = ramp([[0, "#6e4a3c"], [0.35, "#a8702c"], [0.65, "#d09a3c"], [0.88, "#e4c07a"], [1, "#e8cfc4"]]);
    const { img, under, lines } = bank({
      ...dims(w, h), seed: 4, ink: [P.ochre, "#d9a64e", "#b9772f", P.midnight, "#e8cfc4"],
      tiers: [
        { crest: 0.8, hollow: rgb("#070b26"), towers: [[190, 160, 60], [335, 132, 92], [560, 168, 72], [715, 142, 92], [890, 172, 62]] },
        { crest: 1, hollow: rgb("#070b26"), towers: [[96, 232, 36], [240, 210, 66], [450, 198, 80], [625, 222, 58], [810, 206, 76], [985, 234, 38]] },
        { crest: 0.75, hollow: rgb("#0a1440"), depth: 1, towers: [[170, 262, 40], [360, 262, 46], [530, 262, 44], [720, 266, 42], [900, 262, 44]] },
      ],
      body: (l, t, px, py, m) => blend(deep(l), teal(l), t === 2 ? 0.55 + m : clamp(smooth(150, 280, py) * 0.5 + m * 0.8, 0, 0.7)),
      crest: (v) => gilt(v),
      floor: (x, y, c, a, n) => [...c, a && dissolve(n, x, y, w, { bottom: 278, side: 34 }) ? 255 : 0],
    });
    return done(w, h, img, brush(), under, lines);
  },
  "cloud-b"() {
    const [w, h] = [1100, 300];
    const deep = ramp([[0, "#080b28"], [0.25, "#151a4e"], [0.5, "#2c2f76"], [0.75, "#4d4a96"], [1, "#7b74b8"]]);
    const cold = ramp([[0, "#3a3f82"], [0.5, "#6f79c0"], [0.85, "#98a2dc"], [1, "#c4bdd6"]]);
    const { img, under, lines } = bank({
      ...dims(w, h), seed: 11, line: 0.35, ink: [P.periwinkle, "#6f79c0", "#b9a9c8", P.void],
      tiers: [
        { crest: 0.8, hollow: rgb("#060820"), towers: [[280, 186, 58], [460, 140, 88], [650, 172, 70], [830, 200, 46]] },
        { crest: 0.9, hollow: rgb("#060820"), towers: [[150, 248, 24], [350, 216, 62], [560, 214, 72], [745, 230, 52], [930, 250, 22]] },
      ],
      body: (l, t, px, py, m) => blend(deep(l), P.plum, clamp(m * 1.3, 0, 0.6)),
      crest: (v) => cold(v),
      floor: (x, y, c, a, n) => {
        if (a && dissolve(n, x, y, w, { bottom: 268, side: 90 })) return [...c, 255];
        // wisps trailing off either end
        const e = Math.abs(x - 550) / 550;
        const s = n.fbm(x / 210, (y + 26 * Math.sin(x / 130)) / 9, 4) + n.fbm(x / 80, y / 30 + 8, 3) * 0.4;
        const on = s > 0.04 + 0.8 * Math.abs(y - 226) / 120 + 0.16 * smooth(0.7, 1, e);
        return [...deep(0.45 + s), on ? 255 : 0];
      },
    });
    return done(w, h, img, brush({ seed: 8, accents: [P.violet, P.plum, P.navy, P.teal, P.periwinkle], specks: 900, speckTones: [P.periwinkle, P.midnight] }), under, lines);
  },
  "cloud-pale"() {
    const [w, h] = [1100, 300];
    const pale = ramp([[0, "#8f93b8"], [0.25, "#aeb3cd"], [0.5, "#c9ccd9"], [0.75, "#dedde0"], [1, "#efeade"]]);
    const cream = ramp([[0, "#dcb9bd"], [0.4, "#ead3cb"], [0.75, "#f5efe2"], [1, "#fbf8ef"]]);
    const paper = rgb("#eceae6");
    const { img, under, lines } = bank({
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
    const soft = brush({ seed: 14, quant: 8, accents: [P.blush, P.ash, "#b7a9cc", "#a9c0c8", P.chalk], accentRate: 0.14, accentMix: 0.34, specks: 1100, speckTones: ["#ffffff", "#a9acc6", P.blush] });
    const main = paint(img, soft);
    // The strip over the seam is painted once and laid on both edges, so the
    // same strokes leave on the right and arrive on the left.
    const m = Math.round(70 * RES);
    const n = noise2(3);
    const strip = field(m * 2, img.height, (x, y) => {
      const sx = (x - m + img.width) % img.width;
      const i = (y * img.width + sx) * 4;
      const inside = Math.abs(x - m) < m * (0.74 + 0.4 * n.fbm(y / 26, x > m ? 4 : 9, 3));
      return [img.data[i], img.data[i + 1], img.data[i + 2], inside ? img.data[i + 3] : 0];
    });
    const seam = paint(strip, { ...soft, seed: 15, specks: 80 });
    const strokes = slim(seam.body);
    const floor = `<path fill="#eceae6" d="M0 ${244 * RES}H${img.width}V${img.height}H0z"/>`;
    // dry strokes of bare paper closing over the foot, so the page takes over
    const r = rng(5);
    let hem = `<path stroke="#eceae6" stroke-width="13" d="M0 ${img.height - 6}H${img.width}"/>`;
    for (const width of [3, 6, 9]) {
      let d = "";
      for (let i = 0; i < 95; i++) {
        const [x, y, l] = [r() * img.width, img.height - 8 - 62 * r() ** 2.2, r.range(30, 190)].map(Math.round);
        d += `M${x} ${y}h${l}`;
        if (x + l > img.width - 9) d += `M${x - img.width} ${y}h${l}`;
      }
      hem += `<path stroke="#eceae6" stroke-linecap="round" stroke-width="${width}" d="${d}"/>`;
    }
    const at = (x) => `<g transform="translate(${x - m} 0)">${strokes}</g>`;
    return { svg: plate(w, h, RES, floor, ground(img, "#cdcfdb"), under, slim(main.body), at(0), at(img.width), lines, hem), study: img, count: main.count + seam.count * 2 };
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
      const a = Math.atan2(y, x);
      if (d > 1 + 0.006 * n.fbm(a * 9, 3, 3)) {
        // halo: arcs of dry brush, thinner the further out
        const out = (d - 1) / 0.235;
        const cut = n.fbm(Math.cos(a) * 3.4 + 20, Math.sin(a) * 3.4 + d * 34, 4);
        const on = cut + 0.1 * n.fbm(x * 40, y * 40, 2) > -0.2 + 0.62 * out ** 0.8;
        const tone = blend(out < 0.34 ? P.bone : P.straw, out > 0.55 ? P.periwinkle : P.blush, smooth(-0.25, 0.3, n.fbm(x * 7, y * 7 + 9, 3)));
        return [...blend(tone, P.slate, 0.3 * out), on && out < 1 ? 255 : 0];
      }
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
    const p = paint(img, {
      layers: [
        { w: 24, len: [3, 8], tol: 0, gap: 0.72, jitter: 12, bristles: 4 },
        { w: 12, len: [3, 9], tol: 36, gap: 1.05, jitter: 14, bristles: 3 },
        { w: 5, len: [3, 10], tol: 62, gap: 1.35, jitter: 14, bristles: 1 },
        { w: 2.6, len: [3, 10], tol: 100, gap: 2.2, jitter: 9 },
      ],
      accents: [P.blush, P.straw, P.periwinkle, P.violet, P.teal, P.chalk], accentRate: 0.22, accentMix: 0.4, ridge: 0.42, quant: 17, sigma: 4, seed: 6, specks: 700, speckTones: [P.chalk, P.slate, P.ochre],
      flow: (x, y) => {
        const [dx, dy] = [x / RES - 300, y / RES - 300];
        const d = Math.hypot(dx, dy);
        const round = Math.atan2(dy, dx) + Math.PI / 2;
        // strokes circle the limb but wander like weather across the face
        const free = n.curl(x / 330 + 4, y / 330, 2);
        const k = smooth(0.55, 0.95, d / R);
        return 0.5 * Math.atan2(k * Math.sin(2 * round) + (1 - k) * Math.sin(2 * free), k * Math.cos(2 * round) + (1 - k) * Math.cos(2 * free));
      }, flowWeight: 1.6,
    });
    return { svg: plate(w, h, RES, ground(img, "#b9b8cc"), slim(p.body)), study: img, count: p.count };
  },
};
