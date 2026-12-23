import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { acanthus, ball, expose, field, grade, group, material, plate3, rod, sketch, surface, tube, volute } from "../studio.js";
import { dry, glaze, pack, resize, rivets, rough, run } from "./smith.js";

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const [W, H, SPINE, TOP, FOOT] = [1400, 860, 700, 130, 760];

// ── page geometry, shared by `book` and `book-ink` ──────────────────────────
/** Curl of a page; every line of type and every engraved line rides on it. */
const lift = (x) => {
  const t = Math.min(1, Math.abs(x - SPINE) / 620);
  return -74 * Math.sin(Math.PI * t ** 0.62) + 26 * t;
};
const pt = (x, y) => [x, y + lift(x)];
const tear = noise2(41);
/** Deckled margins: how far the sheet wanders from its ruled size. */
const deckle = (k, t) => 3.2 * tear.fbm(t * 9 + k * 7, k * 3.1, 4) * 2;
const sheet = (side, out = 0, drop = 0) => (u, v) => {
  const x = SPINE + side * mix(0, 620 + out + deckle(side + out, v * 2), u);
  const y = mix(TOP + drop * 0.4 + deckle(3 + side + out, u * 3), FOOT + drop + deckle(5 + side + out, u * 3), v);
  return [x, y + lift(x), 40 - lift(x) * 1.15 - drop * 2];
};
const outline = (side) => {
  const f = sheet(side);
  return [...run(60, (_i, t) => f(t, 0)), ...run(60, (_i, t) => f(1, t)), ...run(60, (_i, t) => f(1 - t, 1)), ...run(8, (_i, t) => f(0, 1 - t))];
};

// ── the pen: fine lines are written straight to vector, over the paint ─────
function pen() {
  const by = new Map();
  const api = {
    /** pts in flat page units; bent onto the sheet unless `raw`. */
    line(pts, w, tone, raw = false) {
      const key = `${tone}|${w}`;
      const p = pts.map(([x, y]) => (raw ? [x, y] : pt(x, y))).map(([x, y]) => [Math.round(x * 4), Math.round(y * 4)]);
      let [px, py] = p[0];
      let d = `M${px} ${py}`;
      p.slice(1).forEach(([x, y], i) => {
        if (x === px && y === py) return;
        d += `${i ? (x - px < 0 ? "" : " ") : "l"}${x - px}${y - py < 0 ? "" : " "}${y - py}`;
        [px, py] = [x, y];
      });
      by.set(key, (by.get(key) ?? "") + d);
    },
    svg: (res) => `<g transform="scale(${res / 4})" fill="none" stroke-linecap="round" stroke-linejoin="round">${[...by].map(([k, d]) => { const [c, w] = k.split("|"); return `<path stroke="${c}" stroke-width="${Number(w) * 4}" d="${d}"/>`; }).join("")}</g>`,
  };
  return api;
}
const curve = (p0, p1, p2, p3, n = 7) => run(n, (_i, t) => { const s = 1 - t; return [0, 1].map((k) => s ** 3 * p0[k] + 3 * s * s * t * p1[k] + 3 * s * t * t * p2[k] + t ** 3 * p3[k]); });

/** A cursive nobody can read: joined strokes, thin up and heavy down. */
function script(p, r, x0, x1, y, size, tones) {
  let x = x0;
  const tilt = 0.32;
  const at = (dx, dy) => [x + dx * size + dy * size * tilt, y - dy * size];
  while (x < x1 - size * 2) {
    const letters = 2 + Math.floor(r() * 7);
    const tone = r.pick(tones);
    for (let k = 0; k < letters && x < x1 - size; k++) {
      const f = r();
      const [hair, fat] = [0.7, r.pick([1.4, 1.7, 1.7, 2])];
      if (f < 0.2) {
        const top = r.range(1.9, 2.5);
        p.line(curve(at(0, 0), at(0.35, 0.5), at(0.65, top), at(0.35, top), 6), hair, tone);
        p.line(curve(at(0.35, top), at(0.1, top * 0.9), at(0.1, 0.2), at(0.35, 0), 6), fat, tone);
        if (f < 0.07) p.line(curve(at(0, 1.2), at(0.2, 1.3), at(0.4, 1.15), at(0.7, 1.3), 4), 1, tone);
        x += size * 0.55;
      } else if (f < 0.32) {
        p.line(curve(at(0, 0.8), at(0.1, 1.1), at(0.6, 1.1), at(0.55, 0.7), 5), hair, tone);
        p.line(curve(at(0.55, 0.8), at(0.5, 0), at(0.4, -1.3), at(0, -1.1), 7), fat, tone);
        p.line(curve(at(0, -1.1), at(-0.3, -0.8), at(0.4, -0.2), at(0.85, 0.2), 6), hair, tone);
        x += size * 0.8;
      } else if (f < 0.62) {
        const humps = f < 0.44 ? 3 : 2;
        for (let h = 0; h < humps; h++) {
          p.line(curve(at(0, 0), at(0.12, 0.8), at(0.3, 1.1), at(0.42, 0.85), 5), hair, tone);
          p.line(curve(at(0.42, 0.85), at(0.46, 0.5), at(0.36, 0.2), at(0.42, 0), 4), fat, tone);
          x += size * 0.42;
        }
      } else {
        p.line(curve(at(0, 0.1), at(0.5, 0.5), at(0.75, 1), at(0.4, 1), 5), hair, tone);
        p.line(curve(at(0.4, 1), at(0, 0.95), at(0, -0.05), at(0.42, 0), 6), fat, tone);
        p.line(curve(at(0.42, 0), at(0.6, 0.02), at(0.7, 0.15), at(0.8, 0.3), 3), hair, tone);
        x += size * 0.76;
      }
    }
    if (r() < 0.12) p.line([at(0.2, 0), at(0.1, -0.35)], 1.4, tone);
    x += size * r.range(0.7, 1.05);
  }
}
const flourish = (p, cx, y, s, tone) =>
  [-1, 1].forEach((k) => {
    p.line(run(40, (_i, t) => { const a = t * 9; const R = 11 * s * (1 - t * 0.8); return [cx + k * (64 * s + Math.cos(a) * R), y + Math.sin(a) * R]; }), 1, tone);
    p.line(curve([cx + k * 6 * s, y], [cx + k * 24 * s, y - 16 * s], [cx + k * 50 * s, y + 18 * s], [cx + k * 75 * s, y], 14), 1.7, tone);
    p.line(curve([cx + k * 75 * s, y], [cx + k * 90 * s, y - 14 * s], [cx + k * 110 * s, y + 6 * s], [cx + k * 128 * s, y - 2 * s], 12), 1, tone);
  });
const frame = (p, x0, y0, x1, y1, tone) => {
  for (const [o, w] of [[0, 2.4], [5, 0.7], [8, 0.7], [-5, 0.7]]) {
    const [a, b, c, d] = [x0 + o, y0 + o, x1 - o, y1 - o];
    p.line([...run(24, (_i, t) => [mix(a, c, t), b + 0.6 * tear(t * 14, o)]), ...run(8, (_i, t) => [c, mix(b, d, t)]), ...run(24, (_i, t) => [mix(c, a, t), d]), ...run(8, (_i, t) => [a, mix(d, b, t)])], w, tone);
  }
};
/** Blade between two points: outline plus the hatching an engraver would cut. */
const blade = (a, b, w, bend = 0) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  const [nx, ny] = [-dy / l, dx / l];
  const at = (t, s) => { const c = bend * l * Math.sin(t * Math.PI) ; const e = w * 0.5 * Math.sin(Math.PI * t ** 0.8) * (1 + 0.08 * Math.sin(t * 23 + s)); return [a[0] + dx * t + nx * (c + e * s), a[1] + dy * t + ny * (c + e * s)]; };
  return { at, edge: [...run(16, (_i, t) => at(t, 1)), ...run(16, (_i, t) => at(1 - t, -1))] };
};
const cutBlade = (p, B, tone, n = 13, sides = [-1, 1]) => {
  p.line([...B.edge, B.edge[0]], 1.3, tone);
  p.line(run(10, (_i, t) => B.at(t, 0)), 1, tone);
  for (const s of sides) for (let i = 1; i < n; i++) { const t = i / n; p.line([B.at(t, 0), B.at(Math.min(1, t + 0.05), s * 0.5), B.at(Math.min(1, t + 0.09), s * (i % 2 ? 0.94 : 0.7))], 0.6, tone); }
  for (let i = 0; i < n * 1.5; i++) { const t = 0.12 + (i / (n * 1.5)) * 0.8; p.line([B.at(t, -0.95), B.at(t + 0.02, -0.55)], 0.6, tone); }
};

// ── left page: the plate that stays ───────────────────────────────────────
function specimen() {
  const r = rng(12);
  const stem = curve([388, 478], [402, 400], [364, 330], [386, 262], 20);
  const side = curve([384, 372], [430, 350], [462, 320], [478, 268], 12);
  const side2 = curve([382, 336], [344, 320], [310, 296], [300, 256], 12);
  const leaves = [[[390, 440], [534, 392], 48, -0.12], [[394, 452], [250, 418], 50, 0.14], [[380, 384], [264, 350], 38, 0.12], [[384, 400], [500, 352], 34, -0.14], [[388, 466], [470, 474], 26, -0.1], [[388, 468], [310, 476], 26, 0.1]].map(([a, b, w, c]) => blade(a, b, w, c));
  const bloom = (cx, cy, R, n, tilt) => [1, 0.68].flatMap((k, ring) => run(n, (i) => { const a = ((i + ring * 0.5) / n) * TAU + r.range(-0.07, 0.07); return blade([cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.1], [cx + Math.cos(a) * R * k * r.range(0.92, 1.06), cy + Math.sin(a) * R * k * tilt], (R * 5.4 * k) / n, r.range(-0.05, 0.05)); }));
  return { stem, side, side2, leaves, main: bloom(386, 246, 60, 13, 0.86), small: bloom(480, 258, 27, 10, 0.8), bud: [blade([300, 262], [290, 212], 24, 0.06), blade([302, 262], [306, 214], 20, -0.06), blade([298, 262], [276, 226], 14, 0.1)] };
}
const S = specimen();

function leftInk(p) {
  const r = rng(3);
  const ink = "#27305f";
  frame(p, 196, 172, 584, 496, ink);
  for (const s of [S.stem, S.side, S.side2]) for (const o of [-2.4, 2.4]) p.line(s.map(([x, y]) => [x + o * 0.9, y]), 1.2, ink);
  S.stem.forEach(([x, y], i) => i % 2 && p.line([[x - 2, y], [x + 1.5, y + 2]], 0.6, ink));
  S.leaves.forEach((b) => cutBlade(p, b, ink, 16));
  S.main.forEach((b, i) => { p.line([...b.edge, b.edge[0]], 0.9, "#3a3a7c"); p.line(run(8, (_j, t) => b.at(t * 0.8, 0)), 0.7, "#3a3a7c"); for (const s of [-0.5, 0.5]) p.line(run(6, (_j, t) => b.at(0.1 + t * (i > 12 ? 0.4 : 0.55), s)), 0.5, "#4b4b90"); });
  S.small.forEach((b) => { p.line([...b.edge, b.edge[0]], 0.8, "#3a3a7c"); p.line([b.at(0, 0), b.at(0.6, 0)], 0.5, "#4b4b90"); });
  S.bud.forEach((b) => cutBlade(p, b, ink, 7, [1]));
  for (const [cx, cy, R, n] of [[386, 246, 15, 70], [480, 258, 7, 26]]) for (let i = 0; i < n; i++) { const [a, d] = [i * 2.4, R * Math.sqrt(i / n)]; p.line([[cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.86], [cx + Math.cos(a) * d + 0.8, cy + Math.sin(a) * d * 0.86 + 0.9]], 1.3, ink); }
  // roots, details a, b and a scale
  for (let i = 0; i < 9; i++) p.line(curve([388, 476], [388 + (i - 4) * 5, 480], [388 + (i - 4) * 12, 482 + r() * 4], [388 + (i - 4) * 15, 487 + r() * 3], 7), 0.7, ink);
  const seed = blade([228, 236], [240, 200], 20, 0.06);
  cutBlade(p, seed, ink, 8);
  cutBlade(p, blade([530, 214], [556, 196], 14, 0.1), ink, 6);
  cutBlade(p, blade([536, 226], [562, 222], 11, 0.1), ink, 5);
  for (let i = 0; i <= 8; i++) p.line([[498 + i * 8, 478], [498 + i * 8, i % 4 ? 474 : 470]], 0.8, ink);
  p.line([[498, 478], [562, 478]], 1, ink);
  script(p, r, 214, 262, 254, 5, [ink]);
  script(p, r, 520, 572, 246, 5, [ink]);
  script(p, r, 312, 480, 518, 7, [ink]);
  for (let row = 0; row < 7; row++) script(p, r, row ? 150 : 184, row === 6 ? 440 : 634, 556 + row * 28, 9.4, ["#2b3568", "#343c70", "#3f4678"]);
  flourish(p, 392, 746, 0.6, ink);
  script(p, r, 140, 178, 186, 6, ["#5a608c"]);
}
const fillBlade = (g, b, tone, a) => { g.globalAlpha = a; g.fillStyle = tone; g.beginPath(); b.edge.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...pt(...q))); g.fill(); };
function leftWash(g) {
  const r = rng(6);
  S.leaves.forEach((b, i) => { fillBlade(g, b, i % 2 ? "#6f9aa8" : "#7c8fc4", 0.62); dry(g, r, run(6, (_j, t) => pt(...b.at(t, -0.5))), 14, 26, [P.navy, P.teal, P.slate], { alpha: [0.1, 0.4] }); });
  S.main.forEach((b, i) => fillBlade(g, b, i % 3 ? "#8f8fd6" : "#a99ad2", 0.6));
  S.small.forEach((b) => fillBlade(g, b, "#a3a2dc", 0.6));
  S.bud.forEach((b) => fillBlade(g, b, "#8a86c8", 0.6));
  g.globalAlpha = 0.8;
  g.fillStyle = "#c8963c";
  for (const [x, y, R] of [[386, 246, 15], [480, 258, 7]]) { g.beginPath(); g.ellipse(...pt(x, y), R, R * 0.86, 0, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}

// ── right page: a night city, and what is left of it ──────────────────────
const [CX0, CY0, CX1, CY1, MX, MY] = [792, 184, 1228, 410, 1092, 252];
function skyline() {
  const r = rng(77);
  const rows = [];
  for (const [base, scale, n, tone] of [[352, 0.72, 17, "#54619f"], [366, 0.95, 12, "#2f3a7c"], [384, 1.12, 9, "#141b4a"]]) {
    const row = [];
    for (let i = 0; i < n; i++) {
      const x = mix(CX0 + 14, CX1 - 14, (i + r.range(0.2, 0.8)) / n);
      const w = r.range(16, 34) * scale;
      const h = r.range(26, 62) * scale * (r() < 0.24 ? 1.6 : 1);
      row.push({ x, w, h, base, kind: r.pick(["spire", "spire", "gable", "dome", "clock", "stack"]) });
    }
    rows.push({ row, tone, base });
  }
  return rows;
}
const CITY = skyline();
const shapeOf = ({ x, w, h, base, kind }) => {
  const [l, q, t] = [x - w / 2, x + w / 2, base - h];
  if (kind === "spire") return [[l, base], [l, t], [l - 1.500, t - 2], [l, t - 12], [l + w * 0.16, t - 3], [x - w * 0.2, t - 5], [x, t - h * 0.62], [x + w * 0.2, t - 5], [q - w * 0.16, t - 3], [q, t - 12], [q + 1.500, t - 2], [q, t], [q, base]];
  if (kind === "gable") return [[l, base], [l, t], [l + w * 0.2, t], [l + w * 0.2, t - 5], [l + w * 0.34, t - 5], [x, t - w * 0.7], [q - w * 0.2, t], [q, t], [q, base]];
  if (kind === "dome") return [[l, base], [l, t], ...run(11, (_i, k) => [x - Math.cos(k * Math.PI) * w * 0.44, t - Math.sin(k * Math.PI) * w * 0.52]), [x, t - w * 0.52], [x, t - w * 0.9], [x + 1, t - w * 0.52], [q, t], [q, base]].sort(() => 0);
  if (kind === "clock") return [[l, base], [l, t - 6], [l - 2, t - 8], [l + w * 0.1, t - 16], [x - w * 0.12, t - 24], [x, t - 40], [x + w * 0.12, t - 24], [q - w * 0.1, t - 16], [q + 2, t - 8], [q, t - 6], [q, base]];
  return [[l, base], [l, t], [l + w * 0.15, t], [l + w * 0.15, t - 14], [l + w * 0.36, t - 14], [l + w * 0.36, t], [q - w * 0.3, t], [q - w * 0.3, t - 9], [q - w * 0.12, t - 9], [q - w * 0.12, t], [q, t], [q, base]];
};
const trace = (g, pts) => { g.beginPath(); pts.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...pt(...q))); };

function cityWash(g) {
  const r = rng(19);
  const sky = noise2(8);
  // sky: night deepening away from the moon, in swirls
  for (let y = CY0; y < 392; y += 3)
    for (let x = CX0; x < CX1; x += 4) {
      const d = Math.hypot(x - MX, (y - MY) * 1.1);
      const swirl = sky.fbm(x / 60 + 0.4 * Math.sin(y / 22), y / 24, 4);
      const c = ramp([[0, "#e9d59a"], [0.14, "#b9a6b0"], [0.3, "#7d86cc"], [0.6, "#3a4dae"], [1, "#182463"]])(Math.max(0, Math.min(1, d / 290 + swirl * 0.55)));
      g.fillStyle = `rgb(${c.map(Math.round).join(" ")})`;
      g.fillRect(...pt(x, y), 4.6, 4.2);
    }
  g.fillStyle = "#f7e9bd";
  g.beginPath();
  g.arc(...pt(MX, MY), 31, 0, 7);
  g.fill();
  for (const [dx, dy, R] of [[-9, -6, 8], [8, 7, 10], [2, -15, 5], [-14, 10, 5]]) { g.globalAlpha = 0.4; g.fillStyle = "#c09a58"; g.beginPath(); g.ellipse(...pt(MX + dx, MY + dy), R, R * 0.7, 0.4, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // river with the moon let down into it
  for (let y = 384; y < CY1; y += 2) for (let x = CX0; x < CX1; x += 4) { const m = Math.exp(-(((x - MX + 16 * sky(x / 9, y / 2)) / 24) ** 2)); const c = blend(y % 4 ? "#1c2866" : "#31418e", "#ecd593", m * 0.9); g.fillStyle = `rgb(${c.map(Math.round).join(" ")})`; g.fillRect(...pt(x, y), 4.6, 2.8); }
  for (const { row, tone } of CITY) for (const b of row) { g.fillStyle = tone; trace(g, shapeOf(b)); g.fill(); if (r() < 0.8) for (let k = 0; k < 7; k++) { const [x, y] = [b.x + r.range(-0.36, 0.3) * b.w, b.base - r.range(4, b.h * 0.9)]; g.fillStyle = r.pick(["#f0c45c", "#e3a53e", "#f8e2a0"]); g.fillRect(...pt(x, y), 2.4, 3.6); } }
}
function cityInk(p) {
  const r = rng(5);
  const ink = "#0f1540";
  const cream = "#f6e6b8";
  const sky = noise2(8);
  frame(p, CX0, CY0, CX1, CY1, ink);
  // engraved sky: broken rules that bow round the moon
  for (let y = CY0 + 12; y < 344; y += 4.4) {
    let seg = [];
    const flush = () => { if (seg.length > 1) p.line(seg, 0.9, ink); seg = []; };
    for (let x = CX0 + 10; x <= CX1 - 10; x += 7) {
      const [dx, dy] = [x - MX, y - MY];
      const d = Math.hypot(dx, dy) || 1;
      const push = 26 * Math.exp(-((d / 58) ** 2)) * (dy / d);
      const yy = y + push + 2.6 * sky.fbm(x / 44, y / 30, 2);
      const tone = Math.min(1, d / 230) + 0.5 * sky.fbm(x / 60 + 0.4 * Math.sin(y / 22), y / 24, 3);
      if (d < 36 || yy < CY0 + 10 || tone < 0.18 + r() * 0.24) flush();
      else seg.push([x, yy]);
    }
    flush();
  }
  for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; const [a0, a1] = [36 + (i % 2) * 5, 47 + (i % 3) * 7]; p.line([[MX + Math.cos(a) * a0, MY + Math.sin(a) * a0], [MX + Math.cos(a) * a1, MY + Math.sin(a) * a1]], 0.7, cream); }
  p.line(run(40, (_i, t) => [MX + Math.cos(t * TAU) * 31, MY + Math.sin(t * TAU) * 31]), 1.4, ink);
  for (let i = 0; i < 12; i++) p.line(run(9, (_i, t) => { const a = 0.2 + t * 1.6; return [MX + Math.cos(a) * (30 - i * 1.7) - i * 0.8, MY + Math.sin(a) * (30 - i * 1.7) - i * 0.5]; }), 0.6, "#8a6a34");
  for (let i = 0; i < 46; i++) { const [x, y] = [r.range(CX0 + 16, CX1 - 16), r.range(CY0 + 14, 316)]; if (Math.hypot(x - MX, y - MY) > 62) p.line([[x, y], [x + 0.4, y]], r.pick([1, 1.4, 2]), cream); }
  // cloud bars
  for (const [x, y, l] of [[862, 222, 84], [980, 206, 66], [1178, 224, 70]]) for (let k = 0; k < 7; k++) p.line(run(12, (_i, t) => [x + (t - 0.5) * l * (1 - k * 0.09) + k * 3, y + k * 3.4 - 6 * Math.abs(Math.sin(t * 9 + k)) * (k ? 0.3 : 1)]), k ? 0.7 : 1.1, k % 3 ? ink : cream);
  CITY.forEach(({ row }, depth) => row.forEach((b) => {
    const s = shapeOf(b);
    p.line(s, [0.7, 1, 1.4][depth], ink);
    const n = Math.round(b.h / 3.4);
    for (let i = 0; i < n; i++) p.line([[b.x + b.w * r.range(0.02, 0.2), b.base - i * 3.4 - 2], [b.x + b.w * 0.48, b.base - i * 3.4 - 2]], 0.6, depth === 2 ? "#5d6cc0" : ink);
    const lo = b.base - b.h * r.range(0.3, 0.7);
    p.line([[b.x - b.w * 0.44, lo], [b.x - b.w * 0.44, b.base - b.h * 0.94]], 0.8, depth === 2 ? "#c9d0f2" : cream);
    if (b.kind === "clock") p.line(run(14, (_i, t) => [b.x + Math.cos(t * TAU) * b.w * 0.26, b.base - b.h + 6 + Math.sin(t * TAU) * b.w * 0.26]), 1.1, cream);
  }));
  for (let i = 0; i < 40; i++) { const [y, x] = [r.range(388, 402), r.range(CX0 + 12, CX1 - 50)]; p.line([[x, y], [x + r.range(8, 40), y + r.range(-0.6, 0.6)]], 0.7, r() < 0.3 ? cream : ink); }
}
function rightType(p) {
  const r = rng(9);
  const tones = ["#141c5e", "#1a2470", "#101648"];
  // drop capital
  for (let i = 0; i < 5; i++) p.line(curve([796 + i * 1.4, 452], [812 + i, 428], [822 + i, 470], [806 + i * 1.6, 500], 12), 1.2, tones[0]);
  p.line(curve([796, 500], [770, 486], [840, 440], [834, 480], 16), 1.4, tones[0]);
  p.line(curve([834, 480], [830, 506], [804, 508], [792, 496], 12), 2, tones[0]);
  for (let row = 0; row < 10; row++) script(p, r, row < 2 ? 850 : row === 5 ? 814 : 790, row === 9 ? 1060 : row === 4 ? 1130 : 1238, 462 + row * 27, 9.6, tones);
  flourish(p, 1012, 732, 0.8, tones[0]);
  script(p, r, 1236, 1276, 178, 6.500, tones);
}

/** Leaves in the page block, broken where they stick together. */
function leaves(p) {
  const r = rng(29);
  for (const side of [-1, 1])
    for (let i = 0; i < 24; i++) {
      const v = (i + r.range(0.2, 0.8)) / 24;
      let seg = [];
      for (let j = 0; j <= 34; j++) {
        const e = 0.02 + (j / 34) * 0.97;
        const x = SPINE + side * e * (620 + v * 10);
        seg.push([x, mix(FOOT + 5 + lift(x), 806 + 10 * e, v) + tear(j / 4 + i * 3, i) * 1.5]);
        if (r() < 0.13 || j === 34) { if (seg.length > 1) p.line(seg, r.pick([0.6, 0.9, 1.3]), r.pick(["#2c2a52", "#57496a", "#d9cdbd", "#b7a591", "#8d8bb0", "#3f3560"]), true); seg = []; }
      }
    }
}
/** What the eraser could not lift: broken scraps of the old lines, written faintly over the paint. */
function ghosts(p) {
  const scrap = { line(pts, w, _tone, raw) { const [x, y] = pts[0]; const hold = tear.fbm(x / 64 + 3, y / 36, 3) + 0.1 * tear(x / 5, y / 5); if (hold > 0.02) p.line(pts, Math.max(0.6, w * 0.75), hold > 0.3 ? "#8f8fae" : hold > 0.16 ? "#a9a8c0" : "#c0bccc", raw); } };
  cityInk(scrap);
  rightType(scrap);
}

/** A page rubbed raw: ghosts of the picture and type under scraping and stains. */
function wiped(g) {
  const r = rng(55);
  g.save();
  g.globalAlpha = 1;
  const ghost = sketch(W, H, (k) => { k.lineCap = "round"; cityWash(k); });
  const c = new OffscreenCanvas(W, H);
  c.getContext("2d").putImageData(ghost, 0, 0);
  g.globalAlpha = 0.24;
  g.drawImage(c, 0, 0);
  // stubs of lines the rubber missed
  const kept = { line: (pts, w, _t) => { const [x, y] = pts[0]; const hold = tear.fbm(x / 70, y / 40, 3); if (hold < -0.05) return; g.globalAlpha = Math.min(0.6, 0.16 + hold * 0.9); g.strokeStyle = "#5c6390"; g.lineWidth = w; trace(g, pts); g.stroke(); } };
  cityInk(kept);
  rightType(kept);
  g.restore();
  // the scraping itself: bright raw fibre one way, grey crumbs in its lee
  for (let i = 0; i < 19; i++) {
    const [x, y] = [r.range(800, 1240), r.range(190, 720)];
    const a = -0.5 + r.gauss() * 0.35;
    const l = r.range(50, 130);
    const path = run(6, (_j, t) => pt(x + (t - 0.5) * l * Math.cos(a), y + (t - 0.5) * l * Math.sin(a) + 9 * Math.sin(t * 3.1)));
    dry(g, r, path, 30, 34, ["#fffdf6", "#faf4e6", "#f1e9da"], { alpha: [0.16, 0.62], w: [0.6, 3.4], len: [0.3, 0.9] });
    dry(g, r, path.map(([u, v]) => [u + 3, v + 13]), 10, 10, ["#a9a3b8", "#b8a78e", "#8f93b8"], { alpha: [0.1, 0.4], w: [0.5, 1.4], len: [0.1, 0.5] });
  }
}
function age(g) {
  const r = rng(88);
  const ringStain = (x, y, R, tone) => { for (let k = 0; k < 46; k++) { g.globalAlpha = r.range(0.04, 0.16); g.strokeStyle = tone; g.lineWidth = r.range(1, 6); const a = r() * TAU; g.beginPath(); g.ellipse(...pt(x, y), R + r.gauss() * 3, R * 0.86 + r.gauss() * 3, 0.2, a, a + r.range(0.6, 2.4)); g.stroke(); } g.globalAlpha = 0.07; g.fillStyle = tone; g.beginPath(); g.ellipse(...pt(x, y), R, R * 0.86, 0.2, 0, 7); g.fill(); };
  ringStain(1204, 640, 62, "#a9742e");
  ringStain(196, 640, 50, "#8d7a9e");
  ringStain(1130, 690, 26, "#a9742e");
  for (let i = 0; i < 170; i++) { g.globalAlpha = r.range(0.06, 0.4); g.fillStyle = r.pick(["#b0803c", "#8c6a5a", "#7f83ac"]); const x = r.range(90, 1310); g.beginPath(); g.arc(...pt(x, r.range(140, 750)), r() ** 3 * 4 + 0.6, 0, 7); g.fill(); }
  for (const side of [-1, 1]) { const f = sheet(side); for (const [a, b, wide] of [[[0, 0], [1, 0], 18], [[1, 0], [1, 1], 24], [[1, 1], [0, 1], 20]]) dry(g, r, run(24, (_i, t) => f(mix(a[0], b[0], t), mix(a[1], b[1], t)).slice(0, 2)), wide, 240, ["#a87f45", "#c39c62", "#8c7f9c", "#7a5a34"], { alpha: [0.05, 0.3], w: [1, 5], len: [0.02, 0.12] }); }
  g.globalAlpha = 1;
}

/** Leather boards, page block, the two sheets, metalwork, ribbon. */
function volume() {
  const paper = material("paper", { color: 0xf1ebdc });
  const leather = material("wood", { color: 0x26337c, roughness: 0.6 });
  const [silver, gold] = [material("silver"), material("gold")];
  const n = noise2(4);
  const board = surface((u, v) => { const x = mix(30, 1370, u); const s = Math.abs(u - 0.5) * 2; return [x + 3 * n(v * 5, u * 3), mix(112, 838, v) + 12 * s + 6 * Math.sin(u * TAU * 2) * 0.4 - (1 - s) ** 8 * 8 * (v < 0.5 ? -1 : 1) + 2 * n(u * 13, v * 5), -26 - 10 * (Math.max(0, Math.abs(v - 0.5) * 2 - 0.97) * 30) - (s > 0.985 ? 16 : 0)]; }, 120, 60, leather);
  const block = surface((u, v) => {
    const side = u < 0.5 ? -1 : 1;
    const e = Math.abs(u - 0.5) * 2;
    const x = SPINE + side * e * (620 + v * 13 + 3 * Math.sin(v * 60 + u * 40) + deckle(9, v * 4));
    const y0 = FOOT + lift(x);
    const y1 = 810 + 10 * e - 6 * (1 - e) ** 6;
    return [x, mix(y0, y1, v) + 1.4 * Math.sin(v * 70 + n(u * 30, v * 4) * 3), mix(-lift(x) * 1.1 + 30, -20, v)];
  }, 220, 60, paper);
  const flank = [-1, 1].map((s) => surface((u, v) => [SPINE + s * (616 + u * 17 + 2 * Math.sin(u * 40 + v * 9)), mix(160, 786, v) + u * 22, 12 - u * 34], 14, 80, paper));
  const under = [[-1, 7, 7], [1, 5, 6], [-1, 3, 3], [1, 9, 11]].map(([s, o, d]) => surface(sheet(s, o, d), 90, 50, paper));
  const page = [-1, 1].map((s) => surface(sheet(s), 130, 90, paper));
  const corner = (x, y, sx, sy) =>
    group(
      plate3((g) => { g.m(x, y); g.l(x + sx * 104, y); g.q(x + sx * 92, y + sy * 26, x + sx * 60, y + sy * 32); g.q(x + sx * 36, y + sy * 38, x + sx * 30, y + sy * 64); g.q(x + sx * 24, y + sy * 98, x, y + sy * 110); g.l(x, y); }, 5, silver, { z: -22, bevel: 2 }),
      tube([[x + sx * 6, y + sy * 98, -12], [x + sx * 7, y + sy * 8, -12], [x + sx * 94, y + sy * 7, -12]], 2.4, gold),
      volute(x + sx * 24, y + sy * 24, 13, 0, sx * sy, silver, { w: 3, z: -12 }), acanthus([x + sx * 20, y + sy * 14], [x + sx * 78, y + sy * 14], 16, silver, { z: -12, lobes: 3 }), acanthus([x + sx * 14, y + sy * 24], [x + sx * 14, y + sy * 84], 16, silver, { z: -12, lobes: 3 }),
      [[12, 12], [86, 12], [12, 92]].map(([a, b]) => ball(x + sx * a, y + sy * b, 5, gold, -12)),
    );
  const bottom = (x) => 838 + 12 * Math.abs(x - 700) / 670;
  const ribbon = surface((u, v) => {
    const y = mix(124, 846, v);
    const mid = 706 + 46 * v ** 1.4 + 9 * Math.sin(v * 7.4);
    const x = mid + mix(-11, 11, u) * (1 + 0.12 * Math.sin(v * 21));
    const notch = v > 0.95 ? (0.5 - Math.abs(u - 0.5)) * 40 * ((v - 0.95) / 0.05) : 0;
    return [x, y - notch, 50 - lift(x) * 1.15 - Math.max(0, v - 0.84) * 170 + 4 * Math.sin(v * 24 + u * 2) + 5 * Math.abs(u - 0.5)];
  }, 12, 180, material("petal", { color: 0x7468dc }));
  return group(
    board, block, flank, under, page, ribbon,
    corner(30, 124, 1, 1), corner(1370, 124, -1, 1), corner(30, 848, 1, -1), corner(1370, 848, -1, -1),
    // tooling along the foot of the boards
    run(2, (i) => tube(run(24, (_k, t) => { const x = mix(140, 1260, t); return [x, bottom(x) - 7 - i * 11, -20]; }), 1.2, gold)),
    run(60, (i, t) => { const x = mix(146, 1254, t); return i % 2 ? ball(x, bottom(x) - 12, 2, gold, -20) : acanthus([x - 7, bottom(x) - 12], [x + 7, bottom(x) - 12], 6, gold, { z: -20, lobes: 2 }); }),
    [44, 1356].map((x) => rivets([[x, 250], [x, 730]], 22, 3, gold, -20)),
    [36, 53, 1347, 1364].map((x) => tube([[x, 244, -20], [x + 1, 480, -20], [x, 736, -20]], 1, gold)),
    tube([[684, 116, 0], [692, 124, 20], [704, 126, 22], [716, 118, 0]], 6, silver), rod([690, 832, -10], [712, 832, -10], 5, silver),
  );
}

let lit;
/** The lit volume, before any drawing; both plates start from this very image. */
const study = (res) => (lit ??= grade(expose(volume(), W, H, { res, key: 1.02, dome: 0.9, rim: 0.5, depth: 2000, warm: 0xfff1da, keyDir: [-0.62, 0.6, 0.6] }), { contrast: 1.12, amount: 0.3 }));
const copy = (img) => new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);

function pages(inked) {
  const [res, k] = [1.2, 1.6];
  const wide = res * k;
  let img = glaze(copy(study(wide)), wide, (g) => {
    g.globalCompositeOperation = "multiply";
    age(g);
    leftWash(g);
    // deckle lines in the block
    const r = rng(2);
    for (let i = 0; i < 34; i++) { const v = (i + r()) / 34; g.globalAlpha = r.range(0.12, 0.5); g.strokeStyle = r.pick(["#6f6a94", "#8d6e48", "#4c5488", "#a08a78"]); g.lineWidth = r.range(0.6, 1.8); g.beginPath(); for (let j = 0; j <= 90; j++) { const x = mix(84, 1316, j / 90); const e = Math.abs(x - 700) / 620; const y = mix(FOOT + 4 + lift(x), 808 + 10 * e, v) + tear(x / 60, i) * 1.8; g[j && r() > 0.05 ? "lineTo" : "moveTo"](x, y); } g.stroke(); }
    g.globalAlpha = 1;
    // gutter: the well between the sheets
    const w = g.createLinearGradient(610, 0, 800, 0);
    [[0, "#ffffff"], [0.3, "#b7b4cf"], [0.46, "#4b4c80"], [0.52, "#4b4c80"], [0.68, "#c3bfd2"], [1, "#ffffff"]].forEach((s) => w.addColorStop(...s));
    g.fillStyle = w;
    g.fillRect(610, 60, 190, 700);
    g.save();
    trace(g, []);
    outline(1).forEach((q, i) => g[i ? "lineTo" : "moveTo"](q[0], q[1]));
    g.clip();
    if (inked) {
      g.fillStyle = "#fbe8b9";
      g.fillRect(690, 40, 660, 780);
      const c = g.createRadialGradient(1010, 420, 60, 1010, 420, 460);
      c.addColorStop(0, "#ffffff");
      c.addColorStop(0.55, "#fbe9c8");
      c.addColorStop(1, "#dcb27c");
      g.fillStyle = c;
      g.fillRect(690, 40, 660, 780);
      g.globalCompositeOperation = "source-over";
      cityWash(g);
    } else {
      g.globalCompositeOperation = "source-over";
      wiped(g);
    }
    g.restore();
  });
  if (inked) {
    const m = sketch(img.width, img.height, (g) => { g.scale(wide, wide); g.beginPath(); outline(1).forEach((q, i) => g[i ? "lineTo" : "moveTo"](q[0], q[1])); g.fill(); });
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = Math.min(img.data[i], m.data[i]);
  }
  img = rough(img, { seed: 17, k, wander: 0.9, local: 0.4, radius: 10, line: 1.6, ink: 0.8, tint: 0.12, blotch: 7 });
  return { res, img: resize(img, Math.round(W * res), Math.round(H * res)) };
}

// ── moth ──────────────────────────────────────────────────────────────────
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b, d, e] = [...poly[i], ...poly[j]]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const path = (...segs) => segs.flatMap((s) => curve(...s, 14));
const FORE = path([[100, 57], [88, 34], [56, 8], [20, 4]], [[20, 4], [10, 2], [3, 6], [4, 14]], [[4, 14], [6, 28], [14, 42], [28, 54]], [[28, 54], [50, 68], [80, 68], [100, 62]]);
const HIND = path([[99, 60], [76, 58], [48, 62], [36, 78]], [[36, 78], [30, 90], [36, 104], [50, 110]], [[50, 110], [68, 116], [84, 106], [92, 90]], [[92, 90], [97, 80], [100, 70], [99, 62]]);
const near = (poly, x, y) => { let d = 1e9; for (let i = 0; i < poly.length; i++) { const [a, b] = poly[i]; const e = Math.hypot(a - x, b - y); if (e < d) d = e; } return d; };

export default {
  book() {
    const { res, img } = pages(false);
    const p = paint(img, {
      layers: [
        { w: 42, len: [3, 9], tol: 0, gap: 0.95, jitter: 7, bristles: 7 },
        { w: 20, len: [3, 10], tol: 34, gap: 1.05, jitter: 8, bristles: 4 },
        { w: 9, len: [3, 12], tol: 58, gap: 1.3, jitter: 9, bristles: 2 },
        { w: 4, len: [3, 15], tol: 88, gap: 1.8, jitter: 7 },
        { w: 2, len: [5, 18], tol: 134, gap: 3, jitter: 5 },
      ],
      accents: ACCENT.stone, accentRate: 0.13, accentMix: 0.2, sigma: 5, seed: 21, quant: 17, specks: 900, speckTones: ["#b89a66", "#8f93b8", P.bone, "#c9b48c"],
      flow: (x) => { const u = x / res; return Math.atan2(lift(u + 2) - lift(u - 2), 4); }, flowWeight: 1.1,
      detail: (x, y) => { const f = y / res - lift(x / res); return f > 764 ? 2 : x > 770 * res && x < 1240 * res && f < 430 ? 0.74 : 1.16; },
    });
    const ink = pen();
    leftInk(ink);
    ghosts(ink);
    leaves(ink);
    return { svg: plate(W, H, res, pack(p.body), ink.svg(res)), study: img, count: p.count };
  },
  "book-ink"() {
    const { res, img } = pages(true);
    const p = paint(img, {
      layers: [
        { w: 36, len: [3, 9], tol: 0, gap: 0.95, jitter: 7, bristles: 6 },
        { w: 17, len: [3, 10], tol: 34, gap: 1.05, jitter: 9, bristles: 4 },
        { w: 7.5, len: [3, 12], tol: 54, gap: 1.25, jitter: 10, bristles: 2 },
        { w: 3.4, len: [2, 13], tol: 80, gap: 1.7, jitter: 8 },
        { w: 1.8, len: [2, 12], tol: 126, gap: 2.4, jitter: 5 },
      ],
      accents: [P.ochre, P.violet, P.blush, P.cobalt, P.straw], accentRate: 0.16, accentMix: 0.24, sigma: 4, seed: 22, flow: (x, y) => { const u = x / res; return y / res - lift(u) < 420 ? null : Math.atan2(lift(u + 2) - lift(u - 2), 4); }, flowWeight: 1.1, quant: 17, specks: 300, speckTones: ["#c79a4c", P.umber, P.bone],
    });
    const ink = pen();
    cityInk(ink);
    rightType(ink);
    return { svg: plate(W, H, res, pack(p.body), ink.svg(res)), study: img, count: p.count };
  },
  "moth-wing"() {
    const [w, h, res] = [100, 116, 5];
    const n = noise2(9);
    const eyes = [{ x: 45, y: 32, r: 9 }, { x: 60, y: 90, r: 9.500 }];
    const wing = (poly, eye, x, y, fore) => {
      const [dx, dy] = [100 - x, 60 - y];
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const rim = near(poly, x, y);
      const span = d / (d + rim);
      const wav = 0.03 * Math.sin(a * 34) + 0.05 * n.fbm(x / 9, y / 9, 3);
      const s = span + wav;
      let c = ramp(fore ? [[0, "#6a4a38"], [0.22, "#8f7a86"], [0.4, "#c9c4dc"], [0.56, "#98a2dc"], [0.74, "#dcd8e4"], [0.88, "#7c80bc"], [1, "#efe9da"]] : [[0, "#7a5a44"], [0.25, "#c6b6b4"], [0.5, "#dfdcea"], [0.72, "#a4abdf"], [0.86, "#5d5f9c"], [1, "#efe6d4"]])(s);
      for (const [at, wide, tone, k] of [[0.32, 0.03, "#43304a", 0.85], [0.6, 0.026, "#3a3566", 0.85], [0.66, 0.02, "#f6f0e2", 0.85], [0.84, 0.03, "#3b3258", 0.85], [0.93, 0.014, "#8a5f3a", 0.6]]) c = blend(c, tone, k * Math.exp(-(((s - at + 0.018 * Math.sin(a * 46 + at * 20)) / wide) ** 2)));
      const veins = fore ? 9 : 8;
      const f = (a * veins * (fore ? 2 : 1.5)) / 1.5;
      c = blend(c, "#4a4470", 0.62 * Math.exp(-(((f - Math.round(f)) / 0.07) ** 2)) * Math.min(1, d / 18));
      const e = Math.hypot((x - eye.x) * 1.05, y - eye.y) + 0.5 * n(x / 2.4, y / 2.4);
      if (e < eye.r * 1.3) { const t = e / eye.r; c = blend(c, t < 0.2 ? "#f8f3e4" : t < 0.46 ? "#151a48" : t < 0.62 ? "#5b6cd4" : t < 0.84 ? "#c8922e" : t < 1.04 ? "#1e1c44" : "#f2ead8", t > 1.04 ? 0.6 : 0.95); }
      c = blend(c, "#241f44", 0.75 * Math.max(0, 1 - rim / 1.5));
      return blend(c, n.fbm(x / 3, y / 3, 3) > 0 ? "#ffffff" : "#2a2450", Math.abs(n.fbm(x / 2.2, y / 2.2, 3)) * 0.4);
    };
    const img = field(w * res, h * res, (qx, qy) => {
      const [x, y] = [qx / res + 0.5 * n(qx / 14, qy / 14), qy / res + 0.5 * n(qx / 14 + 9, qy / 14)];
      if (inside(FORE, x, y)) return [...wing(FORE, eyes[0], x, y, true), 255];
      if (inside(HIND, x, y)) { const c = wing(HIND, eyes[1], x, y, false); return [...blend(c, "#1c1a40", 0.6 * Math.max(0, 1 - near(FORE, x, y) / 6)), 255]; }
      return [0, 0, 0, 0];
    });
    const p = paint(img, {
      layers: [
        { w: 22, len: [2, 6], tol: 0, gap: 1, jitter: 9, bristles: 4 },
        { w: 11, len: [2, 7], tol: 44, gap: 1.05, jitter: 11, bristles: 2 },
        { w: 5.5, len: [2, 8], tol: 74, gap: 1.35, jitter: 11, bristles: 1 },
        { w: 2.8, len: [3, 11], tol: 150, gap: 2.6, jitter: 10 },
      ],
      accents: ACCENT.bloom, accentRate: 0.16, accentMix: 0.3, sigma: 4, seed: 4, quant: 17, specks: 260, speckTones: [P.chalk, P.umber, P.midnight],
      flow: (x, y) => Math.atan2(60 - y / res, 100 - x / res), flowWeight: 1.6,
    });
    // fringe: loose scales along the outer edges
    const r = rng(6);
    const by = new Map();
    for (const [poly, from, to] of [[FORE, 13, 44], [HIND, 10, 44]]) for (let i = 0; i < 190; i++) { const [x, y] = poly[Math.floor(r.range(from, to))]; const a = Math.atan2(y - 60, x - 100) + r.gauss() * 0.4; const l = r.range(6, 17); const c = r.pick(["#ddd8e8", "#eee8da", "#776f9c", "#4b4270", "#a08468"]); by.set(c, `${by.get(c) ?? ""}M${Math.round((x + r.gauss()) * res)} ${Math.round((y + r.gauss()) * res)}l${Math.round(Math.cos(a) * l)} ${Math.round(Math.sin(a) * l)}`); }
    const fringe = `<g fill="none" stroke-linecap="round" stroke-width="2.4">${[...by].map(([c, d]) => `<path stroke="${c}" d="${d}"/>`).join("")}</g>`;
    return { svg: plate(w, h, res, fringe, pack(p.body)), study: img, count: p.count };
  },
  "moth-body"() {
    const [w, h, res] = [30, 100, 5];
    const img = sketch(w * res, h * res, (g) => {
      const r = rng(15);
      g.scale(res, res);
      g.lineCap = "round";
      const hair = (x, y, a, l, tone, wide = 0.5) => { g.strokeStyle = tone; g.lineWidth = wide; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a + 0.25) * l, y + Math.sin(a + 0.25) * l); g.stroke(); };
      for (const s of [-1, 1]) {
        const an = curve([15 + s * 1.6, 20], [15 + s * 3, 12], [15 + s * 7, 6], [15 + s * 12.500, 3], 26);
        an.forEach(([x, y], i) => { if (i) { const t = i / 25; const l = 3.6 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)); hair(x, y, -Math.PI / 2 + s * 0.2, l * 0.8, r.pick(["#5b4a78", "#8a6a4a"]), 0.35); hair(x, y, Math.PI / 2 - s * 0.5, l, r.pick(["#3a2f5c", "#6d5a86"]), 0.35); } });
        g.strokeStyle = "#2a2146"; g.lineWidth = 0.9; g.beginPath(); an.forEach((q, i) => g[i ? "lineTo" : "moveTo"](...q)); g.stroke();
        for (const [y, l] of [[36, 9], [43, 10]]) { g.lineWidth = 0.8; g.beginPath(); g.moveTo(15, y); g.quadraticCurveTo(15 + s * 8, y - 3, 15 + s * l * 1.1, y + 5); g.stroke(); }
      }
      const half = (y) => (y < 26 ? 4.4 * Math.sqrt(Math.max(0, 1 - ((y - 23) / 5) ** 2)) : y < 50 ? 7.6 * Math.sqrt(Math.max(0, 1 - ((y - 38) / 15) ** 2)) : 6.8 * Math.max(0, 1 - ((y - 48) / 50) ** 2.2));
      for (let pass = 0; pass < 3; pass++)
        for (let i = 0; i < 1500; i++) {
          const y = 17 + (i / 1500) * 79;
          const m = half(y) * [1, 0.95, 0.8][pass];
          const u = r.range(-1, 1);
          const x = 15 + u * m;
          const light = (-u * 0.6 + 0.4 + r.gauss() * 0.4) * (pass / 2);
          const band = y > 51 && Math.sin((y - 51) * 0.82) > 0.45;
          const ruff = y > 25 && y < 34;
          const tones = band ? ["#2a2148", "#3b2c4e", "#5a3d2c"] : ruff ? ["#a99cc0", "#e7dfd2", "#c6bcd2", "#8a7a9c"] : light > 0.45 ? ["#e8dfce", "#c9c0d8", "#a5aede"] : light > 0.1 ? ["#8c7a92", "#7f78ac", "#9a7a58"] : ["#3c3058", "#4c3a4a", "#2c2650"];
          hair(x, y, Math.PI / 2 + u * (pass ? 0.5 : 0.95), r.range(1.6, 3.8), r.pick(tones), r.range(0.3, 0.8));
        }
      for (const s of [-1, 1]) { g.fillStyle = "#0c0e2a"; g.beginPath(); g.ellipse(15 + s * 3.4, 21.500, 1.6, 2, 0, 0, 7); g.fill(); g.fillStyle = "#dfe4ff"; g.beginPath(); g.arc(15 + s * 3.4 - 0.5, 20.800, 0.5, 0, 7); g.fill(); }
      for (let i = 0; i < 40; i++) hair(15 + r.gauss() * 2.4, 93, Math.PI / 2 + r.gauss() * 0.5, r.range(2, 6), r.pick(["#8c7a92", "#d9cfc4", "#3c3058"]), 0.4);
    });
    const p = paint(img, {
      layers: [
        { w: 12, len: [2, 5], tol: 0, gap: 0.9, jitter: 9, bristles: 4 },
        { w: 4.5, len: [2, 7], tol: 50, gap: 1.1, jitter: 10, bristles: 1 },
        { w: 2.2, len: [3, 9], tol: 88, gap: 1.7, jitter: 9 },
      ],
      accents: ACCENT.bloom, accentRate: 0.12, accentMix: 0.3, sigma: 2, seed: 8, quant: 17,
    });
    return { svg: plate(w, h, res, pack(p.body)), study: img, count: p.count };
  },
};
