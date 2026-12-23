import { ACCENT, blend, P, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, over, sketch } from "../studio.js";

/**
 * Cumulus from clusters of spheres: every pixel keeps the nearest sphere, so
 * the lobes have real normals to light from behind and below. Each cloud is
 * broad lobes at the heart and small ones along the crown.
 */
function bank(img, r, n, { y, clouds, size, body, crest, glow, mist, mistAt, mistBy = 0.22 }) {
  const { width: w, height: h, data } = img;
  const z = new Float32Array(w * h).fill(-1e9);
  const [nx, ny] = [new Float32Array(w * h), new Float32Array(w * h)];
  const balls = [];
  for (let c = 0; c < clouds; c++) {
    const cx = ((c + r.range(0.1, 0.9)) / clouds) * w * 1.1 - w * 0.05;
    const wide = size * r.range(1.6, 3.4);
    const tall = size * r.range(0.9, 2.3);
    const near = r() * 60;
    for (let i = 0; i < 34; i++) {
      const u = r.range(-1, 1);
      const v = r() ** 0.8;
      const hill = Math.sqrt(1 - u * u);
      const rad = size * r.range(0.24, 0.8) * (0.35 + 0.75 * hill) * (1.1 - v * 0.62);
      balls.push([cx + u * wide, y - v * tall * hill + rad * 0.4, rad, near + r() * 26 - v * 20]);
    }
  }
  for (const [cx, cy, rad, dz] of balls)
    for (let py = Math.max(0, Math.floor(cy - rad)); py < Math.min(h, cy + rad); py++)
      for (let px = Math.max(0, Math.floor(cx - rad)); px < Math.min(w, cx + rad); px++) {
        const wob = 1 + 0.16 * n(px / 46, py / 46);
        const [dx, dy] = [((px - cx) / rad) * wob, ((py - cy) / rad) * wob];
        const d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const zz = Math.sqrt(1 - d) * rad + dz;
        const i = py * w + px;
        if (zz > z[i]) {
          z[i] = zz;
          nx[i] = dx;
          ny[i] = dy;
        }
      }
  for (let px = 0; px < w; px++) {
    const floor = y + 26 * n.fbm(px / 300, y / 60, 3);
    for (let py = 0; py < h; py++) {
      const i = py * w + px;
      const solid = z[i] > -1e8;
      if (!solid && py < floor) continue;
      const tex = n.fbm(px / 150, py / 100, 4);
      const [a, b] = [solid ? nx[i] : 0, solid ? ny[i] : 0.2];
      const rim = (a * a + b * b) ** 2;
      const up = Math.max(0, -b);
      let c = blend(body[0], body[1], 0.4 + 0.55 * up - 0.4 * Math.max(0, a) + tex * 0.6);
      c = blend(c, body[2], Math.max(0, b) * 0.8 + Math.max(0, a) * 0.3);
      c = blend(c, crest, rim * Math.max(0, -a * 0.7 - b * 0.7) * (0.8 + tex));
      c = blend(c, glow, rim * up * Math.max(0, 0.32 + n.fbm(px / 260 + 7, py / 180, 3) * 2.6) * 1.25);
      c = blend(c, mist, Math.max(0, Math.min(1, (py - mistAt) / (h * mistBy))) * 0.94);
      const j = i * 4;
      for (let k = 0; k < 3; k++) data[j + k] = c[k];
    }
  }
}

const air = (stops, seed, w, h) => {
  const n = noise2(seed);
  const tone = ramp(stops);
  return field(w, h, (px, py) => {
    const [x, y] = [px / h, py / h];
    const wx = x + 0.4 * n.fbm(x * 1.4, y * 1.4, 4);
    const wy = y + 0.4 * n.fbm(x * 1.4 + 9, y * 1.4 - 4, 4);
    let c = tone(Math.max(0, Math.min(1, y + n.fbm(wx * 1.5 + 3, wy * 3.6, 5) * 0.17)));
    c = blend(c, P.violet, Math.max(0, n.fbm(wx * 1.2 - 5, wy * 2.6 + 2, 4)) * 0.62 * (1 - y * 0.7));
    c = blend(c, P.teal, Math.max(0, n.fbm(wx * 1.4 + 12, wy * 3 - 7, 4)) * 0.36);
    return blend(c, P.void, Math.max(0, n.fbm(wx * 0.9 + 30, wy * 1.6 + 5, 3)) * 0.55 * (1 - y));
  });
};

/** Skeins of light: many thin hairs that gather, twist and part. */
const skeins = (w, h, seed, runs) =>
  sketch(w, h, (g) => {
    const r = rng(seed);
    const n = noise2(seed + 4);
    for (const { from, angle, long, wide, tones, bend = 0.5, hairs = 90 } of runs) {
      const twist = r() * 9;
      const spine = [];
      let [x, y, a] = [from[0] * w, from[1] * h, angle];
      for (let s = 0; s < long; s++) {
        a = angle + bend * n.fbm(x / 620 + twist, y / 620, 3) * 2.6;
        x += Math.cos(a) * 9;
        y += Math.sin(a) * 9;
        spine.push([x, y, a]);
      }
      for (let k = 0; k < hairs; k++) {
        const lane = r.gauss();
        const phase = r() * 6.28;
        const start = Math.floor(r() ** 2 * long * 0.6);
        const stop = Math.floor(long * r.range(0.35, 1));
        g.strokeStyle = r.pick(tones);
        g.globalAlpha = r.range(0.15, 0.75);
        g.lineWidth = r.range(0.8, 4.4);
        g.beginPath();
        for (let s = start; s < stop; s++) {
          const t = s / long;
          const body = wide * (0.16 + 0.84 * Math.abs(Math.sin(t * 5.2 + twist))) * (0.4 + t);
          const off = lane * body + Math.sin(t * 12 + phase) * body * 0.24;
          const [px, py, pa] = spine[s];
          g[s === start ? "moveTo" : "lineTo"](px - Math.sin(pa) * off, py + Math.cos(pa) * off);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  });

const motifs = (w, h, seed, { stars = 260, squares = 26, spirals = 12, top = 0.62 } = {}) =>
  sketch(w, h, (g) => {
    const r = rng(seed);
    for (let i = 0; i < spirals; i++) {
      const [cx, cy, R] = [r() * w, r.range(0.05, 0.85) * h, r.range(28, 92)];
      g.strokeStyle = r.pick([P.violet, P.periwinkle, P.ochre]);
      g.globalAlpha = r.range(0.14, 0.34);
      g.lineWidth = r.range(3, 6);
      g.beginPath();
      for (let k = 0; k < 90; k++) g.lineTo(cx + Math.cos(k / 6) * R * (1 - k / 96), cy + Math.sin(k / 6) * R * (1 - k / 96));
      g.stroke();
    }
    for (let i = 0; i < squares; i++) {
      const s = r.range(7, 26);
      g.save();
      g.translate(r() * w, r.range(0.1, 0.95) * h);
      g.rotate(r.gauss() * 0.4);
      g.globalAlpha = r.range(0.3, 0.85);
      g.fillStyle = r.pick([P.rose, P.straw, P.periwinkle, P.ochre, P.ash]);
      if (r() < 0.4) {
        g.lineWidth = s * 0.26;
        g.strokeStyle = g.fillStyle;
        g.strokeRect(-s, -s, s * 2, s * 2);
      } else g.fillRect(-s / 2, -s / 2, s, s);
      g.restore();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < stars; i++) {
      g.fillStyle = r.pick([P.chalk, P.bone, P.straw, P.periwinkle]);
      g.beginPath();
      g.arc(r() * w, r() ** 1.4 * h * top, r() ** 5 * 7 + 1.7, 0, 7);
      g.fill();
    }
  });

const COATS = [
  { w: 88, len: [3, 7], tol: 0, gap: 0.6, jitter: 6, bristles: 6 },
  { w: 46, len: [3, 9], tol: 22, gap: 0.8, jitter: 8, bristles: 4 },
  { w: 22, len: [3, 9], tol: 38, gap: 0.95, jitter: 9, bristles: 2 },
  { w: 10, len: [3, 10], tol: 58, gap: 1.25, jitter: 9, bristles: 1 },
  { w: 4, len: [3, 14], tol: 100, gap: 2, jitter: 8 },
];

/** Trim the ragged edge of a full-bleed painting and lay a ground beneath it. */
export const bleed = (w, h, trim, ground, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${trim} ${trim} ${w - trim * 2} ${h - trim * 2}" width="${w - trim * 2}" height="${h - trim * 2}" preserveAspectRatio="xMidYMid slice"><rect width="${w}" height="${h}" fill="${ground}"/>${body}</svg>`;

export default {
  "sky-night"() {
    const [w, h] = [2400, 1500];
    const r = rng(41);
    const n = noise2(6);
    const base = over(
      air([[0, "#060818"], [0.26, "#0b1242"], [0.52, "#172a86"], [0.74, "#2c47bb"], [0.9, "#6f7bd0"], [1, "#c3aecb"]], 5, w, h),
      skeins(w, h, 19, [
        { from: [-0.03, 0.2], angle: 0.24, long: 150, wide: 34, tones: [P.bone, P.periwinkle, P.violet, P.ochre, P.chalk, P.teal] },
        { from: [1.03, 0.04], angle: 2.62, long: 170, wide: 40, tones: [P.straw, P.ochre, P.bone, P.violet, P.periwinkle], bend: 0.7 },
        { from: [0.3, 0.34], angle: -0.2, long: 120, wide: 22, tones: [P.cobalt, P.teal, P.periwinkle, P.violet], bend: 0.8, hairs: 60 },
      ]),
      motifs(w, h, 23),
    );
    bank(base, r, n, { y: h * 0.72, clouds: 5, size: 190, body: ["#101a56", "#24399e", "#0a1036"], crest: "#7f90e4", glow: P.ochre, mist: "#3f54bd", mistAt: h * 0.74 });
    bank(base, r, n, { y: h * 0.86, clouds: 7, size: 150, body: ["#1d2f8c", "#4a63d2", "#131d62"], crest: P.ash, glow: P.gold, mist: "#8a8ad0", mistAt: h * 0.87 });
    bank(base, r, n, { y: h * 0.98, clouds: 9, size: 120, body: ["#5560b4", "#a9afe2", "#3c469c"], crest: P.bone, glow: P.blush, mist: "#d3bccb", mistAt: h * 0.97 });
    const p = paint(base, { layers: COATS, accents: ACCENT.night, accentRate: 0.2, accentMix: 0.4, sigma: 11, seed: 3, quant: 10, flow: (x, y) => n.curl(x / 1000, y / 640, 3) * 0.6, flowWeight: 1.6, specks: 3200, speckTones: [P.bone, P.periwinkle, P.midnight, P.ochre] });
    return { svg: bleed(w, h, 44, "#16267a", p.body), study: base, count: p.count };
  },

  "sky-dusk"() {
    const [w, h] = [2400, 1500];
    const r = rng(7);
    const n = noise2(16);
    const base = over(
      air([[0, "#05071a"], [0.3, "#0c1340"], [0.55, "#1a2a80"], [0.74, "#3a49ab"], [0.88, "#8f7fb4"], [1, "#d9a98a"]], 9, w, h),
      skeins(w, h, 31, [
        { from: [-0.02, 0.62], angle: -0.5, long: 190, wide: 46, tones: [P.periwinkle, P.violet, P.bone, P.cobalt, P.ochre], bend: 0.9, hairs: 120 },
        { from: [1.02, 0.4], angle: 3.5, long: 150, wide: 36, tones: [P.teal, P.cobalt, P.bone, P.periwinkle], bend: 0.8 },
      ]),
      motifs(w, h, 5, { stars: 320, squares: 40, spirals: 20, top: 0.7 }),
    );
    bank(base, r, n, { y: h * 0.82, clouds: 6, size: 180, body: ["#141d5c", "#2f419f", "#0d1444"], crest: P.periwinkle, glow: P.ochre, mist: "#5b5aa6", mistAt: h * 0.84 });
    bank(base, r, n, { y: h * 0.97, clouds: 8, size: 140, body: ["#3a3f8c", "#8481c4", "#282d70"], crest: P.blush, glow: P.gold, mist: "#c79aa0", mistAt: h * 0.95 });
    const p = paint(base, { layers: COATS, accents: ACCENT.night, accentRate: 0.22, accentMix: 0.42, sigma: 11, seed: 13, quant: 10, flow: (x, y) => n.curl(x / 900, y / 600, 3) * 0.8, flowWeight: 1.6, specks: 3200, speckTones: [P.bone, P.straw, P.midnight, P.ochre] });
    return { svg: bleed(w, h, 44, "#16267a", p.body), study: base, count: p.count };
  },
};
