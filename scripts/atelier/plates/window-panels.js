// Paper things: the two tall collage panels, and the pieces drawn in ink.
import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, sketch } from "../studio.js";
import { pulls } from "./helpers/pulls.js";
import { audition, dab, dipper, ribbon, sequence, sheaf, swell, tint } from "./helpers/ribbon.js";
import { arcOf, clamp, smooth, TAU, thrift, torn, trace } from "./window-kit.js";

const hexOf = (c) => tint(c, 17);
const mixed = (a, b, t) => hexOf(blend(a, b, t));
const curl = (cx, cy, r0, a0, turns, dir = 1, end = 0.12, n = Math.ceil(turns * (r0 > 60 ? 40 : 30))) =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const q = r0 * (1 - (1 - end) * t); const a = a0 + dir * turns * TAU * t; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
const lens = (cx, cy, a, b, rot, n = 10) =>
  [1, -1].flatMap((s) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 - 1; const [x, y] = [t * s * a, -s * b * (1 - t * t)]; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; }));

/** A line beside `pts`, `o` to its left, closing on it toward the end. */
const beside = (pts, o, from = 0, to = 1) => {
  const last = pts.length - 1;
  const a = Math.min(last - 1, Math.round(from * last));
  return pts.slice(a, Math.max(a + 2, Math.round(to * last) + 1)).map(([x, y], k, l) => {
    const [[ax, ay], [bx, by]] = [l[Math.max(0, k - 1)], l[Math.min(l.length - 1, k + 1)]];
    const m = Math.hypot(bx - ax, by - ay) || 1;
    const near = o * (1 - 0.35 * (k / l.length));
    return [x - ((by - ay) / m) * near, y + ((bx - ax) / m) * near];
  });
};
/** Bare paper along a torn edge, touched in with a dry brush that skips. */
const frayed = (rip, r, tones) => {
  const m = sheaf();
  for (let i = 0; i < rip.length - 5; ) {
    const n = Math.round(r.range(5, 15));
    if (r() < 0.88) m.pull(rip.slice(i, i + n + 1), r.pick(tones), r.range(4, 13));
    i += Math.max(3, Math.round(n * r.range(0.6, 0.95)));
  }
  return m;
};

/** One gothic mass: stepped towers with crockets, buttresses and lancets. */
function spire(g, x, base, w, h, r) {
  const step = (cx, y0, w0, h0) => {
    g.beginPath();
    g.moveTo(cx - w0 / 2, y0);
    g.lineTo(cx - w0 / 2, y0 - h0 * 0.42);
    g.lineTo(cx - w0 * 0.42, y0 - h0 * 0.45);
    for (let i = 0; i <= 9; i++) {
      const t = i / 9;
      const q = w0 * 0.4 * (1 - t) ** 1.1 + 1.6;
      g.lineTo(cx - q - (i % 2 ? w0 * 0.075 : 0), y0 - h0 * (0.46 + 0.54 * t));
    }
    for (let i = 9; i >= 0; i--) {
      const t = i / 9;
      const q = w0 * 0.4 * (1 - t) ** 1.1 + 1.6;
      g.lineTo(cx + q + (i % 2 ? w0 * 0.075 : 0), y0 - h0 * (0.46 + 0.54 * t));
    }
    g.lineTo(cx + w0 * 0.42, y0 - h0 * 0.45);
    g.lineTo(cx + w0 / 2, y0 - h0 * 0.42);
    g.lineTo(cx + w0 / 2, y0);
    g.fill();
  };
  step(x, base, w * 0.46, h);
  for (const s of [-1, 1]) {
    step(x + s * w * 0.25, base, w * 0.13, h * r.range(0.6, 0.68));
    step(x + s * w * 0.37, base, w * 0.17, h * r.range(0.42, 0.5));
    step(x + s * w * 0.5, base, w * 0.1, h * r.range(0.27, 0.33));
    g.lineWidth = w * 0.022;
    g.beginPath();
    g.moveTo(x + s * w * 0.2, base - h * 0.36);
    g.quadraticCurveTo(x + s * w * 0.46, base - h * 0.32, x + s * w * 0.52, base - h * 0.1);
    g.stroke();
  }
  g.fillRect(x - w * 0.5, base - h * 0.14, w, h * 0.15);
  g.save();
  g.globalCompositeOperation = "destination-out";
  const lancet = (cx, y, a, b) => { g.beginPath(); g.moveTo(cx - a, y); g.lineTo(cx - a, y - b * 0.6); g.quadraticCurveTo(cx - a, y - b * 0.9, cx, y - b); g.quadraticCurveTo(cx + a, y - b * 0.9, cx + a, y - b * 0.6); g.lineTo(cx + a, y); g.fill(); };
  g.globalAlpha = 0.95;
  for (const k of [-1, 0, 1]) lancet(x + k * w * 0.11, base - h * 0.2, w * 0.028, h * (k ? 0.12 : 0.17));
  for (const k of [-1, 1]) (lancet(x + k * w * 0.055, base - h * 0.42 + h * 0.02, w * 0.02, h * 0.07), lancet(x + k * w * 0.37, base - h * 0.13, w * 0.022, h * 0.05));
  g.restore();
}

// ── ochre ─────────────────────────────────────────────────────────────────
export function ochre() {
  const [w, h, res] = [360, 1040, 2];
  const [W, H] = [w * res, h * res];
  const r = rng(61);
  const n = noise2(62);
  const STRIP = 104; // the midnight border, in study pixels
  const sun = [330, 470];
  const seam = (y) => 500 - 118 * Math.abs(Math.sin((y - 90) / 560 * Math.PI)) ** 0.6 + 10 * n(y / 60, 3);
  const under = field(W, H, (x, y) => {
    if (x < STRIP + 8 * n(y / 50, 9)) return blend(P.void, P.navy, 0.35 + 0.8 * n.fbm(x / 60, y / 190, 4) + (n.fbm(x / 12, y / 14, 3) > 0.3 ? 0.5 : 0));
    const c = blend(P.ochre, P.straw, 0.5 + 0.8 * n.fbm(x / 170, y / 170, 5));
    const d = blend(c, P.umber, x > seam(y) ? 0.6 : Math.max(0, n.fbm(x / 60, y / 60, 4)) * 0.7);
    return blend(d, "#cfc7b2", smooth(1300, 1900, y) * 0.55);
  });
  const p = paint(under, {
    brush: true,
    layers: [{ w: 60, len: [3, 5], tol: 0, gap: 0.55, bristles: 1, jitter: 10 }, { w: 26, len: [4, 9], tol: 46, gap: 0.85, bristles: 3, jitter: 13 }],
    detail: (x) => (x < STRIP ? 0.5 : 9), accents: ACCENT.gold, accentRate: 0.2, sigma: 6, seed: 3, quant: 17, flow: (x, y) => (x < STRIP ? Math.PI / 2 : Math.atan2(y - sun[1], x - sun[0]) + Math.PI / 2), flowWeight: 0.6,
  });

  const jog = (pts, k) => pts.map(([x, y]) => [x + r.gauss() * k, y + r.gauss() * k]);
  const [tiles, disc, wood, robe, strip] = Array.from({ length: 5 }, sheaf);
  // patterns on the robe lie over each other; each floor is a layer of its own
  const floors = Array.from({ length: 5 }, sheaf);

  // field: tesserae laid in courses round a hidden sun, each one touch of a square brush
  const pale = [P.straw, "#ecd37c", "#e3c566", "#f4e6ae", P.gold, "#d6ab3f", "#dcb95a", "#e9dcae", "#c99a3a"];
  const rare = [P.umber, P.ultramarine, P.midnight, P.bone, P.sienna, P.slate, P.navy];
  const round = (q, b) => [sun[0] + Math.cos(b) * q, sun[1] + Math.sin(b) * q];
  for (let q = 26; q < 1750; q += 15.5 * r.range(0.9, 1.12)) {
    const [span, off] = [r.range(11, 17), r() * 9];
    for (let a = off / q; a < TAU + off / q; ) {
      const l = r.range(10, 30);
      const da = l / q;
      const wave = 9 * n(q / 90, a * 2.2);
      const [x, y] = round(q + wave, a);
      const keep = x > STRIP + 12 && x < seam(y) - 4 && y > -8 && y < H + 8;
      if (keep && r() < 0.94) {
        const tone = n.fbm(x / 130, y / 130, 4);
        const c = r() < 0.045 ? r.pick(rare) : mixed(r.pick(pale), tone > 0 ? P.chalk : P.ochre, Math.abs(tone) * 1.3 + r() * 0.12);
        const [i, o] = [q + wave, q + wave + span * r.range(0.76, 0.96)];
        const tilt = r.gauss() * 1.3;
        const back = r() < 0.4;
        const on = (u, v) => round(i + (o - i) * v + tilt * (u - 0.5), a + da * 0.86 * (back ? 1 - u : u));
        tiles.fill(dab(on, r, { drag: Math.min(0.5, 5.5 / l), wear: 0.045 }), c);
        // the gilder's shadow under one edge, furrows of the hairs across the face
        if (r() < 0.36) tiles.pull([on(-0.05, 0.02), on(0.5, -0.04), on(0.98, 0)], r.pick([P.umber, P.sienna, "#8a6420", P.midnight]), r.pick([1.5, 2, 3]));
        if (r() < 0.34) { const v = r.range(0.25, 0.8); tiles.pull([on(0.08, v), on(r.range(0.7, 1.05), v + r.gauss() * 0.12)], r() < 0.55 ? mixed(c, P.chalk, 0.5) : mixed(c, P.sienna, 0.4), r.pick([1.5, 2, 3, 3.5])); }
      }
      a += da;
    }
  }
  // the sun itself, an eye
  const eye = (layers, x, y, s, rot, tones) => {
    layers[0].fill(jog(lens(x, y, s, s * 0.5, rot), 0.7), tones[0]);
    layers[1].fill(jog(lens(x, y, s * 0.72, s * 0.38, rot), 0.5), tones[1]);
    layers[2].fill(jog(arcOf(x, y, s * 0.27, 0, TAU, 11), 0.5), tones[2]);
    layers[3].fill(jog(arcOf(x - s * 0.06, y - s * 0.05, s * 0.11, 0, TAU, 7), 0.4), tones[3]);
    // the lids, one pull each, meeting past the corner
    const rim = lens(x, y, s * 1.14, s * 0.62, rot);
    for (const lid of [rim.slice(0, 11), [...rim.slice(10), rim[0]]]) layers[1].pull(lid, tones[2], Math.max(1.5, s * 0.11));
  };
  // vines and eyes are painted over the courses, in floors of their own
  const over = Array.from({ length: 4 }, sheaf);
  const slab = (q0, q1, a, da, k = 0.045) => dab((u, v) => round(q0 + (q1 - q0) * v, a + da * u), r, { drag: 0.22, wear: k });
  tiles.fill(jog(arcOf(...sun, 67, 0, TAU, 24), 1.5), P.umber);
  // laid in broken wedges, ring by ring, no two of a length
  for (const [q0, q1, tones] of [[55, 65, [P.gold, P.ochre, P.straw, P.midnight]], [45, 54, [P.midnight, P.navy, P.ultramarine, P.void]], [33, 44, [P.straw, P.bone, P.chalk, P.gold]], [21, 32, [P.ultramarine, P.navy, P.cobalt, P.teal]], [10, 20, [P.bone, P.straw, P.ochre]]])
    for (let a = r(); a < TAU + 0.6; ) { const da = r.range(7, 15) / q1; disc.fill(slab(q0, q1, a, da * 0.88), r.pick(tones)); a += da; }
  disc.fill(jog(arcOf(...sun, 9, 0, TAU, 10), 0.8), P.void);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + r.gauss() * 0.03; const q = r.range(86, 108); disc.fill(ribbon([round(66, a), round((66 + q) / 2, a + r.gauss() * 0.02), round(q, a + r.gauss() * 0.03)], swell(9, { from: 0.85, to: 0.06, press: 0.1, lift: 0.9, ease: 0.8 }), r, { step: 6 }), r.pick([P.midnight, P.umber, P.ultramarine, P.ochre])); }

  // tree-of-life spirals breaking over the courses: one breath each, thickening out of the turn
  const vine = (cx, cy, q, a0, turns, dir, lw) => {
    const pts = curl(cx, cy, q, a0, turns, dir, 0.1);
    const press = (t) => lw * (0.3 + 1.05 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.95) ** 0.72) ** 0.9) * (1 - 0.25 * t);
    const turn = pts.map(([x, y], i) => { const [m, e] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]]; const l = Math.hypot(e[0] - m[0], e[1] - m[1]) || 1; return [x, y, -(e[1] - m[1]) / l, (e[0] - m[0]) / l]; });
    const lane = (from, to, o) => turn.slice(Math.floor(from * pts.length), Math.ceil(to * pts.length)).map(([x, y, u, v], i) => { const w = press(from + i / pts.length) * o; return [x + u * w, y + v * w]; });
    wood.fill(ribbon(pts, press, r, { rough: 0.045 }), r.pick([P.umber, "#6b4420", "#5a3618"]));
    for (let k = 0; k < 5; k++) { const from = r.range(0, 0.62); over[0].fill(ribbon(lane(from, from + r.range(0.16, 0.36), r.range(-0.34, 0.34)), swell(lw * r.range(0.16, 0.3), { from: 0.2, press: 0.3 }), r), r.pick([P.sienna, "#3a2618", "#8f5a2a"])); }
    for (const [from, to] of [[0.03, 0.4], [0.36, 0.7], [0.68, 0.94]]) over[1].fill(ribbon(turn.slice(Math.floor(from * pts.length), Math.ceil(to * pts.length)).map(([x, y], i) => { const w = press(from + i / pts.length) * 0.24; return [x - w, y - w]; }), swell(lw * r.range(0.26, 0.38), { from: 0.12, to: 0.05, press: 0.4, lift: 0.55 }), r), r.pick([P.chalk, P.straw]));
    const e = pts[pts.length - 1];
    over[0].fill(jog(arcOf(...e, lw * 0.9, 0, TAU, 9), 0.6), r.pick([P.midnight, P.ultramarine]));
    over[1].fill(jog(arcOf(...e, lw * 0.4, 0, TAU, 6), 0.4), P.bone);
    for (let i = 3; i < pts.length - 26; i += Math.floor(r.range(7, 15))) {
      const [x, y, u, v] = turn[i];
      const s = (x - cx) * u + (y - cy) * v > 0 ? 1 : -1;
      const l = r.range(13, 22);
      const lean = r.range(-0.1, 0.35) * l;
      const w = press(i / pts.length) * 0.4;
      wood.fill(ribbon([[x + u * s * w, y + v * s * w], [x + u * s * (w + l * 0.5) - v * s * lean * 0.3, y + v * s * (w + l * 0.5) + u * s * lean * 0.3], [x + u * s * (w + l) - v * s * lean, y + v * s * (w + l) + u * s * lean]], swell(9, { from: 0.8, to: 0.04, press: 0.12, lift: 0.88, ease: 0.9 }), r, { step: 5 }), r.pick([P.midnight, P.ultramarine, P.bone, P.umber, P.ochre]));
    }
  };
  vine(206, 176, 88, 2.6, 2.5, 1, 10);
  vine(352, 118, 58, 0.6, 2.1, -1, 8);
  vine(206, 808, 96, -1.2, 2.7, -1, 11);
  vine(352, 716, 56, 1.8, 2, 1, 8);
  vine(300, 1010, 70, 0.4, 2.3, 1, 9);
  vine(176, 1176, 62, 2.2, 2.2, -1, 9);
  eye(over, 176, 338, 34, -0.35, [P.midnight, P.bone, P.ultramarine, P.void]);
  eye(over, 236, 640, 28, 0.4, [P.umber, P.straw, P.midnight, P.bone]);
  eye(over, 372, 880, 30, -0.7, [P.midnight, P.bone, P.umber, P.straw]);
  eye(over, 210, 1330, 34, 0.15, [P.umber, P.bone, P.ultramarine, P.void]);
  eye(over, 330, 1440, 26, -0.4, [P.midnight, P.straw, P.midnight, P.bone]);

  // robe: a crowded cloth of cells down the right, scalloped into half-moons
  const cloth = [P.ochre, "#b07c2a", "#9a6a24", P.gold, "#d6ab3f", P.midnight, P.void, P.bone, "#cdbf98", P.navy, P.umber, P.ultramarine, "#7d5a28", P.ochre, P.gold];
  const dark = (c) => [P.midnight, P.void, P.navy, P.umber, P.ultramarine].includes(c);
  /** A patch laid along its longer side. */
  const patch = (x, y, a, b, drag = 0.1, wear = 0.03) => { const flip = r() < 0.5; const k = Math.min(drag, 6 / Math.max(a, b)); return dab(b > a ? (u, v) => [x + v * a, y + (flip ? 1 - u : u) * b * (1 - k * 0.6)] : (u, v) => [x + (flip ? 1 - u : u) * a * (1 - k * 0.6), y + v * b], r, { drag: k, wear }); };
  const quad = (x, y, a, b) => [[x, y], [x + a, y], [x + a, y + b], [x, y + b]];
  const cell = (x, y, a, b) => {
    if (x + a < seam(y + b / 2) + 4) return;
    const x0 = Math.max(x, seam(y + b / 2) + r.range(2, 6));
    [x, a] = [x0, x + a - x0];
    if (a < 5) return;
    const c = r.pick(cloth);
    const lit = dark(c) ? [P.gold, P.straw, P.ochre, P.bone] : [P.midnight, P.umber, P.void, P.navy, P.bone];
    const ink = r.pick(lit);
    const own = mixed(c, r() < 0.5 ? P.straw : P.umber, r() * 0.25);
    robe.fill(patch(x + 1, y + 1, a - 2, b - 2), own);
    // hairs of the square brush in the bigger patches
    if (a * b > 700) for (let i = 0; i < 2; i++) { const v = r.range(0.15, 0.85); const t = b > a ? [[x + a * v, y + b * 0.08], [x + a * v + r.gauss() * 2, y + b * r.range(0.6, 0.95)]] : [[x + a * 0.08, y + b * v], [x + a * r.range(0.6, 0.95), y + b * v + r.gauss() * 2]]; robe.pull(t, mixed(c, r() < 0.5 ? P.straw : P.umber, 0.42), Math.min(a, b) * r.range(0.07, 0.16)); }
    if (r() < 0.7) { const w = r.pick([1.5, 2, 3]); floors[0].pull(jog([[x + 1, y + b - 2], [x + a / 2, y + b - 1.5], [x + a - 1, y + b - 2]], 0.6), P.void, w); floors[0].pull(jog([[x + a - 1.5, y + b - 2], [x + a - 1.5, y + b * 0.5], [x + a - 2, y + 2]], 0.6), P.void, w); }
    const [cx, cy, s] = [x + a / 2, y + b / 2, Math.min(a, b) / 2];
    if (s < 6) return;
    const k = Math.floor(r() * 12);
    if (k === 0) for (let i = 1; i < 5; i++) { if (a / 2 - i * 4.5 < 2 || b / 2 - i * 4.5 < 2) break; floors[i].fill(patch(x + i * 4.5, y + i * 4.5, a - i * 9, b - i * 9, 0.08), i % 2 ? ink : r.pick([c, ...lit])); }
    else if (k <= 2) for (let j = 0; j < Math.max(1, Math.floor(b / a)); j++) { const yy = b > a ? y + (j + 0.5) * (b / Math.floor(b / a)) : cy; floors[1].fill(ribbon(curl(cx, yy, s * 0.84, r() * TAU, 2.2, r() < 0.5 ? 1 : -1), swell(clamp(s * 0.36, 3.4, 7), { from: 0.25, to: 0.45, press: 0.3, lift: 0.7 }), r), ink); }
    else if (k === 3) eye(floors.slice(1), cx, cy, s * 0.9, a > b ? 0 : Math.PI / 2 + r.gauss() * 0.2, [ink, r.pick([P.bone, P.straw]), r.pick([P.midnight, P.ultramarine]), P.void]);
    else if (k <= 5) { const t = Math.max(6, s * 0.7); for (let yy = y + 2; yy + t < y + b; yy += t) for (let xx = x + 2; xx + t <= x + a; xx += t) floors[1].fill(jog((r() < 0.5 ? [[0, 1], [1, 1], [0.5, 0]] : [[0, 0], [1, 0], [0.5, 1]]).map(([u, v]) => [xx + u * t * 0.92, yy + v * t * 0.9]), 0.7), r.pick([ink, ink, ...lit])); }
    else if (k === 6) { floors[1].fill(jog(arcOf(cx - 1.5, cy, s * 0.8, Math.PI / 2, Math.PI * 1.5, 9), 0.7), ink); floors[1].fill(jog(arcOf(cx + 1.5, cy, s * 0.8, -Math.PI / 2, Math.PI / 2, 9), 0.7), r.pick(lit)); }
    else if (k === 7) { const t = Math.max(5, s / 3); for (let yy = y + 2, j = 0; yy + t < y + b; yy += t, j++) for (let xx = x + 2 + (j % 2) * t; xx + t <= x + a; xx += t * 2) floors[1].fill(jog(quad(xx, yy, t, t), 0.7), r.pick([ink, ink, ink, P.bone])); }
    else if (k === 8) for (let yy = y + 6; yy < y + b - 4; yy += 7) floors[1].fill(ribbon(jog(Array.from({ length: Math.max(3, Math.floor(a / 6)) }, (_, i) => [x + 2 + i * 6, yy + (i % 2 ? 4 : 0)]), 0.5), swell(r.range(2.6, 3.8), { from: 0.5, to: 0.15, press: 0.2, lift: 0.55 }), r), ink);
    else if (k === 9) for (let i = 0; i < 4; i++) { const q = 0.88 - i * 0.22; floors[i + 1].fill(jog(arcOf(0, 0, 1, 0, TAU, 12).map(([u, v]) => [cx + u * q * a * 0.46, cy + v * q * b * 0.46]), 0.7), i % 2 ? c : r.pick([ink, ink, P.bone])); }
    else if (k === 10) for (let xx = x + 4; xx < x + a - 2; xx += r.range(4.5, 7.5)) { const l = [[xx, y + 3], [xx + r.gauss() * 1.4, cy], [xx + r.gauss(), y + b - 2]]; floors[1].pull(r() < 0.3 ? l.reverse() : l, r.pick(lit), r.pick([2, 3, 4])); }
    else for (let yy = y + 6; yy < y + b - 3; yy += 8) for (let xx = x + 6; xx < x + a - 3; xx += 8) floors[1].pull([[xx + r.gauss(), yy + r.gauss()]], r.pick([ink, P.bone]), r.pick([4, 5, 6]));
  };
  const split = (x, y, a, b) => {
    if (a > 62 || (a > 30 && a > b * 0.8 && r() < 0.75)) { const q = r.range(0.32, 0.68); split(x, y, a * q, b); split(x + a * q, y, a * (1 - q), b); }
    else if (b > 92 || (b > 32 && r() < 0.7)) { const q = r.range(0.3, 0.7); split(x, y, a, b * q); split(x, y + b * q, a, b * (1 - q)); }
    else cell(x, y, a, b);
  };
  split(370, -4, 354, H + 8);
  /** A line down the panel, set down and lifted as the arm allows. */
  const down = (m, x, lw, tones, [lo, hi], keep = 1) => {
    for (let y = -20; y < H; ) {
      const l = r.range(lo, hi);
      if (r() < keep) m.pull(Array.from({ length: Math.ceil(l / 22) + 1 }, (_, i) => { const v = y + (l * i) / Math.ceil(l / 22); return [x(v), v]; }), r.pick(tones), lw * r.range(0.8, 1.35));
      y += l * r.range(0.66, 0.9);
    }
  };
  // a cord of beads along the scalloped seam
  down(floors[4], (y) => seam(y) - 2, 9, [P.void, P.midnight, P.void], [70, 150]);
  down(floors[4], (y) => seam(y) - 1 + 2.4 * Math.sin(y / 9), 2, [P.umber, P.slate], [30, 90], 0.6);
  const beads = sheaf();
  for (let y = 6; y < H; y += r.range(11, 17)) beads.pull([[seam(y) - 1, y]], r.pick([P.straw, P.gold, P.bone, P.chalk]), r.pick([4, 5, 6]));

  // border strip: rules, rubbed gold, stitches
  for (const [x, lw, c] of [[STRIP + 2, 5.5, P.ochre], [STRIP + 11, 3, P.midnight], [STRIP - 13, 3, P.gold], [STRIP - 20, 2.4, P.ochre], [16, 3, P.slate]]) down(strip, (y) => x + 2 * n(y / 170, x), lw, [c, c, P.straw], [60, 210], 0.9);
  for (let y = 60, i = 0; y < H - 40; i++) {
    const s = r.range(15, 24);
    const x = 50 + r.gauss() * 3;
    const gilt = [P.ochre, "#a8742a", P.gold, "#7d5a28", P.straw];
    /** A petal pressed at the rim and drawn in to the heart. */
    const petal = (a, q, c, w) => strip.fill(ribbon([1, 0.62, 0.3, 0.06].map((k) => [x + Math.cos(a) * q * k, y + Math.sin(a) * q * 1.3 * k]), swell(w, { from: 0.7, to: 0.08, press: 0.3, lift: 0.7 }), r, { step: 5 }), c);
    if (i % 3 === 0) { for (let j = 0; j < 8; j++) petal(((j + 0.43) / 8) * TAU + r.gauss() * 0.05, s * (j % 2 ? 0.74 : 1.08), r.pick(j % 2 ? [P.slate, P.navy, P.bone] : gilt), s * 0.62); eye(floors.slice(1), x, y, s * 0.36, r.gauss(), [P.void, P.bone, P.midnight, P.void]); }
    else if (i % 3 === 1) strip.fill(ribbon(curl(x, y, s * 0.9, r() * TAU, 2, i % 2 ? 1 : -1), swell(6, { from: 0.2, to: 0.35, press: 0.35, lift: 0.7 }), r), r.pick([P.ochre, P.gold, "#a8742a"]));
    else { for (let j = 0; j < 5; j++) strip.fill(ribbon(jog([[x - 12.5 + j * 6, y + 9], [x - 12.5 + j * 6, y], [x - 12.5 + j * 6, y - 11]], 0.7), swell(6.5, { from: 0.8, to: 0.06, press: 0.15, lift: 0.85 }), r, { step: 4 }), r.pick([...gilt, P.slate])); strip.pull(jog([[x - 17, y + 13], [x, y + 14], [x + 18, y + 13]], 0.8), r.pick(gilt), 3.4); }
    y += s * 1.6 + r.range(20, 34);
  }
  // rubbed back to the ground again, so nothing on the strip sits new
  for (let i = 0; i < 54; i++) { const [x, y, l] = [r.range(10, STRIP - 6), r.range(0, H), r.range(24, 90)]; floors[4].pull(Array.from({ length: 4 }, (_, j) => [x + r.gauss() * 2, y + (l * j) / 3]), r.pick([P.void, P.midnight, P.navy, "#1b2658"]), r.range(3, 9), 0.75); }

  // gothic wash: grey, thin, the mosaic grinning through it
  const wash = sketch(W, H, (g) => {
    g.fillStyle = g.strokeStyle = "#000";
    const k = rng(8);
    spire(g, 530, 2110, 270, 640, k);
    spire(g, 176, 2110, 210, 470, k);
    spire(g, 676, 2110, 200, 420, k);
    spire(g, 350, 2110, 330, 960, k);
  });
  const grey = field(W, H, (x, y) => {
    const a = wash.data[(y * W + x) * 4 + 3];
    const worn = n.fbm(x / 16, y / 30, 4) + 0.5 * n.fbm(x / 60, y / 60, 3);
    const thin = 0.42 - 0.5 * smooth(1230, 1500, y);
    if (!a || x < STRIP + 12 || worn < -0.42 + thin * 0.34) return [0, 0, 0, 0];
    const c = blend("#c3c2c6", "#6d7393", smooth(1200, 2000, y) * 0.9 + 0.5 * n.fbm(x / 34, y / 70, 4));
    return [...blend(c, P.midnight, Math.max(0, smooth(1880, 2100, y) * 0.55 + n.fbm(x / 9, y / 26, 3) - 0.3)), a];
  });
  const g2 = paint(grey, {
    brush: true,
    layers: [{ w: 17, len: [3, 9], tol: 0, gap: 0.62, bristles: 3, jitter: 12 }, { w: 8, len: [3, 9], tol: 46, gap: 0.95, bristles: 2, jitter: 11 }, { w: 3.6, len: [3, 9], tol: 104, gap: 1.6, bristles: 1, jitter: 9 }],
    accents: ACCENT.stone, accentRate: 0.12, accentMix: 0.3, seed: 5, quant: 17, sigma: 3, flow: () => Math.PI / 2, flowWeight: 0.5,
  });

  // glaze, rubbing and fibres over everything
  const t = sheaf();
  for (let i = 0; i < 120; i++) {
    const [x, y] = [r.range(20, W), r.range(0, H)];
    const [a, l] = [Math.PI / 2 + r.gauss() * 0.5, r.range(40, 140)];
    t.pull(Array.from({ length: 5 }, (_, j) => [x + (Math.cos(a + j * 0.06) * (l * j)) / 4, y + (Math.sin(a + j * 0.06) * (l * j)) / 4]), r.pick(x < STRIP ? [P.navy, P.slate, P.void] : [P.straw, P.umber, P.chalk, P.ochre, P.midnight]), r.range(4, 14), r.pick([0.2, 0.28, 0.36]));
  }
  const rip = torn(W, H, 11, 14, 6);
  const lip = frayed(rip, r, [P.bone, P.chalk, "#d8cdb0", P.umber]);
  const clip = '<clipPath id="po"><path d="' + trace(rip.map(([x, y]) => [Math.round(x), Math.round(y)]), true) + '"/></clipPath>';
  const sheets = [tiles, disc, wood, ...over, robe, strip, ...floors, beads];
  return {
    svg: plate(w, h, res, clip, '<g clip-path="url(#po)" opacity=".999"><path fill="#a8742a" d="M0 0H720V2080H0"/><path fill="#0e1438" d="M0 0H104V2080H0"/>', thrift(p.body, 1.1), ...sheets.map((m) => m.svg()), '<g opacity=".94">' + thrift(g2.body) + "</g>", t.svg(), lip.svg(), "</g>"),
    study: grey, count: p.count + g2.count + [...sheets, t, lip].reduce((sum, m) => sum + m.count, 0),
  };
}

// ── lapis ─────────────────────────────────────────────────────────────────
export function lapis() {
  const [w, h, res] = [360, 900, 2];
  const [W, H] = [w * res, h * res];
  const r = rng(91);
  const n = noise2(92);
  const sky = ramp([[0, "#0a1038"], [0.2, "#162070"], [0.42, "#2338a8"], [0.62, "#4055c8"], [0.8, "#7c88d8"], [1, "#c3c2e0"]]);
  // cloud banks: boules stacked back to front, so each one scallops the last
  const heap = (y0, x0, x1, top, q) => {
    const out = [];
    for (let row = 0; row < 5; row++)
      for (let x = x0 + r.range(-40, 10); x < x1; x += q * r.range(0.7, 1.25)) {
        const s = q * (0.62 + 0.2 * row) * r.range(0.6, 1.25);
        out.push([x + r.gauss() * 14, y0 - top(x) * (1 - row / 4.4) + r.gauss() * q * 0.3, s]);
      }
    return out;
  };
  const hill = (c, wide, high) => (x) => high * Math.exp(-(((x - c) / wide) ** 2));
  const banks = [
    { y: 640, b: heap(630, 430, 800, hill(690, 130, 150), 44), tone: 0.1 },
    { y: 960, b: heap(950, -60, 330, hill(40, 150, 210), 54), tone: 0.2 },
    { y: 1300, b: heap(1290, 250, 800, hill(610, 190, 260), 60), tone: 0.36 },
    { y: 1740, b: heap(1730, -60, 800, (x) => 60 + 150 * Math.exp(-(((x - 60) / 170) ** 2)) + 110 * Math.exp(-(((x - 660) / 120) ** 2)), 58), tone: 0.62 },
  ];
  const far = sketch(W, H, (g) => {
    g.fillStyle = g.strokeStyle = "#000";
    const k = rng(4);
    spire(g, 440, 1790, 260, 640, k);
    spire(g, 640, 1790, 180, 400, k);
    spire(g, 270, 1790, 180, 420, k);
    spire(g, 110, 1790, 210, 460, k);
  });
  const rims = [];
  const cloud = new Uint8Array(W * H);
  const study = field(W, H, (x, y) => {
    const v = y / H;
    const [wx, wy] = [x + 26 * n.fbm(x / 90, y / 90, 4), y + 26 * n.fbm(x / 90 + 7, y / 90, 4)];
    let c = sky(clamp(v * 1.02 + 0.13 * n.fbm(wx / 260, wy / 90, 5) - 0.02));
    c = blend(c, P.violet, Math.max(0, n.fbm(wx / 210 + 4, wy / 130, 4)) * 0.7);
    c = blend(c, P.teal, Math.max(0, n.fbm(wx / 190 - 8, wy / 110, 4)) * 0.4);
    c = blend(c, P.void, 0.6 * Math.max(0, 1 - v * 3.2) * (0.6 + n.fbm(wx / 100, wy / 80, 3)));
    for (const [bi, { b, tone }] of banks.entries()) {
      if (bi === 3 && y > 1100) {
        const a = far.data[(y * W + x) * 4 + 3] / 255;
        c = blend(c, blend(blend("#26348c", "#8d95cc", smooth(1330, 1720, y)), P.periwinkle, 0.4 * Math.max(0, n.fbm(x / 9, y / 40, 3))), a * 0.92);
      }
      let [best, hit] = [-1, null];
      for (let j = b.length - 1; j >= 0 && !hit; j--) { const o = b[j]; const q = o[2] - Math.hypot(wx - o[0], (wy - o[1]) * 1.08); if (q > 0) [best, hit] = [q, o]; }
      if (!hit || best <= 0) continue;
      const [nx, ny] = [(wx - hit[0]) / hit[2], (wy - hit[1]) / hit[2]];
      const lift = clamp(0.42 - 0.42 * nx * 0.7 - 0.62 * ny + 0.45 * n.fbm(wx / 34, wy / 34, 4));
      const base = blend(sky(clamp(tone + 0.02)), sky(clamp(tone + 0.56)), smooth(0.2, 1, lift));
      const mist = clamp((wy - banks[bi].y + 110) / 150);
      if (mist < 0.6) cloud[y * W + x] = 1;
      let q = blend(base, c, mist * mist);
      const edge = Math.exp(-((best / 5.5) ** 2));
      q = blend(q, lift > 0.5 ? P.straw : P.periwinkle, edge * (0.25 + 0.55 * smooth(0.4, 0.9, lift)) * (1 - mist));
      q = blend(q, "#121a5c", Math.exp(-(((best - 14) / 9) ** 2)) * 0.45 * (1 - mist));
      q = blend(q, lift > 0.95 ? P.straw : P.blush, 0.72 * smooth(0.7, 1, lift) * (1 - mist));
      c = q;
    }
    c = blend(c, "#c9cbe6", smooth(1560, 1790, y) * (0.42 + 0.6 * n.fbm(wx / 160, wy / 40, 4)));
    return c;
  });
  banks.forEach(({ b, y }) => b.forEach((o, i) => o[1] < y - 90 && rims.push([...o, b.slice(i + 1)])));
  const see = dipper(study);
  const drift = (x, y) => (y > 1240 && y < 1700 && far.data[(Math.min(H - 1, y | 0) * W + Math.min(W - 1, x | 0)) * 4 + 3] > 120 ? Math.PI / 2 : n.curl(x / 300, y / 300, 2));
  const p = paint(study, {
    brush: true,
    layers: [
      { w: 74, len: [3, 5], tol: 0, gap: 0.5, bristles: 1, jitter: 6 },
      { w: 42, len: [4, 8], tol: 0, gap: 0.62, bristles: 4, jitter: 9 },
      { w: 21, len: [4, 12], tol: 40, gap: 0.88, bristles: 4, jitter: 12 },
      { w: 10.5, len: [4, 14], tol: 62, gap: 1.1, bristles: 2, jitter: 12 },
      { w: 5.5, len: [4, 14], tol: 96, gap: 1.5, bristles: 1, jitter: 10 },
    ],
    accents: ACCENT.night, accentRate: 0.18, accentMix: 0.42, sigma: 7, seed: 9, quant: 12, flow: drift, flowWeight: 0.9,
  });

  // the wind, in long pulls that ride the same eddies as the coats below them
  const wind = pulls();
  for (let i = 0; i < 150; i++) {
    let [x, y] = [r.range(10, W - 10), r() ** 1.15 * 1560];
    const pts = [];
    const steps = r.range(9, 30);
    let a = drift(x, y);
    for (let k = 0; k < steps; k++) {
      const b = drift(x, y);
      a += clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -0.34, 0.34);
      if (x < 4 || x > W - 4 || y < 4 || cloud[(y | 0) * W + (x | 0)] || (y > 1150 && far.data[((y | 0) * W + (x | 0)) * 4 + 3])) break;
      pts.push([x, y]);
      x += Math.cos(a) * 13;
      y += Math.sin(a) * 13;
    }
    if (pts.length < 6) continue;
    if (r() < 0.4) pts.reverse();
    const v = y / H;
    const c = blend(see(...pts[pts.length >> 1], 5), r.pick([P.periwinkle, P.cobalt, P.violet, P.teal, P.cobalt, P.void]), r.range(0.12, 0.36) * (0.5 + v * 0.7)).map((q) => q + r.gauss() * 8);
    const wide = r.range(5, 17);
    wind.lay(pts, tint(c), wide);
    if (wide > 8) wind.lay(beside(pts, r.range(-0.3, 0.3) * wide, r() * 0.3, r.range(0.6, 0.95)), tint(c.map((q) => q + r.pick([-20, 18, 26]))), wide * r.range(0.12, 0.24));
  }

  const whole = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  // star chart: broken gilt circles off the middle, divided by hand
  const chart = sheaf();
  const faint = (pts, c, w, o = 0.5) => { const under = see(...pts[pts.length >> 1], 4); if (under) chart.pull(pts, tint(blend(under, c, o), 17), w); };
  const ring = (x, y, q, tones, w, { keep = 0.8, run = [70, 230] } = {}) => {
    for (let a = r(); a < TAU + 0.6; ) {
      const da = r.range(...run) / q;
      if (r() < keep) faint(arcOf(x, y, q + r.gauss() * 0.8, a, a + da, Math.max(3, Math.ceil((da * q) / 16))), r.pick(tones), w * r.range(0.8, 1.6), r.range(0.26, 0.56));
      a += da * r.range(0.82, 1.06);
    }
  };
  const [cx, cy] = [250, 640];
  for (const q of [92, 98, 176, 262, 274, 290, 402, 410, 560]) ring(cx, cy, q, [P.periwinkle, P.bone, P.straw, P.periwinkle], q === 274 ? 2.8 : 2);
  for (let i = 0; i < 144; i++) { const a = (i / 144) * TAU; if (r() < 0.8) faint([[cx + Math.cos(a) * 275, cy + Math.sin(a) * 275], [cx + Math.cos(a) * (i % 6 ? 284 : 291), cy + Math.sin(a) * (i % 6 ? 284 : 291)]], P.bone, i % 6 ? 1.5 : 3); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13; faint([98, 180, 262].map((q) => [cx + Math.cos(a) * q, cy + Math.sin(a) * q]), P.periwinkle, 1.5, 0.4); }
  ring(cx + 78, cy - 60, 150, [P.straw, P.ochre], 2.8, { keep: 0.88 });
  for (let i = 0; i < 9; i++) {
    const pts = curl(r.range(60, 660), r.range(70, 700), r.range(22, 46), r() * TAU, 2.3, r() < 0.5 ? 1 : -1);
    chart.fill(ribbon(pts, swell(r.range(2.8, 4), { from: 0.2, to: 0.12, press: 0.3, lift: 0.6 }), r), tint(blend(see(...pts[0], 6), P.periwinkle, r.range(0.24, 0.42)), 17));
  }
  // gold drawn along the crowns of the clouds, curling in like carved scrolls
  const crowns = pulls();
  const scrolls = sheaf();
  for (const [x, y, q, front] of rims) {
    const f = r() < 0.6 ? 1 : -1;
    const clear = ([u, v]) => u > 6 && u < W - 6 && !front.some((o) => Math.hypot(u - o[0], (v - o[1]) * 1.08) < o[2] * 0.96);
    const long = r() < 0.22 ? 1.2 : r.range(0.28, 0.44);
    const rim = curl(x, y, q * 1.01, -Math.PI / 2 - f * 1.25, long, f, 0.5);
    const tones = r() < 0.7 ? [P.straw, P.ochre, P.bone, P.gold] : [P.bone, P.periwinkle, P.chalk];
    let run = [];
    const lay = () => {
      if (run.length > 4) {
        const c = r.pick(tones);
        const wide = clamp(q * 0.12, 3.5, 7.5) * r.range(0.8, 1.35);
        const base = see(...run[run.length >> 1], 4);
        // the turn of the lobe below its light
        for (let k = 2; k > 0; k--) if (r() < 0.7) {
          const under = beside(run, f * wide * (0.6 + k * 0.95), r() * 0.3, r.range(0.75, 1));
          const m = see(...under[under.length >> 1], 4);
          if (m && under.length > 2) crowns.lay(under, tint(blend(m, c, 0.42 - k * 0.12).map((v) => v + r.gauss() * 9)), wide * r.range(0.9, 1.5));
        }
        if (long > 1 && run.length > 14) scrolls.fill(ribbon(run, swell(wide * 0.9, { from: 0.2, to: 0.1, press: 0.35, lift: 0.6 }), r), c);
        else {
          crowns.lay(run, tint(blend(base ?? [200, 200, 220], c, r.range(0.7, 1))), wide);
          if (r() < 0.55) crowns.lay(beside(run, -f * wide * 0.16, 0.1 + r() * 0.2, r.range(0.6, 0.9)), P.chalk, wide * 0.24);
        }
      }
      run = [];
    };
    for (const pt of rim) clear(pt) ? run.push(pt) : lay();
    lay();
  }
  // stars: a dab each way, no two rays of a length
  const m = sheaf();
  const spark = (x, y, s, c) => { for (const [a, l] of [[0, 1], [Math.PI / 2, 1.4], [Math.PI / 4, 0.45], [-Math.PI / 4, 0.45]]) { const b = a + r.gauss() * 0.07; const [e, k] = [r.range(0.75, 1.15), r.range(0.75, 1.15)]; m.fill([[x + Math.cos(b) * s * l * e, y + Math.sin(b) * s * l * e], [x + Math.cos(a + 1.57) * s * 0.13, y + Math.sin(a + 1.57) * s * 0.13], [x - Math.cos(b) * s * l * k, y - Math.sin(b) * s * l * k], [x - Math.cos(a + 1.57) * s * 0.13, y - Math.sin(a + 1.57) * s * 0.13]], c); } };
  const stars = Array.from({ length: 34 }, () => [r.range(30, 690), r.range(30, 1000) * r.range(0.4, 1), r.range(5, 17)]);
  stars.forEach(([x, y, s]) => spark(x, y, s, r.pick([P.chalk, P.bone, P.straw, P.periwinkle])));
  for (let i = 0; i < 9; i++) { const [[ax, ay], [bx, by]] = [stars[i], stars[i + 9]]; faint([[ax, ay], [(ax + bx) / 2 + r.gauss() * 2, (ay + by) / 2], [bx, by]], P.bone, 1.5, 0.32); }
  for (let i = 0; i < 210; i++) { const [x, y, a, l] = [r.range(8, W - 8), r() ** 1.3 * H, r() * TAU, r.range(1, 5)]; m.pull([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], r.pick([P.chalk, P.periwinkle, P.straw, P.periwinkle]), r.pick([1.5, 2, 2, 3, 4])); }

  // swallows, crossing from the lower left and climbing: one pull for a wing, one for the body, a flick for each streamer
  const birds = sequence();
  const bend = (p0, p1, p2, k = 9) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k; const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });
  let nth = 0;
  const swallow = (x, y, s, rot, lift, tone) => {
    const put = ([a, b]) => [x + (a * Math.cos(rot) - b * Math.sin(rot)) * s, y + (a * Math.sin(rot) + b * Math.cos(rot)) * s];
    const press = (pts, width, shape, c) => { const [line, w] = audition(pts.map(put), width * s, shape.map(put), 700 + nth++); birds.lay(line, c, w); return line; };
    const shade = (pts) => tint(blend(see(...put(pts[pts.length >> 1]), 6) ?? [30, 40, 110], P.midnight, 0.32));
    const wing = (side, k, c, under) => {
      const at = (list) => list.map(([a, b]) => [a, b * side * k]);
      const lead = [...bend([14, 2], [21, 20], [6, 40], 6), ...bend([6, 40], [-8, 62], [-46, 82], 8).slice(1)];
      const trail = [...bend([-46, 82], [-17, 48], [-13, 28], 8), ...bend([-13, 28], [-17, 14], [-13, 0], 6).slice(1)];
      const back = trail.toReversed();
      /** A place on the wing: t from shoulder to tip, f from the leading edge to the trailing one. */
      const on = (t, f) => {
        const mix = (list) => { const e = t * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(e)); return [0, 1].map((d) => list[i][d] + (list[i + 1][d] - list[i][d]) * (e - i)); };
        const [p, q] = [mix(lead), mix(back)];
        return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      };
      const arm = Array.from({ length: 19 }, (_, i) => i / 18);
      if (s > 0.5) birds.lay(at([0.15, 0.4, 0.65, 0.9].map((t) => on(t, 0.75))).map(([a, b]) => put([a - 5, b + 6])), shade(at([on(0.4, 1)])), 15 * s);
      // the whole wing in one pressed sweep, from the shoulder over the wrist and off at the tip
      birds.shape(ribbon(at(arm.map((t) => on(t, 0.5))).map(put), (t) => { const [p, q] = [on(t, 0), on(t, 1)]; return Math.hypot(p[0] - q[0], (p[1] - q[1]) * k) * s * 0.98 + 0.6; }, r, { rough: 0.035 }), c);
      // what the hairs leave in it: feathers drawn out from the arm toward the tip, lifting at the trailing edge
      const many = s > 1 ? 7 : s > 0.6 ? 5 : 3;
      for (let i = many - 1; i >= 0; i--) {
        const t0 = 0.04 + (0.58 * (i + r.range(-0.2, 0.2))) / many;
        const reach = r.range(0.22, 0.34);
        const pts = [0, 0.33, 0.66, 1].map((u) => on(clamp(t0 + reach * u), 0.3 + 0.7 * u ** 1.4));
        birds.lay(at(pts).map(put), r.pick(under), Math.max(1.5, r.range(2.6, 4.6) * s));
      }
      // light along the leading edge, over the wrist in one go
      birds.shape(ribbon(at(arm.slice(1, 17).map((t) => on(t, 0.12))).map(put), swell(Math.max(2, 6.4 * s), { from: 0.4, to: 0.08, press: 0.4, lift: 0.5 }), r), P.chalk);
    };
    wing(-1, lift, tint(blend(tone, P.ash, 0.45)), [P.slate, P.periwinkle, "#39447c", P.ash]);
    wing(1, 0.95 - 0.55 * lift, mixed(tone, P.periwinkle, 0.4), [P.slate, P.periwinkle, P.ash]);
    if (s > 0.5) birds.lay([[24, 4], [0, 6], [-30, 2], [-56, -4]].map(put), shade([[0, 6]]), 13 * s);
    // the streamers are drawn out of the body, not stuck on
    for (const [tip, from] of [[[-78, -22], -3], [[-74, 18], 3]]) birds.lay([[-6, from], [-26, from * 1.5], [-48, tip[1] * 0.5], tip].map(put), tone, 7.6 * s);
    const trunk = [...bend([35, 0], [20, -12], [-18, -7]), [-48, -4], [-48, 4], ...bend([-18, 8], [16, 13], [35, 0])];
    press([[31, 0], [16, -0.5], [-6, 0], [-28, 0], [-46, -2]], 17, trunk, tone);
    birds.lay([[29, -3], [14, -6], [-8, -4.5], [-32, -4]].map(put), P.slate, Math.max(1.5, 5.4 * s));
    birds.lay([[18, 6], [4, 6.5], [-18, 3.5]].map(put), P.ash, Math.max(1, 3 * s));
    birds.lay([[28, -0.6], [34, -0.2], [41, 0.6]].map(put), P.navy, Math.max(1.5, 4 * s));
    if (s > 0.5) birds.lay([[25.5, -2], [24, -1.6]].map(put), P.void, 3.4 * s);
  };
  for (const [x, y, s, rot, lift] of [[690, 130, 0.34, -0.5, 0.8], [600, 186, 0.46, -0.75, 0.5], [646, 274, 0.6, -0.4, 0.95], [540, 366, 0.86, -0.62, 0.7], [664, 420, 0.42, -0.3, 0.5], [452, 470, 0.55, -0.8, 1], [420, 606, 1.25, -0.5, 0.85], [566, 640, 0.6, -0.35, 0.6], [268, 806, 1.75, -0.66, 0.92], [442, 822, 0.72, -0.45, 0.5], [118, 890, 0.8, -0.3, 1], [330, 1010, 0.62, -0.72, 0.65], [196, 1080, 0.95, -0.42, 0.8], [66, 1090, 0.45, -0.6, 0.55], [92, 1226, 0.56, -0.8, 0.9], [262, 1204, 0.4, -0.4, 0.7]]) swallow(x + r.gauss() * 6, y + r.gauss() * 6, s, rot, lift, r.pick([P.chalk, P.bone, "#e4e4f0"]));
  const rip = torn(W, H, 15, 24, 5);
  const lip = frayed(rip, r, [P.bone, P.chalk, P.ash, "#d9d6d0"]);
  const clip = '<clipPath id="pl"><path d="' + trace(whole(rip), true) + '"/></clipPath>';
  return { svg: plate(w, h, res, clip, '<g clip-path="url(#pl)" opacity=".999"><path fill="#1a2a80" d="M0 0H720V1800H0"/>', thrift(p.body, 1.1), wind.svg(), chart.svg(), crowns.svg(), scrolls.svg(), m.svg(), birds.svg(), lip.svg(), "</g>"), study, count: p.count + wind.count + chart.count + crowns.count + scrolls.count + m.count + birds.count + lip.count };
}

// ── ink ───────────────────────────────────────────────────────────────────
const INK = ["#0c1030", "#0c1030", "#0c1030", "#10163a", "#0c1030", "#151b42"];
const bez = (a, b, c, d, k = 22) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k; const u = 1 - t; return [0, 1].map((j) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j]); });
/**
 * A pen for the two ornaments: every line is a ribbon that is set down, leaned on
 * and lifted. Drawn at twice the size for a finer grid than the page's half unit.
 */
const pen = (r) => {
  const m = sheaf();
  const big = (pts) => pts.map((p) => p.map((v) => v * 2));
  const taper = swell(1, { from: 0.45, to: 0.1, press: 0.12, lift: 0.34 });
  return {
    fill: (pts, c) => m.fill(big(pts), c),
    /** A flick: pressed a third of the way along, gone at the end. */
    line: (pts, c, w, k = r) => {
      if (pts.length > 3) return m.fill(big(ribbon(pts, swell(w * 1.5, { from: 0.5, to: 0.12, press: 0.25, lift: 0.6 }), k, { rough: 0.03 })), c);
      const [[ax, ay], [bx, by]] = [pts[0], pts[pts.length - 1]];
      const l = Math.hypot(bx - ax, by - ay) || 1;
      const [ux, uy, q, u] = [(bx - ax) / l, (by - ay) / l, w * k.range(0.7, 0.95), k.range(0.25, 0.45) * l];
      m.fill(big([[ax, ay], [ax + ux * u - uy * q, ay + uy * u + ux * q], [bx, by], [ax + ux * u + uy * q, ay + uy * u - ux * q]]), c);
    },
    draw: (pts, w, c, k = r) => m.fill(big(ribbon(pts, (t) => (typeof w === "function" ? w(t) : w) * 1.12 * taper(t), k, { rough: 0.025 })), c),
    /** A thin rule that keeps being lifted and set down again. */
    skip: (pts, w, c, [lo, hi], k = r) => {
      for (let i = 0; i < pts.length - 2; ) {
        const l = Math.max(2, Math.round(k.range(lo, hi)));
        m.fill(big(ribbon(pts.slice(i, i + l + 1), swell(w * k.range(0.8, 1.4), { from: 0.4, to: 0.1, press: 0.3, lift: 0.55 }), k, { rough: 0.05 })), c());
        i += Math.max(1, Math.round(l * k.range(0.75, 1.02)));
      }
    },
    get count() { return m.count; },
    svg: () => '<g transform="scale(0.5)">' + m.svg() + "</g>",
  };
};
/** Leaf in two loaded strokes, the midrib left as bare paper. */
function inkLeaf(m, a, b, w, r, { bow = 0.12, lobes = 3, tones = INK, hairs = 1 } = {}) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  const at = (t, s) => { const c = bow * l * Math.sin(Math.PI * t); return [a[0] + dx * t - (dy / l) * (s + c), a[1] + dy * t + (dx / l) * (s + c)]; };
  const env = (t) => Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)) ** 0.8;
  for (const e of [-1, 1]) {
    const side = Array.from({ length: 25 }, (_, i) => { const t = i / 24; const q = (t * lobes) % 1; return at(t + 0.03 * Math.sin(q * 3), e * (w / 2) * env(t) * (0.62 + 0.38 * Math.sin(Math.PI * q) ** 0.6) + r.gauss() * 0.16); });
    const rib = Array.from({ length: 9 }, (_, i) => at(1 - i / 8, e * w * 0.05));
    m.fill([...side, ...rib], r.pick(tones));
    for (let i = 1; i <= lobes; i++) { const t = (i - 0.35) / lobes; m.line([at(t - 0.1, e * w * 0.07), at(t + 0.04, e * w * 0.3 * env(t))], tones === INK ? "#8d93b4" : "#c3c8e2", 0.5, r); }
    // hairs the brush threw off the edge
    for (let i = 0; i < hairs; i++) { const t = r.range(0.25, 0.9); m.line([at(t, e * w * 0.42 * env(t)), at(t + 0.12, e * w * r.range(0.5, 0.62) * env(t))], tones[0], 0.5, r); }
  }
  m.line([at(-0.08, 0), at(0.1, 0)], tones[0], 1.3, r);
}
const berry = (m, x, y, q, r, tones = INK) => {
  m.fill(arcOf(x, y, q, -0.5, 4.2, q < 2.4 ? 6 : 9).map(([u, v]) => [u + r.gauss() * 0.14, v + r.gauss() * 0.14]), tones[0]);
  m.line(arcOf(x, y, q * 0.95, 4.300, 5.700, 4), tones[0], 0.7, r);
  if (tones === INK) m.line([[x - q * 0.8, y + q * 0.8], [x - q * 1.2, y + q * 1.3]], tones[0], 0.6, r);
};

export function corner() {
  const m = pen(rng(77));
  const arm = (flip, seed) => {
    const r = rng(seed);
    const v = (pts) => (flip ? pts.map(([x, y]) => [y, x]) : pts);
    const stroke = (pts, lw) => m.draw(v(pts), lw, r.pick(INK), r);
    const leaf = (a, b, lw, o) => inkLeaf(m, ...v([a, b]), lw, r, { ...o, bow: (flip ? -1 : 1) * (o?.bow ?? 0.12) });
    const dot = (x, y, q) => berry(m, ...v([[x, y]])[0], q, r);
    // the ruled edge, thick then failing
    const rule = Array.from({ length: 60 }, (_, i) => [14 + i * 4.76, 15.5 + 0.5 * Math.sin(i / 5)]);
    for (const [i, j, w] of [[0, 21, 6], [17, 36, 5], [32, 49, 3.8], [45, 60, 2.8]]) m.fill(ribbon(v(rule.slice(i, j).map(([x, y]) => [x, y + r.gauss() * 0.25])), swell(w, { from: 0.6, to: 0.08, press: 0.3, lift: 0.5 }), r, { rough: 0.06 }), r.pick(INK));
    m.skip(v(rule.map(([x, y], i) => [x + 3, y - 2 + i * 0.012])), 1.3, () => r.pick(INK), [5, 13], r);
    m.skip(v(Array.from({ length: 46 }, (_, i) => [34 + i * 5.3, 22.6 + 0.4 * Math.sin(i / 3)])), 1.3, () => r.pick(INK), [6, 16], r);
    // running scroll: each bend throws a spiral inward
    const bends = [[112, 58, 27, 1], [172, 49, 21, -1], [220, 43, 15.500, 1], [257, 36, 10.500, -1]].map(([x, y, q, d]) => [x + r.gauss(), y + r.gauss() * 0.7, q, d]);
    stroke(bez([24, 26], [44, 48], [60, 92], [96, 81]), (t) => 3 + 3 * Math.sin(t * Math.PI));
    bends.forEach(([x, y, q, d], i) => {
      stroke(curl(x, y, q, d > 0 ? 2.45 : -2.45, 1.85 + r() * 0.15, -d, 0.1), (t) => (5 - i * 0.7) * (0.35 + 0.65 * Math.sin(Math.PI * (0.2 + t * 0.75))));
      dot(x + r.gauss(), y + r.gauss(), 3.7 - i * 0.55);
      const nx = bends[i + 1];
      if (nx) stroke(bez([x + q * 0.55, y + d * q * 0.84], [x + q * 1.3, y + d * q * 0.7], [nx[0] - nx[2] * 1.3, nx[1] - nx[3] * -nx[2] * 0.2], [nx[0] - nx[2] * 0.77, nx[1] + nx[3] * nx[2] * 0.64]), (t) => 3.8 - i * 0.6 - t);
      const out = (a, l) => [x + Math.cos(a) * (q + l), y + Math.sin(a) * (q + l)];
      const k = 1 - i * 0.17;
      leaf(out(d * 1.25, 1), out(d * 0.98, 25 * k), 13 * k);
      leaf(out(d * 1.8, 1), out(d * 1.72, 21 * k), 11 * k, { bow: -0.12 });
      leaf(out(d * 2.3, 1), out(d * 2.5, 15 * k), 8 * k);
      leaf([x + Math.cos(d * 0.4) * q * 0.9, y + Math.sin(d * 0.4) * q * 0.9], [x + Math.cos(d * 0.9) * q * 0.26, y + Math.sin(d * 0.9) * q * 0.26], 7.5 * k, { lobes: 2 });
      for (let b = 0; b < 3; b++) { const a = d * (0.25 + b * 0.2); const e = out(a, (9 + b * 4) * k); stroke([out(a + 0.12 * d, 0), out(a + 0.04, 5 * k), e], 1.4); dot(...e, (2.6 - b * 0.4) * k); }
    });
    stroke(bez([250, 44], [268, 46], [282, 36], [294, 19]), (t) => 2.6 - 2 * t);
    leaf([268, 40], [288, 38], 8); leaf([274, 36], [270, 53], 7, { bow: -0.1 }); leaf([284, 28], [297, 25], 5);
    [[30, 40, 2.4], [36, 47, 1.7], [292, 15.500, 2.2]].forEach((b) => dot(...b));
    for (let i = 0; i < 15; i++) { const [x, y] = [r.range(26, 270), r.range(27, 96)]; m.fill(arcOf(...v([[x, y]])[0], r.pick([0.4, 0.55, 0.9]), r(), r() + 5, 5).map(([a, b]) => [a + r.gauss() * 0.2, b]), INK[0]); }
  };
  arm(false, 5);
  arm(true, 15);
  const r = rng(9);
  // the diagonal: a palmette opening out of the angle
  for (const [a, l, lw] of [[0.785, 80, 23], [0.42, 56, 14], [1.15, 56, 14], [0.18, 34, 9], [1.39, 34, 9]]) inkLeaf(m, [24 + Math.cos(a) * 8, 24 + Math.sin(a) * 8], [24 + Math.cos(a) * l, 24 + Math.sin(a) * l], lw, r, { lobes: 5, bow: (a - 0.785) * -0.22 });
  for (const q of [86, 93, 99]) berry(m, 20 + q * 0.707, 20 + q * 0.707, 3.600 - (q - 86) * 0.13, r);
  m.fill(arcOf(23, 23, 9.500, 0, TAU, 16).map(([x, y]) => [x + r.gauss() * 0.4, y + r.gauss() * 0.4]), INK[0]);
  m.line(arcOf(23, 23, 12.500, 0.1, 5.900, 18), INK[0], 1.2);
  m.line(arcOf(22, 22, 5.500, 3.200, 5.200, 6), "#8d93b4", 1);
  return { svg: plate(300, 300, 1, m.svg()), count: m.count };
}

export function lace() {
  const m = pen(rng(78));
  const tones = ["#48558c", "#48558c", "#3b477c", "#5b6596", "#48558c"];
  // drawn with its neighbours so the strokes that cross the join meet themselves
  const at = (seed) => {
    const r = rng(seed);
    const m = pen(r);
    const s = (pts, lw) => m.draw(pts, lw, r.pick(tones), r);
    const leaf = (a, b, lw, o) => inkLeaf(m, a, b, lw, r, { tones, hairs: 1, ...o });
    const swag = (q, d) => arcOf(40, 23, 1, Math.PI, 0, 18).map(([x, y]) => [40 + (x - 40) * q, 23 + (y - 23) * d]);
    s(swag(39, 43), (t) => 2.2 + 1.6 * Math.sin(t * Math.PI));
    m.skip(swag(34.5, 37.5), 1.3, () => r.pick(tones), [4, 8], r);
    s(swag(20, 21), (t) => 1 + 0.9 * Math.sin(t * Math.PI));
    for (let i = 0; i < 11; i++) { const a = Math.PI - ((i + 0.5) / 11) * Math.PI; berry(m, 40 + Math.cos(a) * 28, 23 + Math.sin(a) * 30, 1.7 + r() * 0.35, r, tones); }
    for (let i = 0; i < 13; i++) { const a = Math.PI - ((i + 0.5) / 13) * Math.PI; const [x, y] = [40 + Math.cos(a) * 41.500, 23 + Math.sin(a) * 46]; s(arcOf(x, y, 2.700, a - 1.7, a + 1.7, 6), 1); }
    for (const [a, l, lw] of [[1.571, 21, 8], [1.1, 17, 6.500], [2.04, 17, 6.500], [0.62, 14, 5], [2.52, 14, 5]]) leaf([40 + Math.cos(a) * 3, 22 + Math.sin(a) * 3], [40 + Math.cos(a) * l, 22 + Math.sin(a) * l], lw, { lobes: 2, bow: 0 });
    berry(m, 40, 22, 3, r, tones);
    // the knot between two scallops
    for (const e of [-1, 1]) s(curl(e * 6.500 + 80, 29, 5.500, e > 0 ? Math.PI : 0, 1.4, e, 0.15), 1.4);
    leaf([80, 28], [80, 53], 8, { lobes: 3, bow: 0 });
    leaf([79, 32], [71.500, 44], 4.500, { lobes: 1 }); leaf([81, 32], [88.500, 44], 4.500, { lobes: 1, bow: -0.12 });
    berry(m, 80, 57, 2.3, r, tones); berry(m, 80, 62.500, 1.4, r, tones);
    for (let i = 0; i < 8; i++) s([[2 + i * 10, 13], [6 + i * 10, 18.500], [10 + i * 10, 13]], 1.7);
    return m;
  };
  const tiles = Array.from({ length: 5 }, (_, i) => at(100 + i));
  const scallops = '<defs>' + tiles.map((t, i) => '<g id="lace-' + i + '">' + t.svg() + "</g>").join("") + "</defs>" + Array.from({ length: 7 }, (_, i) => '<use href="#lace-' + ((i + 4) % 5) + '" transform="translate(' + (i - 1) * 80 + ')"/>').join("");
  const r = rng(3);
  const n = noise2(5);
  const loop = (x, k) => n(Math.cos((x / 400) * TAU) * 7 + k, Math.sin((x / 400) * TAU) * 7);
  const edge = Array.from({ length: 101 }, (_, i) => [i * 4, 8.600 + 0.8 * loop(i * 4, 3)]);
  m.fill([[-2, -1], ...edge, [402, -1]], tones[0]);
  for (let i = 0; i < 70; i++) { const [x, y] = [r.range(4, 380), r.range(1, 7.500)]; m.line([[x, y], [x + r.range(4, 16), y + r.gauss() * 0.2]], r.pick(["#6f79ab", "#3b477c", "#323d70", "#8d96c0"]), r.pick([0.4, 0.6, 0.9])); }
  for (const y of [11.500, 20.500]) for (let x = 0; x < 400; x += 20) if (r() < 0.95) m.line([[x, y], [x + 11, y + r.gauss() * 0.3], [x + 21, y]], r.pick(tones), r.pick([0.8, 1]));
  return { svg: plate(400, 78, 1, scallops, m.svg()), count: tiles.reduce((sum, t) => sum + t.count, m.count) };
}
