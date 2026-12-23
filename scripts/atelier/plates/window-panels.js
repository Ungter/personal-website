// Paper things: the two tall collage panels, and the pieces drawn in ink.
import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, sketch } from "../studio.js";
import { arcOf, brush, clamp, graved, marks, smooth, TAU, thrift, torn, trace } from "./window-kit.js";

const hexOf = (c) => "#" + c.map((v) => Math.round(clamp(v / 17, 0, 15)).toString(16)).join("");
const mixed = (a, b, t) => hexOf(blend(a, b, t));
const curl = (cx, cy, r0, a0, turns, dir = 1, end = 0.12, n = Math.ceil(turns * 26)) =>
  Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const q = r0 * (1 - (1 - end) * t); const a = a0 + dir * turns * TAU * t; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; });
const lens = (cx, cy, a, b, rot, n = 10) =>
  [1, -1].flatMap((s) => Array.from({ length: n }, (_, i) => { const t = (i / n) * 2 - 1; const [x, y] = [t * s * a, -s * b * (1 - t * t)]; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; }));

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
  const p = paint(under, { layers: [{ w: 34, len: [2, 6], tol: 0, gap: 0.85, bristles: 3, jitter: 13 }, { w: 14, len: [3, 9], tol: 34, gap: 1.05, bristles: 3, jitter: 13 }], detail: (x) => (x < STRIP ? 0.7 : 9), accents: ACCENT.gold, accentRate: 0.2, sigma: 6, seed: 3, quant: 17, flow: (x, y) => (x < STRIP ? Math.PI / 2 : Math.atan2(y - sun[1], x - sun[0]) + Math.PI / 2), flowWeight: 0.6 });

  const m = marks(1);
  const jog = (pts, k) => pts.map(([x, y]) => [x + r.gauss() * k, y + r.gauss() * k]);
  const whole = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const chip = (pts, c, o = 1) => m.fill(whole(pts), c, o);
  const line = (pts, c, lw, o = 1) => m.line(whole(pts), c, lw, o);

  // field: tesserae laid in courses round a hidden sun
  const pale = [P.straw, "#ecd37c", "#e3c566", "#f4e6ae", P.gold, "#d6ab3f", "#dcb95a", "#e9dcae", "#c99a3a"];
  const rare = [P.umber, P.ultramarine, P.midnight, P.bone, P.sienna, P.slate, P.navy];
  for (let q = 26; q < 1750; q += 15.5 * r.range(0.9, 1.12)) {
    const [span, off] = [r.range(11, 17), r() * 9];
    for (let a = off / q; a < TAU + off / q; ) {
      const l = r.range(10, 30);
      const da = l / q;
      const wave = 9 * n(q / 90, a * 2.2);
      const [x, y] = [sun[0] + Math.cos(a) * (q + wave), sun[1] + Math.sin(a) * (q + wave)];
      const keep = x > STRIP + 12 && x < seam(y) - 4 && y > -8 && y < H + 8;
      if (keep && r() < 0.94) {
        const tone = n.fbm(x / 130, y / 130, 4);
        const c = r() < 0.045 ? r.pick(rare) : mixed(r.pick(pale), tone > 0 ? P.chalk : P.ochre, Math.abs(tone) * 1.3 + r() * 0.12);
        const [i, o] = [q + wave, q + wave + span * r.range(0.72, 0.94)];
        chip(jog([[i, a], [o, a], [o, a + da * 0.88], [i, a + da * 0.88]].map(([u, b]) => [sun[0] + Math.cos(b) * u, sun[1] + Math.sin(b) * u]), 0.9), c);
        // the gilder's shadow under one edge, a scratch across the face
        if (r() < 0.36) line([[sun[0] + Math.cos(a) * i, sun[1] + Math.sin(a) * i], [sun[0] + Math.cos(a + da * 0.86) * i, sun[1] + Math.sin(a + da * 0.86) * i]], r.pick([P.umber, P.sienna, "#8a6420", P.midnight]), r.pick([1, 1.5, 2]));
        if (r() < 0.16) line([[x, y], [x + Math.cos(a + 0.7) * span * 0.7, y + Math.sin(a + 0.7) * span * 0.7]], r.pick([P.chalk, P.straw]), 1);
      }
      a += da;
    }
  }
  // the sun itself, an eye
  const eye = (x, y, s, rot, tones) => {
    chip(jog(lens(x, y, s, s * 0.5, rot), 0.7), tones[0]);
    chip(jog(lens(x, y, s * 0.72, s * 0.38, rot), 0.5), tones[1]);
    chip(jog(arcOf(x, y, s * 0.27, 0, TAU, 11), 0.5), tones[2]);
    chip(jog(arcOf(x - s * 0.06, y - s * 0.05, s * 0.11, 0, TAU, 7), 0.4), tones[3]);
    line(jog(lens(x, y, s * 1.1, s * 0.6, rot), 0.7), tones[2], 1.5);
  };
  chip(jog(arcOf(...sun, 67, 0, TAU, 24), 1.5), P.umber);
  // laid in broken wedges, ring by ring, no two of a length
  for (const [q0, q1, tones] of [[55, 65, [P.gold, P.ochre, P.straw, P.midnight]], [45, 54, [P.midnight, P.navy, P.ultramarine, P.void]], [33, 44, [P.straw, P.bone, P.chalk, P.gold]], [21, 32, [P.ultramarine, P.navy, P.cobalt, P.teal]], [10, 20, [P.bone, P.straw, P.ochre]]])
    for (let a = r(); a < TAU + 0.6; ) { const da = r.range(7, 15) / q1; chip(jog([[q0, a], [q1, a], [q1, a + da * 0.88], [q0, a + da * 0.88]].map(([q, b]) => [sun[0] + Math.cos(b) * q, sun[1] + Math.sin(b) * q]), 0.8), r.pick(tones)); a += da; }
  chip(jog(arcOf(...sun, 9, 0, TAU, 10), 0.8), P.void);
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU + r.gauss() * 0.03; chip(jog([[66, a - 0.06], [66, a + 0.06], [r.range(84, 104), a]].map(([q, b]) => [sun[0] + Math.cos(b) * q, sun[1] + Math.sin(b) * q]), 1), r.pick([P.midnight, P.umber, P.ultramarine, P.ochre])); }

  // tree-of-life spirals breaking over the courses
  const vine = (cx, cy, q, a0, turns, dir, lw) => {
    const pts = curl(cx, cy, q, a0, turns, dir, 0.1);
    brush(m, pts, (t) => lw * (1 - 0.6 * t), r, { tones: [P.umber, "#6b4420", P.sienna, "#3a2618"], hair: 2.4, dry: 0.8 });
    brush(m, pts.map(([x, y]) => [x - lw * 0.42, y - lw * 0.42]), (t) => lw * 0.3 * (1 - t * 0.5), r, { tones: [P.chalk, P.straw], hair: 1.8, dry: 1.6 });
    const e = pts[pts.length - 1];
    chip(jog(arcOf(...e, lw * 0.9, 0, TAU, 9), 0.6), r.pick([P.midnight, P.ultramarine]));
    chip(jog(arcOf(...e, lw * 0.4, 0, TAU, 6), 0.4), P.bone);
    for (let i = 3; i < pts.length - 18; i += Math.floor(r.range(5, 11))) {
      const [x, y] = pts[i];
      const a = Math.atan2(y - cy, x - cx);
      chip(jog([[0, -5], [0, 5], [r.range(11, 19), 0]].map(([u, v]) => [x + Math.cos(a) * (u + lw * 0.5) - Math.sin(a) * v, y + Math.sin(a) * (u + lw * 0.5) + Math.cos(a) * v]), 0.8), r.pick([P.midnight, P.ultramarine, P.bone, P.umber, P.ochre]));
    }
  };
  vine(206, 176, 88, 2.6, 2.5, 1, 10);
  vine(352, 118, 58, 0.6, 2.1, -1, 8);
  vine(206, 808, 96, -1.2, 2.7, -1, 11);
  vine(352, 716, 56, 1.8, 2, 1, 8);
  vine(300, 1010, 70, 0.4, 2.3, 1, 9);
  vine(176, 1176, 62, 2.2, 2.2, -1, 9);
  eye(176, 338, 34, -0.35, [P.midnight, P.bone, P.ultramarine, P.void]);
  eye(236, 640, 28, 0.4, [P.umber, P.straw, P.midnight, P.bone]);
  eye(372, 880, 30, -0.7, [P.midnight, P.bone, P.umber, P.straw]);
  eye(210, 1330, 34, 0.15, [P.umber, P.bone, P.ultramarine, P.void]);
  eye(330, 1440, 26, -0.4, [P.midnight, P.straw, P.midnight, P.bone]);

  // robe: a crowded cloth of cells down the right, scalloped into half-moons
  const ground = [P.ochre, "#b07c2a", "#9a6a24", P.gold, "#d6ab3f", P.midnight, P.void, P.bone, "#cdbf98", P.navy, P.umber, P.ultramarine, "#7d5a28", P.ochre, P.gold];
  const dark = (c) => [P.midnight, P.void, P.navy, P.umber, P.ultramarine].includes(c);
  const rect = (x, y, a, b) => [[x, y], [x + a / 2, y + r.gauss()], [x + a, y], [x + a, y + b], [x + a / 2, y + b + r.gauss()], [x, y + b]];
  const cell = (x, y, a, b) => {
    if (x + a < seam(y + b / 2) + 4) return;
    const x0 = Math.max(x, seam(y + b / 2) + r.range(2, 6));
    [x, a] = [x0, x + a - x0];
    if (a < 5) return;
    const c = r.pick(ground);
    const lit = dark(c) ? [P.gold, P.straw, P.ochre, P.bone] : [P.midnight, P.umber, P.void, P.navy, P.bone];
    const ink = r.pick(lit);
    chip(jog(rect(x + 1, y + 1, a - 2.500, b - 2.500), 1), mixed(c, r() < 0.5 ? P.straw : P.umber, r() * 0.25));
    if (r() < 0.7) line(jog([[x + 1, y + b - 2], [x + a - 2, y + b - 2], [x + a - 2, y + 2]], 0.6), P.void, r.pick([1, 1.5, 2]), 1);
    const [cx, cy, s] = [x + a / 2, y + b / 2, Math.min(a, b) / 2];
    if (s < 6) return;
    const k = Math.floor(r() * 12);
    if (k === 0) for (let i = 1; i < 5; i++) { if (a / 2 - i * 4.5 < 2 || b / 2 - i * 4.5 < 2) break; chip(jog(rect(x + i * 4.500, y + i * 4.500, a - i * 9, b - i * 9), 0.7), i % 2 ? ink : r.pick([c, ...lit])); }
    else if (k <= 2) for (let j = 0; j < Math.max(1, Math.floor(b / a)); j++) { const q = s * 0.82; const yy = b > a ? y + (j + 0.5) * (b / Math.floor(b / a)) : cy; brush(m, curl(cx, yy, q, r() * TAU, 2.2, r() < 0.5 ? 1 : -1), 3.2, r, { tones: [ink], hair: 1.8, dry: 0.5 }); }
    else if (k === 3) (eye(cx, cy, s * 0.9, a > b ? 0 : Math.PI / 2 + r.gauss() * 0.2, [ink, r.pick([P.bone, P.straw]), r.pick([P.midnight, P.ultramarine]), P.void]));
    else if (k <= 5) { const t = Math.max(6, s * 0.7); for (let yy = y + 2; yy + t < y + b; yy += t) for (let xx = x + 2; xx + t <= x + a; xx += t) chip(jog((r() < 0.5 ? [[0, 1], [1, 1], [0.5, 0]] : [[0, 0], [1, 0], [0.5, 1]]).map(([u, v]) => [xx + u * t * 0.92, yy + v * t * 0.9]), 0.7), r.pick([ink, ink, ...lit])); }
    else if (k === 6) (chip(jog(arcOf(cx - 1.500, cy, s * 0.8, Math.PI / 2, Math.PI * 1.5, 9), 0.7), ink), chip(jog(arcOf(cx + 1.500, cy, s * 0.8, -Math.PI / 2, Math.PI / 2, 9), 0.7), r.pick(lit)));
    else if (k === 7) { const t = Math.max(5, s / 3); for (let yy = y + 2, j = 0; yy + t < y + b; yy += t, j++) for (let xx = x + 2 + (j % 2) * t; xx + t <= x + a; xx += t * 2) chip(jog(rect(xx, yy, t, t), 0.6), r.pick([ink, ink, ink, P.bone])); }
    else if (k === 8) for (let yy = y + 6; yy < y + b - 4; yy += 6.5) line(jog(Array.from({ length: Math.max(3, Math.floor(a / 6)) }, (_, i) => [x + 2 + i * 6, yy + (i % 2 ? 4 : 0)]), 0.6), ink, 1.8);
    else if (k === 9) for (let i = 0; i < 4; i++) { const f = 0.88 - i * 0.22; chip(jog(arcOf(0, 0, 1, 0, TAU, 12).map(([u, v]) => [cx + u * f * a * 0.46, cy + v * f * b * 0.46]), 0.7), i % 2 ? c : r.pick([ink, ink, P.bone])); }
    else if (k === 10) for (let xx = x + 4; xx < x + a - 2; xx += r.range(4, 7)) line(jog([[xx, y + 3], [xx + r.gauss(), y + b - 3]], 0.7), r.pick(lit), r.pick([1.5, 2, 3]));
    else for (let yy = y + 6; yy < y + b - 3; yy += 8) for (let xx = x + 6; xx < x + a - 3; xx += 8) line([[xx + r.gauss(), yy + r.gauss()], [xx + 1, yy]], r.pick([ink, P.bone]), r.pick([3, 4, 5]));
  };
  const split = (x, y, a, b) => {
    if (a > 62 || (a > 30 && a > b * 0.8 && r() < 0.75)) { const f = r.range(0.32, 0.68); split(x, y, a * f, b); split(x + a * f, y, a * (1 - f), b); }
    else if (b > 92 || (b > 32 && r() < 0.7)) { const f = r.range(0.3, 0.7); split(x, y, a, b * f); split(x, y + b * f, a, b * (1 - f)); }
    else cell(x, y, a, b);
  };
  split(370, -4, 354, H + 8);
  // a cord of beads along the scalloped seam
  brush(m, Array.from({ length: 180 }, (_, i) => [seam((i / 179) * H) - 2, (i / 179) * H]), 7, r, { tones: [P.void, P.midnight, P.umber], hair: 2.2, dry: 0.9 });
  for (let y = 6; y < H; y += r.range(11, 17)) line([[seam(y) - 1, y], [seam(y), y + 1]], r.pick([P.straw, P.gold, P.bone, P.chalk]), r.pick([3, 4, 5]));

  // border strip: rules, rubbed gold, stitches
  for (const [x, lw, c] of [[STRIP + 2, 4, P.ochre], [STRIP + 11, 2, P.midnight], [STRIP - 13, 2, P.gold], [STRIP - 20, 1.5, P.ochre], [16, 2, P.slate]])
    brush(m, Array.from({ length: 110 }, (_, i) => [x + 2 * n(i / 9, x), (i / 109) * H]), lw, r, { tones: [c, c, P.straw], hair: 1.8, dry: 2.6 });
  for (let y = 60, i = 0; y < H - 40; i++) {
    const s = r.range(15, 24);
    const x = 50 + r.gauss() * 3;
    const wedge = (a, b, q, c) => chip(jog([[x, y], [x + Math.cos(a) * q, y + Math.sin(a) * q * 1.3], [x + Math.cos(b) * q, y + Math.sin(b) * q * 1.3]], 1), c);
    const gilt = [P.ochre, "#a8742a", P.gold, "#7d5a28", P.straw];
    if (i % 3 === 0) { for (let j = 0; j < 8; j++) wedge((j / 8) * TAU, ((j + 0.86) / 8) * TAU, s * (j % 2 ? 0.72 : 1.05), r.pick(j % 2 ? [P.slate, P.navy, P.bone] : gilt)); eye(x, y, s * 0.36, r.gauss(), [P.void, P.bone, P.midnight, P.void]); }
    else if (i % 3 === 1) { brush(m, curl(x, y, s * 0.9, r() * TAU, 2, i % 2 ? 1 : -1), 3.4, r, { tones: gilt, hair: 1.6, dry: 1.6 }); }
    else { for (let j = 0; j < 5; j++) chip(jog([[x - 15 + j * 6, y + 9], [x - 10 + j * 6, y + 9], [x - 12.5 + j * 6, y - 9]], 0.8), r.pick([...gilt, P.slate])); line(jog([[x - 17, y + 13], [x + 18, y + 13]], 0.8), r.pick(gilt), 2); }
    y += s * 1.6 + r.range(20, 34);
  }
  // rubbed back to the ground again, so nothing on the strip sits new
  for (let i = 0; i < 70; i++) { const [x, y, l] = [r.range(10, STRIP - 6), r.range(0, H), r.range(20, 90)]; brush(m, Array.from({ length: 6 }, (_, j) => [x + r.gauss() * 1.500, y + (l * j) / 5]), r.range(2, 8), r, { tones: [r.pick([P.void, P.midnight, P.navy, "#1b2658"])], hair: 2, dry: 4 }); }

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
  const g2 = paint(grey, { layers: [{ w: 13, len: [2, 7], tol: 0, gap: 0.95, bristles: 4, jitter: 12 }, { w: 5, len: [2, 7], tol: 40, gap: 1.1, bristles: 2, jitter: 10 }, { w: 2.4, len: [2, 7], tol: 110, gap: 2, jitter: 9 }], accents: ACCENT.stone, accentRate: 0.12, accentMix: 0.3, seed: 5, quant: 17, sigma: 3, flow: () => Math.PI / 2, flowWeight: 0.5 });

  // glaze, rubbing and fibres over everything
  const t = marks(1);
  for (let i = 0; i < 150; i++) {
    const [x, y] = [r.range(20, W), r.range(0, H)];
    const [a, l] = [Math.PI / 2 + r.gauss() * 0.5, r.range(30, 130)];
    brush(t, Array.from({ length: 7 }, (_, j) => [x + Math.cos(a + j * 0.05) * (l * j) / 6, y + Math.sin(a + j * 0.05) * (l * j) / 6]), r.range(3, 11), r, { tones: [r.pick(x < STRIP ? [P.navy, P.slate, P.void] : [P.straw, P.umber, P.chalk, P.ochre, P.midnight])], hair: 2.4, dry: 3, o: 0.35 });
  }
  const rip = torn(W, H, 11, 14, 6);
  for (let i = 0; i < rip.length - 5; i += 4) if (r() < 0.8) t.line(whole(rip.slice(i, i + 5)), r.pick([P.bone, P.chalk, "#d8cdb0", P.umber]), r.range(2, 6));
  const clip = '<clipPath id="po"><path d="' + trace(whole(rip), true) + '"/></clipPath>';
  return { svg: plate(w, h, res, clip, '<g clip-path="url(#po)"><path fill="#a8742a" d="M0 0H720V2080H0"/><path fill="#0e1438" d="M0 0H104V2080H0"/>', thrift(p.body, 1.1), m.svg(), '<g opacity=".93">' + thrift(g2.body) + "</g>", t.svg(), "</g>"), study: grey, count: p.count + m.count + g2.count + t.count };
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
  const p = paint(study, {
    layers: [{ w: 36, len: [2, 7], tol: 0, gap: 0.8, bristles: 4, jitter: 13 }, { w: 15, len: [3, 9], tol: 36, gap: 0.95, bristles: 3, jitter: 13 }, { w: 6.5, len: [3, 9], tol: 70, gap: 1.2, bristles: 2, jitter: 10 }, { w: 3, len: [3, 10], tol: 122, gap: 2, jitter: 9 }],
    accents: ACCENT.night, accentRate: 0.13, accentMix: 0.4, sigma: 7, seed: 9, quant: 17, flow: (x, y) => n.curl(x / 300, y / 300, 2), flowWeight: 0.5, specks: 700, speckTones: [P.chalk, P.periwinkle, P.straw, P.midnight],
  });

  const m = marks(5);
  const whole = (pts) => pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  // star chart: broken gilt circles off the middle, divided by hand
  const chart = marks(1);
  const [cx, cy] = [250, 640];
  for (const [i, q] of [92, 98, 176, 262, 274, 290, 402, 410, 560].entries()) graved(chart, cx, cy, q, [P.periwinkle, P.bone, P.straw, P.periwinkle], q === 274 ? 2.4 : 1.7, 40 + i, { keep: 0.78, run: [0.08, 0.5] });
  for (let i = 0; i < 144; i++) { const a = (i / 144) * TAU; if (r() < 0.8) chart.line([[cx + Math.cos(a) * 276, cy + Math.sin(a) * 276], [cx + Math.cos(a) * (i % 6 ? 283 : 289), cy + Math.sin(a) * (i % 6 ? 283 : 289)]], P.bone, i % 6 ? 1.2 : 2); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13; chart.line([[98, a], [262, a]].map(([q, b]) => [cx + Math.cos(b) * q, cy + Math.sin(b) * q]), P.periwinkle, 1); }
  graved(chart, cx + 78, cy - 60, 150, [P.straw, P.ochre], 2, 77, { keep: 0.85 });
  for (let i = 0; i < 9; i++) brush(chart, curl(r.range(60, 660), r.range(70, 700), r.range(22, 46), r() * TAU, 2.3, r() < 0.5 ? 1 : -1), 2.6, r, { tones: [P.periwinkle, P.slate], hair: 1.7, dry: 1.4 });
  // gold drawn along the crowns of the clouds, curling in like carved scrolls
  for (const [x, y, q, front] of rims) {
    const f = r() < 0.6 ? 1 : -1;
    const clear = ([u, v]) => u > 6 && u < W - 6 && !front.some((o) => Math.hypot(u - o[0], (v - o[1]) * 1.08) < o[2] * 0.96);
    const rim = curl(x, y, q * 1.01, -Math.PI / 2 - f * 1.25, r() < 0.22 ? 1.2 : r.range(0.28, 0.44), f, 0.5);
    let run = [];
    const lay = () => { if (run.length > 5) brush(m, run, (t) => 1.500 + 3.400 * Math.sin(Math.PI * t), r, { tones: r() < 0.7 ? [P.straw, P.ochre, P.bone, P.gold] : [P.bone, P.periwinkle, P.chalk], hair: 1.7, dry: 2 }); run = []; };
    for (const pt of rim) clear(pt) ? run.push(pt) : lay();
    lay();
  }
  const spark = (x, y, s, c) => { for (const [a, l] of [[0, 1], [Math.PI / 2, 1.4], [Math.PI / 4, 0.45], [-Math.PI / 4, 0.45]]) m.fill([[x + Math.cos(a) * s * l, y + Math.sin(a) * s * l], [x + Math.cos(a + 1.57) * s * 0.11, y + Math.sin(a + 1.57) * s * 0.11], [x - Math.cos(a) * s * l, y - Math.sin(a) * s * l], [x - Math.cos(a + 1.57) * s * 0.11, y - Math.sin(a + 1.57) * s * 0.11]], c); };
  const stars = Array.from({ length: 34 }, () => [r.range(30, 690), r.range(30, 1000) * r.range(0.4, 1), r.range(5, 17)]);
  stars.forEach(([x, y, s]) => spark(x, y, s, r.pick([P.chalk, P.bone, P.straw, P.periwinkle])));
  for (let i = 0; i < 9; i++) chart.line(whole([stars[i], stars[i + 9]]), P.bone, 1);

  // swallows, crossing from the lower left and climbing
  const swallow = (x, y, s, rot, lift, tone) => {
    const put = ([a, b]) => [x + (a * Math.cos(rot) - b * Math.sin(rot)) * s, y + (a * Math.sin(rot) + b * Math.cos(rot)) * s];
    const bend = (p0, p1, p2, k = 9) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k; const u = 1 - t; return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]; });
    // scythe wings: out to the wrist, then swept back to the tip
    const wing = (side, k, shade) => {
      const lead = [...bend([14, side * 2], [21, side * 20 * k], [6, side * 40 * k], 6), ...bend([6, side * 40 * k], [-8, side * 62 * k], [-46, side * 82 * k], 8).slice(1)];
      const trail = [...bend([-46, side * 82 * k], [-17, side * 48 * k], [-13, side * 28 * k], 8), ...bend([-13, side * 28 * k], [-17, side * 14 * k], [-13, 0], 6).slice(1)];
      m.fill([...lead, ...trail].map(([a, b]) => put([a - 3, b + 4])), P.midnight, 0.4);
      m.fill([...lead, ...trail].map(put), shade);
      for (let i = 1; i < 13; i++) { const [a, b] = [lead[i], trail[14 - i]]; const e = r.range(0.25, 0.5); m.line([[a[0] * e + b[0] * (1 - e), a[1] * e + b[1] * (1 - e)], b].map(put), r.pick([P.slate, P.periwinkle, P.slate, "#39447c"]), Math.max(1, 1.5 * s)); }
      m.line(lead.slice(1, 13).map(put), P.chalk, 2.2 * s);
      m.line(lead.slice(5, 12).map(([a, b]) => put([a - 5, b - side * 1.500])), P.ash, 2 * s);
    };
    wing(-1, lift, tone);
    wing(1, 0.95 - 0.55 * lift, mixed(tone, P.periwinkle, 0.4));
    const body = [...bend([33, 0], [20, -10], [-18, -4]), [-44, -13], [-70, -19], [-46, -5], [-34, 0], [-44, 7], [-66, 15], [-38, 9], [-18, 5], ...bend([-18, 5], [16, 11], [33, 0])];
    m.fill(body.map(([a, b]) => put([a - 2, b + 4])), P.midnight, 0.4);
    m.fill(body.map(put), tone);
    m.fill([...bend([30, -2], [18, -9], [-20, -3]), ...bend([-20, -3], [10, -2], [30, -2])].map(put), P.slate);
    m.line(bend([20, 6], [4, 9], [-20, 4]).map(put), P.ash, 1.8 * s);
    m.fill([[31, -2], [40, 0.500], [31, 2]].map(put), P.navy);
    m.line([[25, -1.500], [24, -1]].map(put), P.void, 3 * s);
    for (let i = 0; i < 4; i++) m.line([[-24, r.gauss() * 2], [-48 - r() * 12, r.pick([-11, 8]) + r.gauss()]].map(put), P.periwinkle, Math.max(1, 1.3 * s));
  };
  for (const [x, y, s, rot, lift] of [[690, 130, 0.34, -0.5, 0.8], [600, 186, 0.46, -0.75, 0.5], [646, 274, 0.6, -0.4, 0.95], [540, 366, 0.86, -0.62, 0.7], [664, 420, 0.42, -0.3, 0.5], [452, 470, 0.55, -0.8, 1], [420, 606, 1.25, -0.5, 0.85], [566, 640, 0.6, -0.35, 0.6], [268, 806, 1.75, -0.66, 0.92], [442, 822, 0.72, -0.45, 0.5], [118, 890, 0.8, -0.3, 1], [330, 1010, 0.62, -0.72, 0.65], [196, 1080, 0.95, -0.42, 0.8], [66, 1090, 0.45, -0.6, 0.55], [92, 1226, 0.56, -0.8, 0.9], [262, 1204, 0.4, -0.4, 0.7]]) swallow(x + r.gauss() * 6, y + r.gauss() * 6, s, rot, lift, r.pick([P.chalk, P.bone, "#e4e4f0"]));
  const rip = torn(W, H, 15, 24, 5);
  for (let i = 0; i < rip.length - 5; i += 3) if (r() < 0.85) m.line(whole(rip.slice(i, i + 5)), r.pick([P.bone, P.chalk, P.ash, "#d9d6d0"]), r.range(2, 9));
  const clip = '<clipPath id="pl"><path d="' + trace(whole(rip), true) + '"/></clipPath>';
  return { svg: plate(w, h, res, clip, '<g clip-path="url(#pl)"><path fill="#1a2a80" d="M0 0H720V1800H0"/>', thrift(p.body, 1.1), '<g opacity=".5">' + chart.svg() + "</g>", m.svg(), "</g>"), study, count: p.count + m.count + chart.count };
}

// ── ink ───────────────────────────────────────────────────────────────────
const INK = ["#0c1030", "#0c1030", "#0c1030", "#10163a", "#0c1030", "#151b42"];
const bez = (a, b, c, d, k = 22) => Array.from({ length: k + 1 }, (_, i) => { const t = i / k; const u = 1 - t; return [0, 1].map((j) => u * u * u * a[j] + 3 * u * u * t * b[j] + 3 * u * t * t * c[j] + t * t * t * d[j]); });
/** Leaf in two loaded strokes, the midrib left as bare paper. */
function inkLeaf(m, a, b, w, r, { bow = 0.12, lobes = 3, tones = INK } = {}) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  const at = (t, s) => { const c = bow * l * Math.sin(Math.PI * t); return [a[0] + dx * t - (dy / l) * (s + c), a[1] + dy * t + (dx / l) * (s + c)]; };
  const env = (t) => Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)) ** 0.8;
  for (const e of [-1, 1]) {
    const side = Array.from({ length: 25 }, (_, i) => { const t = i / 24; const q = (t * lobes) % 1; return at(t + 0.03 * Math.sin(q * 3), e * (w / 2) * env(t) * (0.62 + 0.38 * Math.sin(Math.PI * q) ** 0.6) + r.gauss() * 0.16); });
    const rib = Array.from({ length: 9 }, (_, i) => at(1 - i / 8, e * w * 0.05));
    m.fill([...side, ...rib], r.pick(tones));
    for (let i = 1; i <= lobes; i++) { const t = (i - 0.35) / lobes; m.line([at(t - 0.1, e * w * 0.07), at(t + 0.04, e * w * 0.3 * env(t))], tones === INK ? "#8d93b4" : "#c3c8e2", 0.5); }
    // hairs the brush threw off the edge
    for (let i = 0; i < 3; i++) { const t = r.range(0.25, 0.9); m.line([at(t, e * w * 0.42 * env(t)), at(t + 0.12, e * w * r.range(0.5, 0.62) * env(t))], tones[0], 0.5); }
  }
  m.line([at(-0.08, 0), at(0.1, 0)], tones[0], 1.3);
}
const berry = (m, x, y, q, r, tones = INK) => {
  m.fill(arcOf(x, y, q, -0.5, 4.2, 11).map(([u, v]) => [u + r.gauss() * 0.14, v + r.gauss() * 0.14]), tones[0]);
  m.line(arcOf(x, y, q * 0.95, 4.300, 5.700, 4), tones[0], 0.7);
  m.line([[x - q * 0.8, y + q * 0.8], [x - q * 1.2, y + q * 1.3]], tones[0], 0.6);
};

export function corner() {
  const m = marks();
  const arm = (flip, seed) => {
    const r = rng(seed);
    const v = (pts) => (flip ? pts.map(([x, y]) => [y, x]) : pts);
    const stroke = (pts, lw, o) => brush(m, v(pts).map(([x, y]) => [x + r.gauss() * 0.16, y + r.gauss() * 0.16]), lw, r, { tones: INK, hair: 1, dry: 0.55, ...o });
    const leaf = (a, b, lw, o) => inkLeaf(m, ...v([a, b]), lw, r, { ...o, bow: (flip ? -1 : 1) * (o?.bow ?? 0.12) });
    const dot = (x, y, q) => berry(m, ...v([[x, y]])[0], q, r);
    // the ruled edge, thick then failing
    stroke(Array.from({ length: 60 }, (_, i) => [14 + i * 4.76, 15.5 + 0.5 * Math.sin(i / 5)]), (t) => 5.4 - 3.7 * t, { dry: 1.6 });
    stroke(Array.from({ length: 46 }, (_, i) => [34 + i * 5.3, 22.600 + 0.4 * Math.sin(i / 3)]), 0.9, { dry: 2.6 });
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
      for (let b = 0; b < 3; b++) { const a = d * (0.25 + b * 0.2); const e = out(a, (9 + b * 4) * k); stroke([out(a + 0.12 * d, 0), out(a + 0.04, 5 * k), e], 0.9); dot(...e, (2.6 - b * 0.4) * k); }
    });
    stroke(bez([250, 44], [268, 46], [282, 36], [294, 19]), (t) => 2.6 - 2 * t);
    leaf([268, 40], [288, 38], 8); leaf([274, 36], [270, 53], 7, { bow: -0.1 }); leaf([284, 28], [297, 25], 5);
    [[30, 40, 2.4], [36, 47, 1.7], [292, 15.500, 2.2]].forEach((b) => dot(...b));
    for (let i = 0; i < 26; i++) { const [x, y] = [r.range(26, 270), r.range(27, 96)]; m.line(v([[x, y], [x + r() * 0.8, y + 0.3]]), INK[0], r.pick([0.6, 0.9, 1.4]), 0.8); }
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
  const m = marks();
  const tones = ["#48558c", "#48558c", "#3b477c", "#5b6596", "#48558c"];
  // drawn with its neighbours so the strokes that cross the join meet themselves
  const at = (x0, seed) => {
    const r = rng(seed);
    const s = (pts, lw, o) => brush(m, pts.map(([x, y]) => [x + x0 + r.gauss() * 0.12, y + r.gauss() * 0.12]), lw, r, { tones, hair: 0.9, dry: 0.6, ...o });
    const leaf = (a, b, lw, o) => inkLeaf(m, [a[0] + x0, a[1]], [b[0] + x0, b[1]], lw, r, { tones, ...o });
    const swag = (q, d) => arcOf(40, 23, 1, Math.PI, 0, 26).map(([x, y]) => [40 + (x - 40) * q, 23 + (y - 23) * d]);
    s(swag(39, 43), (t) => 2.2 + 1.6 * Math.sin(t * Math.PI));
    s(swag(34.500, 37.500), 0.9, { dry: 1.4 });
    s(swag(20, 21), (t) => 1 + 0.9 * Math.sin(t * Math.PI));
    for (let i = 0; i < 11; i++) { const a = Math.PI - ((i + 0.5) / 11) * Math.PI; berry(m, x0 + 40 + Math.cos(a) * 28, 23 + Math.sin(a) * 30, 1.7 + r() * 0.35, r, tones); }
    for (let i = 0; i < 13; i++) { const a = Math.PI - ((i + 0.5) / 13) * Math.PI; const [x, y] = [40 + Math.cos(a) * 41.500, 23 + Math.sin(a) * 46]; s(arcOf(x, y, 2.700, a - 1.7, a + 1.7, 6), 1); }
    for (const [a, l, lw] of [[1.571, 21, 8], [1.1, 17, 6.500], [2.04, 17, 6.500], [0.62, 14, 5], [2.52, 14, 5]]) leaf([40 + Math.cos(a) * 3, 22 + Math.sin(a) * 3], [40 + Math.cos(a) * l, 22 + Math.sin(a) * l], lw, { lobes: 2, bow: 0 });
    berry(m, x0 + 40, 22, 3, r, tones);
    // the knot between two scallops
    for (const e of [-1, 1]) s(curl(e * 6.500 + 80, 29, 5.500, e > 0 ? Math.PI : 0, 1.4, e, 0.15), 1.4);
    leaf([80, 28], [80, 53], 8, { lobes: 3, bow: 0 });
    leaf([79, 32], [71.500, 44], 4.500, { lobes: 1 }); leaf([81, 32], [88.500, 44], 4.500, { lobes: 1, bow: -0.12 });
    berry(m, x0 + 80, 57, 2.3, r, tones); berry(m, x0 + 80, 62.500, 1.4, r, tones);
    for (let i = 0; i < 8; i++) s([[2 + i * 10, 13], [6 + i * 10, 18.500], [10 + i * 10, 13]], 1.1);
  };
  for (let i = -1; i < 6; i++) at(i * 80, 100 + ((i + 5) % 5));
  const r = rng(3);
  const n = noise2(5);
  const loop = (x, k) => n(Math.cos((x / 400) * TAU) * 7 + k, Math.sin((x / 400) * TAU) * 7);
  const edge = Array.from({ length: 101 }, (_, i) => [i * 4, 8.600 + 0.8 * loop(i * 4, 3)]);
  m.fill([[-2, -1], ...edge, [402, -1]], tones[0]);
  for (let i = 0; i < 90; i++) { const [x, y] = [r.range(4, 380), r.range(1, 7.500)]; m.line([[x, y], [x + r.range(4, 16), y + r.gauss() * 0.2]], r.pick(["#6f79ab", "#3b477c", "#323d70", "#8d96c0"]), r.pick([0.4, 0.6, 0.9])); }
  for (const y of [11.500, 20.500]) for (let x = 0; x < 400; x += 20) if (r() < 0.95) m.line([[x, y], [x + 20, y]], r.pick(tones), r.pick([0.9, 1.2]));
  return { svg: plate(400, 78, 1, m.svg()), count: m.count };
}
