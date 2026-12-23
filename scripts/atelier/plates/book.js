import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { acanthus, ball, expose, field, grade, group, material, plate3, rod, sketch, surface, tube, volute } from "../studio.js";
import { easel, pulls, silhouette } from "./helpers/pulls.js";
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
/** A long line as the hand draws it: in pulls that overlap, never in one. */
function hold(pts, most) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = at[at.length - 1];
  if (long < most) return [pts];
  // seeded by the place, so a line breaks at the same points in both books
  const r = rng(Math.round(pts[0][0] * 97 + pts[0][1] * 31));
  const on = (l) => {
    let i = 0;
    while (i < pts.length - 2 && at[i + 1] < l) i++;
    const t = (l - at[i]) / (at[i + 1] - at[i] || 1);
    return [0, 1].map((c) => mix(pts[i][c], pts[i + 1][c], t));
  };
  const out = [];
  for (let from = 0; from < long - most * 0.15; ) {
    const to = Math.min(long, from + most * r.range(0.65, 1.15));
    const n = Math.max(2, Math.round((to - from) / 16));
    out.push(run(n + 1, (_i, t) => on(mix(from, to, t))));
    from = to - (to - from) * r.range(0.3, 0.45);
  }
  return out;
}
/** The brush rounds a corner, so where one is meant the hand lifts and starts again. */
function corners(pts) {
  const out = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    out[out.length - 1].push(pts[i]);
    if (i === pts.length - 1) break;
    const [a, b] = [pts[i - 1], pts[i + 1]];
    const turn = Math.atan2(b[1] - pts[i][1], b[0] - pts[i][0]) - Math.atan2(pts[i][1] - a[1], pts[i][0] - a[0]);
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 0.5) out.push([pts[i]]);
  }
  return out;
}
function pen() {
  const by = new Map();
  const api = {
    /** pts in flat page units; bent onto the sheet unless `raw`. */
    line(pts, w, tone, raw = false, square = false) {
      const key = `${tone}|${w}`;
      for (const part of (square ? corners(pts) : [pts]).flatMap((l) => hold(l, square ? 150 : 90))) {
        const p = part.map(([x, y]) => (raw ? [x, y] : pt(x, y))).map(([x, y]) => [Math.round(x * 4), Math.round(y * 4)]);
        let [px, py] = p[0];
        let d = `M${px} ${py}`;
        p.slice(1).forEach(([x, y], i) => {
          if (x === px && y === py) return;
          d += `${i ? (x - px < 0 ? "" : " ") : "l"}${x - px}${y - py < 0 ? "" : " "}${y - py}`;
          [px, py] = [x, y];
        });
        by.set(key, (by.get(key) ?? "") + d);
      }
    },
    svg: (res) => `<g data-brush="1" transform="scale(${res / 4})" fill="none" stroke-linecap="round" stroke-linejoin="round">${[...by].map(([k, d]) => { const [c, w] = k.split("|"); return `<path stroke="${c}" stroke-width="${Number(w) * 4 * NIB}" d="${d}"/>`; }).join("")}</g>`,
  };
  return api;
}
/** A brushed line is at full width only where it is pressed, so the nib is this much wider than the line it leaves. */
const NIB = 1.45;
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
      const [hair, fat] = [1.05, r.pick([1.4, 1.7, 1.7, 2])];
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
    p.line([...run(24, (_i, t) => [mix(a, c, t), b + 0.6 * tear(t * 14, o)]), ...run(8, (_i, t) => [c, mix(b, d, t)]), ...run(24, (_i, t) => [mix(c, a, t), d]), ...run(8, (_i, t) => [a, mix(d, b, t)])], w, tone, false, true);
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
/** Both edges of a blade, each pulled from the root to the tip. */
const outlined = (p, B, w, tone) => [B.edge.slice(0, 16), [...B.edge.slice(16).reverse()]].forEach((side) => p.line(side.filter((_, i) => i % 3 === 0), w, tone));
const cutBlade = (p, B, tone, n = 13, sides = [-1, 1]) => {
  outlined(p, B, 1.3, tone);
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
  S.main.forEach((b, i) => { outlined(p, b, 1, "#3a3a7c"); p.line(run(8, (_j, t) => b.at(t * 0.8, 0)), 0.7, "#3a3a7c"); for (const s of [-0.5, 0.5]) p.line(run(6, (_j, t) => b.at(0.1 + t * (i > 12 ? 0.4 : 0.55), s)), 0.5, "#4b4b90"); });
  S.small.forEach((b) => { outlined(p, b, 0.9, "#3a3a7c"); p.line([b.at(0, 0), b.at(0.6, 0)], 0.5, "#4b4b90"); });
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
/** Water colour on the plate, one loaded pull to a petal and a few to each half of a leaf. */
function leftWash(work, res) {
  const r = rng(6);
  const lay = (pts, tone, w) => work.lay(pts.map((q) => pt(...q).map((v) => v * res)), tone, w * res);
  const pull = (b, t0, t1, s, tone, w) => lay(run(4, (_i, t) => b.at(mix(t0, t1, t), s)), tone, w);
  S.leaves.forEach((b, i) => {
    const wide = Math.hypot(b.at(0.45, 1)[0] - b.at(0.45, -1)[0], b.at(0.45, 1)[1] - b.at(0.45, -1)[1]);
    const [body, light, dark] = i % 2 ? [["#83a3a9", "#7497a0", "#93b0ae"], "#bccdc8", ["#456b7a", "#3a586e"]] : [["#8494b4", "#7486ac", "#94a3bc"], "#bfc9da", ["#4f6092", "#434f80"]];
    for (const s of [-1, 1]) {
      pull(b, 0.05, 0.93, s * 0.46, r.pick(body), wide * 0.42);
      pull(b, 0.2, 0.86, s * 0.62, r.pick(body), wide * 0.26);
      pull(b, 0.12, r.range(0.6, 0.85), s * 0.24, s < 0 ? r.pick(dark) : r.pick(body), wide * 0.16);
      pull(b, r.range(0.25, 0.4), r.range(0.7, 0.9), s * r.range(0.6, 0.8), s > 0 ? light : r.pick(dark), wide * 0.08);
    }
  });
  const bloom = (list, [body, dark, light], w) => list.forEach((b) => {
    pull(b, 0.06, 1, 0, r.pick(body), w);
    pull(b, 0.1, r.range(0.5, 0.75), r.range(-0.4, 0.4), r.pick(dark), w * 0.34);
    if (r() < 0.7) pull(b, r.range(0.4, 0.5), 0.96, r.range(-0.5, 0.5), light, w * 0.16);
  });
  const violet = [["#7168b6", "#7f75c2", "#665ca9", "#8d82c8"], ["#453b8a", "#504697", "#3b3279"], "#b9b0de"];
  bloom(S.main.slice(0, 13), violet, 21);
  bloom(S.main.slice(13), violet, 16);
  bloom(S.small, violet, 11);
  bloom(S.bud, violet, 17);
  for (const [x, y, R, n] of [[386, 246, 15, 11], [480, 258, 7, 6]]) for (let i = 0; i < n; i++) { const [a, d] = [i * 2.4, R * 0.8 * Math.sqrt(i / n)]; const [u, v] = [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86]; lay([[u - R * 0.2, v - R * 0.12], [u + R * 0.24, v + R * 0.16]], r.pick(["#c8963c", "#b27f2e", "#e0b65a", "#8f6127"]), R * r.range(0.35, 0.6)); }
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

/** Lit windows of the city, for the brush to find again. */
let panes = [];
function cityWash(g) {
  panes = [];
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
  for (const { row, tone } of CITY) for (const b of row) { g.fillStyle = tone; trace(g, shapeOf(b)); g.fill(); if (r() < 0.8) for (let k = 0; k < 7; k++) { const [x, y] = [b.x + r.range(-0.36, 0.3) * b.w, b.base - r.range(4, b.h * 0.9)]; g.fillStyle = r.pick(["#f0c45c", "#e3a53e", "#f8e2a0"]); g.fillRect(...pt(x, y), 2.4, 3.6); panes.push([x, y]); } }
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
    p.line(s, [0.7, 1, 1.4][depth], ink, false, true);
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
  const scrap = { line(pts, w, _tone, raw, square) { const [x, y] = pts[0]; const hold = tear.fbm(x / 64 + 3, y / 36, 3) + 0.1 * tear(x / 5, y / 5); if (hold > 0.02) p.line(pts, Math.max(0.6, w * 0.75), hold > 0.3 ? "#8f8fae" : hold > 0.16 ? "#a9a8c0" : "#c0bccc", raw, square); } };
  cityInk(scrap);
  rightType(scrap);
}

/** Where the rubber went, for the brush to follow. */
let scraped = [];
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
  const kept = { line: (pts, w, _t) => { const [x, y] = pts[0]; const hold = tear.fbm(x / 70, y / 40, 3); if (hold < -0.05) return; g.globalAlpha = Math.min(0.24, 0.06 + hold * 0.4); g.strokeStyle = "#5c6390"; g.lineWidth = w; trace(g, pts); g.stroke(); } };
  cityInk(kept);
  rightType(kept);
  g.restore();
  scraped = [];
  // the scraping itself: bright raw fibre one way, grey crumbs in its lee
  for (let i = 0; i < 19; i++) {
    const [x, y] = [r.range(800, 1240), r.range(190, 720)];
    const a = -0.5 + r.gauss() * 0.35;
    const l = r.range(50, 130);
    const path = run(6, (_j, t) => pt(x + (t - 0.5) * l * Math.cos(a), y + (t - 0.5) * l * Math.sin(a) + 9 * Math.sin(t * 3.1)));
    scraped.push(path);
    dry(g, r, path, 30, 34, ["#fffdf6", "#faf4e6", "#f1e9da"], { alpha: [0.16, 0.62], w: [0.6, 3.4], len: [0.3, 0.9] });
    dry(g, r, path.map(([u, v]) => [u + 3, v + 13]), 10, 10, ["#a9a3b8", "#b8a78e", "#8f93b8"], { alpha: [0.1, 0.4], w: [0.5, 1.4], len: [0.1, 0.5] });
  }
}
function age(g) {
  const r = rng(88);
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
  img = rough(img, { seed: 17, k, wander: 0.9, local: 0.4, radius: 10, line: 1.6, ink: 0.8, tint: 0.12, blotch: 3 });
  return { res, img: resize(img, Math.round(W * res), Math.round(H * res)) };
}

// ── moth ──────────────────────────────────────────────────────────────────
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b, d, e] = [...poly[i], ...poly[j]]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const path = (...segs) => segs.flatMap((s) => curve(...s, 14));
const FORE = path([[100, 57], [88, 34], [56, 8], [20, 4]], [[20, 4], [10, 2], [3, 6], [4, 14]], [[4, 14], [6, 28], [14, 42], [28, 54]], [[28, 54], [50, 68], [80, 68], [100, 62]]);
const HIND = path([[99, 60], [76, 58], [48, 62], [36, 78]], [[36, 78], [30, 90], [36, 104], [50, 110]], [[50, 110], [68, 116], [84, 106], [92, 90]], [[92, 90], [97, 80], [100, 70], [99, 62]]);
const near = (poly, x, y) => { let d = 1e9; for (let i = 0; i < poly.length; i++) { const [a, b] = poly[i]; const e = Math.hypot(a - x, b - y); if (e < d) d = e; } return d; };

// ── the paint ─────────────────────────────────────────────────────────────
const ribbonAt = (y) => { const v = Math.max(0, Math.min(1, (y - 124) / 722)); return 706 + 46 * v ** 1.4 + 9 * Math.sin(v * 7.4); };
/** Splits a study into the sheets, with the ribbon lifted off them, and all that lies round and under them. */
function part(img, res, sides) {
  const { width: w, height: h } = img;
  const shape = (grow) => sketch(w, h, (g) => { g.scale(res, res); for (const side of sides) { g.beginPath(); outline(side).forEach((q, i) => g[i ? "lineTo" : "moveTo"](q[0], q[1])); g.fill(); g.lineWidth = Math.abs(grow) * 2; if (grow < 0) g.globalCompositeOperation = "destination-out"; if (grow) g.stroke(); g.globalCompositeOperation = "source-over"; } });
  const [on, deep] = [shape(0), shape(-16)];
  const [paper, rest] = [copy(img), copy(img)];
  for (let y = 0; y < h; y++) {
    const m = Math.round(ribbonAt(y / res) * res);
    const [a, b] = [m - 23, m + 23];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      paper.data[i + 3] = Math.min(img.data[i + 3], on.data[i + 3]);
      if (deep.data[i + 3] > 128) rest.data[i + 3] = 0;
      if (x > a && x < b) for (let c = 0; c < 3; c++) paper.data[i + c] = mix(img.data[(y * w + a) * 4 + c], img.data[(y * w + b) * 4 + c], (x - a) / (b - a));
    }
  }
  return { paper, rest };
}
const shuffled = (r, l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
/** Pulls of paint across the sheets, each riding the curl of its page. */
function sweep(e, res, sides, { w, across, along, long, keep = () => true, lean = 0.035, ...how }) {
  const { r } = e;
  const starts = [];
  for (const side of sides) for (let y = TOP + 3; y < FOOT; y += (w * across) / res) for (let x = 14 - along * r(); x < 622; x += along * r.range(0.7, 1.3)) starts.push([side, Math.max(8, x), y + r.gauss() * w * 0.4]);
  for (const [side, x, y] of shuffled(r, starts)) {
    if (!keep(SPINE + side * x, y)) continue;
    const l = r.range(...long);
    const way = r() < 0.3 ? -1 : 1;
    const from = way > 0 ? x : Math.min(616, x + l);
    const slope = r.gauss() * lean;
    const bow = r.gauss() * w * 0.25;
    const n = Math.max(3, Math.ceil(l / 26) + 1);
    const pts = run(n, (_i, t) => { const q = from + way * l * t; return q < 6 || q > 640 ? null : pt(SPINE + side * q, y + slope * l * t + bow * Math.sin(Math.PI * t)).map((v) => v * res); });
    const end = pts.indexOf(null);
    e.stroke(end < 0 ? pts : pts.slice(0, end), w, how);
  }
}
/** The well between the sheets: shade dragged out of the fold onto the page, the darkest last, then a few pulls down the thread. */
function fold(paper, res, sides, accents = ["#6a5cb0", "#8478c4", "#4c4694", "#9a8cc0"]) {
  const e = easel(paper, { seed: 37, quant: 6, accents, accentRate: 0.5, accentMix: 0.4 });
  const { r } = e;
  for (let d = 82; d > 0; d -= 10)
    for (const side of sides) for (const y of shuffled(r, run(Math.round((FOOT - TOP) / 12), (_i, t) => mix(TOP + 2, FOOT - 3, t) + r.gauss() * 8))) {
      const [from, l] = [Math.max(2, d - 4 + r.gauss() * (6 + d * 0.16)), r.range(32, 74) + d * r.range(0.1, 0.6)];
      const pts = run(4, (_i, t) => pt(SPINE + side * (from + l * t), y).map((v) => v * res));
      // now and then the light is dragged back into the shade, so the two close like fingers
      e.stroke(d > 20 && r() < 0.36 ? pts.reverse() : pts, r.range(12, 24), { turn: 1e3, streaks: 0.4, jitter: 8, gain: -3 });
    }
  for (let i = 0; i < 26 * sides.length; i++) {
    const [x, y, l] = [SPINE + sides[i % sides.length] * r() ** 1.5 * 26, r.range(TOP - 4, FOOT - 80), r.range(90, 260)];
    e.stroke(run(Math.ceil(l / 30) + 1, (_i, t) => pt(x, y + l * t).map((v) => v * res)), r.pick([4, 6, 9]), { turn: 90, jitter: 14 });
  }
  return e.work;
}
/** The silk marker, in long pulls that turn over with it. */
function ribbon(img, res) {
  const only = copy(img);
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) { const i = (y * img.width + x) * 4; const off = Math.abs(x / res - ribbonAt(y / res)); if (off > 13 || (y > 800 * res && img.data[i + 2] - img.data[i + 1] < 26)) only.data[i + 3] = 0; }
  const e = easel(only, { seed: 44, quant: 8, accents: [P.periwinkle, P.violet, P.blush], accentRate: 0.2, accentMix: 0.25, punch: 0.25 });
  for (const [w, n, long, tol] of [[15, 44, [70, 190], 0], [7, 60, [50, 170], 16], [3, 30, [40, 130], 24]])
    for (let i = 0; i < n; i++) {
      const [o, y, l] = [e.r.range(-8.5, 8.5), mix(118, 830, (i + e.r()) / n), e.r.range(...long)];
      e.stroke(run(Math.ceil(l / 18) + 1, (_i, t) => { const v = Math.min(846, y + l * t); return [ribbonAt(v) + o, v].map((q) => q * res); }), w, { turn: 120, tol, jitter: 14, spill: 2, streaks: w > 10 ? 1 : 0 });
    }
  return e.work;
}
/** Raw fibre where the page was rubbed: a hard dry brush, light one way and grey in its lee. */
function scrape(work, res) {
  const r = rng(71);
  for (const path of scraped) for (let k = 0; k < 7; k++) {
    const lee = k > 5;
    const [o, from] = [lee ? 15 + r.gauss() * 3 : r.range(-13, 13), Math.floor(r() * 2.6)];
    work.lay(path.slice(from, from + 3 + Math.floor(r() * 2)).map(([x, y]) => [(x + o * 0.35) * res, (y + o) * res]), r.pick(lee ? ["#a9a3b8", "#b0a49a", "#9a9cba"] : ["#fffdf6", "#faf4e6", "#f6efe2"]), r.range(2, lee ? 4 : 8));
  }
}
const RINGS = [[1204, 640, 62, "#845334", 40], [1130, 690, 26, "#6f4632", 26]];

/** The cut edge of each sheet, in thin pulls that turn with it. */
function rims(e, res, sides) {
  const { r } = e;
  for (const side of sides) for (const inset of [5, 2.5]) {
    const edge = outline(side).slice(0, 180).map((q) => [q[0], q[1]]);
    for (let i = 0; i < 176; ) {
      const n = Math.floor(r.range(7, 20));
      const mid = [SPINE + side * 310, 440];
      const line = edge.slice(i, i + n).filter((_, k) => k % 2 === 0).map(([x, y]) => [(x + (Math.abs(x - mid[0]) > 290 ? Math.sign(mid[0] - x) * inset : 0)) * res, (y + (Math.abs(y - lift(x) - mid[1]) > 290 ? Math.sign(mid[1] - y + lift(x)) * inset : 0)) * res]);
      if (line.length > 2) e.stroke(r() < 0.3 ? line.reverse() : line, r.range(4, 8), { turn: 110, jitter: 12, spill: 1 });
      i += Math.ceil(n * 0.66);
    }
  }
}
/** Tea: thin washes dragged round the foot of a cup, nowhere quite closed. */
function tea(res, list) {
  const r = rng(61);
  const out = [];
  for (const [x, y, R, tone, n] of list)
    for (let i = 0; i < n; i++) {
      const [a, s] = [r() * TAU, r.range(0.7, 2.3)];
      const [k, w] = [R + r.gauss() * R * 0.045, r.range(1.5, i % 3 ? R * 0.07 : R * 0.15) * res];
      const c = Math.cos(0.2);
      const q = Math.sin(0.2);
      const pts = run(Math.ceil(s * 4) + 2, (_i, t) => { const [u, v] = [Math.cos(a + s * t) * k, Math.sin(a + s * t) * k * 0.86]; return [x + u * c - v * q, y + lift(x) + u * q + v * c].map((m) => Math.round(m * res)); });
      out.push(`<path stroke="${tone}" stroke-opacity="${r.range(0.08, 0.24).toFixed(2)}" stroke-width="${Math.round(w)}" d="M${pts[0].join(" ")}l${pts.slice(1).map((p, j) => `${p[0] - pts[j][0]} ${p[1] - pts[j][1]}`).join(" ")}"/>`);
    }
  return `<g data-brush="1" fill="none" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g>`;
}
/** What of a study lies where `keep(u, v)` says, in plate units. */
function only(img, keep) {
  const [out, res] = [copy(img), img.width / W];
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (!keep(x / res, y / res)) out.data[(y * img.width + x) * 4 + 3] = 0;
  return out;
}
/** Tooling on the boards: ruled gold in broken pulls, and a loaded dab with its shadow and its light for every stud. */
function gild(res) {
  const r = rng(83);
  const work = pulls();
  const lay = (pts, tone, w) => work.lay(pts.map((q) => q.map((v) => v * res)), tone, w * res);
  const low = (x) => 838 + (12 * Math.abs(x - 700)) / 670;
  const rule = (at, from, to, w) => { for (let s = from; s < to; ) { const l = r.range(40, 130); if (r() < 0.86) lay(run(4, (_i, t) => at(Math.min(to, s + l * t), r.gauss() * 0.4)), r.pick(["#9c6d2a", "#c28f3a", "#7a5426", "#d9b163"]), w * r.range(0.7, 1.4)); s += l * r.range(0.7, 0.95); } };
  for (const x of [36, 53, 1347, 1364]) rule((y, o) => [x + o, y], 244, 736, 2.4);
  for (const k of [7, 18]) rule((x, o) => [x, low(x) - k + o], 140, 1260, 2.6);
  const stud = (x, y, q) => {
    lay([[x + q * 0.7, y - q * 0.1], [x + q * 0.1, y + q * 1]], "#0c0f2c", q * 1.7);
    lay([[x - q * 0.5, y - q * 0.5], [x + q * 0.6, y + q * 0.5]], r.pick(["#b57f2c", "#c8922e", "#a26f31"]), q * r.range(1.5, 2));
    lay([[x - q * 0.7, y - q * 0.1], [x + q * 0.1, y - q * 0.6]], r.pick(["#f6e6b4", "#e9cc84"]), q * 0.7);
  };
  for (const x of [44, 1356]) for (let y = 252; y < 730; y += 22) stud(x + r.gauss(), y + r.range(-2, 2), 3 * r.range(0.85, 1.2));
  for (let i = 0; i < 60; i++) {
    const x = mix(146, 1254, i / 59);
    const y = low(x) - 12;
    if (i % 2) stud(x, y, 2 * r.range(0.9, 1.2));
    else for (const k of [-1, 1]) lay([[x - k, y + r.gauss() * 0.5], [x + k * 4, y - 2.5], [x + k * 8, y + 0.5]], r.pick(["#c28f3a", "#d9b163", "#a26f31"]), r.range(2.4, 3.6));
  }
  return work.svg();
}
/** Lit windows, a touch each. */
function lamps(res) {
  const r = rng(91);
  const work = pulls();
  for (const [x, y] of panes) { const [u, v] = pt(x + 1.2, y); work.lay([[u * res, v * res], [(u + r.gauss() * 0.5) * res, (v + r.range(2.6, 4.4)) * res]], r.pick(["#f0c45c", "#e3a53e", "#f8e2a0"]), r.range(2.6, 4.2)); }
  return work.svg();
}
const leafBed = (sides, res, tone) => `<path fill="${tone}" d="${sides.map((s) => `M${outline(s).map((q) => `${(q[0] * res).toFixed(1)} ${(q[1] * res).toFixed(1)}`).join("L")}Z`).join("")}"/>`;
const bed = (img, tone) => `<path fill="${tone}" d="${silhouette(img, 1.1).map((l) => `M${l.map((p) => p.join(" ")).join("L")}Z`).join("")}"/>`;

export default {
  book() {
    const { res, img } = pages(false);
    const sides = [-1, 1];
    const { paper, rest } = part(img, res, sides);
    const under = (x, y) => y / res - lift(x / res) > FOOT - 6 && x > 84 * res && x < 1316 * res && y < 812 * res;
    const p = paint(rest, {
      brush: true,
      layers: [
        { w: 26, len: [4, 11], tol: 0, gap: 0.64, jitter: 11, bristles: 4 },
        { w: 12, len: [4, 12], tol: 50, gap: 0.95, jitter: 12, bristles: 2 },
        { w: 6, len: [4, 14], tol: 88, gap: 1.3, jitter: 12, bristles: 1 },
        { w: 3, len: [5, 16], tol: 130, gap: 2.1, jitter: 9, bristles: 1 },
      ],
      accents: ACCENT.stone, accentRate: 0.16, accentMix: 0.26, sigma: 4, seed: 21, quant: 15, edge: 0.5,
      detail: (x, y) => (under(x, y) ? 2.8 : (x < 150 * res || x > 1250 * res) && (y < 240 * res || y > 730 * res) ? 0.75 : 1.7),
      flow: (x, y) => { const [u, v] = [x / res, y / res]; const f = v - lift(u); if (f > FOOT - 6 && u > 84 && u < 1316 && v < 812) { const k = Math.min(1, (f - FOOT) / 60); return Math.atan2((lift(u + 2) - lift(u - 2)) * (1 - k), 4); } return u < 60 || u > 1340 ? Math.PI / 2 : null; }, flowWeight: 1.2,
    });
    const e = easel(paper, { seed: 31, quant: 6, accents: [P.blush, P.blush, "#e8dccb", P.periwinkle, P.chalk], accentRate: 0.36, accentMix: 0.26, punch: 0.08 });
    const open = (x) => Math.abs(x - SPINE) > 90;
    sweep(e, res, sides, { w: 46, across: 0.55, along: 120, long: [150, 360], streaks: 3.4, jitter: 5, turn: 60, gain: 5 });
    sweep(e, res, sides, { w: 24, across: 0.8, along: 74, long: [90, 260], streaks: 2, jitter: 6, turn: 46, tol: 18, gain: 6, keep: open });
    sweep(e, res, sides, { w: 11, across: 1.1, along: 60, long: [60, 200], streaks: 0.6, jitter: 7, turn: 44, tol: 34, gain: 6, keep: open });
    rims(e, res, sides);
    leftWash(e.work, res);
    scrape(e.work, res);
    const well = fold(paper, res, sides);
    const silk = ribbon(img, res);
    const ink = pen();
    leftInk(ink);
    ghosts(ink);
    leaves(ink);
    return { svg: plate(W, H, res, bed(img, "#a3969c"), bed(only(img, (u, v) => u < 84 || u > 1316 || v > 812 || ((u < 230 || u > 1170) && v < 190)), "#1b2354"), pack(p.body), gild(res), leafBed(sides, res, "#cfc8ca"), bed(only(paper, (u) => Math.abs(u - SPINE) < 13), "#3f3b70"), e.work.svg(), well.svg(), tea(res, [...RINGS, [196, 640, 50, "#8d7a9e", 24]]), silk.svg(), ink.svg(res)), study: img, count: p.count + e.work.count + silk.count };
  },
  "book-ink"() {
    const { res, img } = pages(true);
    const { paper } = part(img, res, [1]);
    const silk = ribbon(img, res);
    const e = easel(paper, { seed: 32, quant: 6, accents: [P.ochre, P.violet, P.blush, P.straw], accentRate: 0.18, accentMix: 0.2, punch: 0.05 });
    const open = (x) => x - SPINE > 90;
    // nothing is laid where the picture will cover it
    const bare = (x, y) => x < CX0 + 8 || x > CX1 - 8 || y < CY0 + 8 || y > CY1 - 8;
    sweep(e, res, [1], { w: 46, across: 0.55, along: 120, long: [150, 360], streaks: 3, jitter: 6, turn: 60, keep: bare });
    sweep(e, res, [1], { w: 24, across: 0.85, along: 78, long: [90, 260], streaks: 1.6, jitter: 7, turn: 46, tol: 24, keep: (x, y) => open(x) && bare(x, y) });
    sweep(e, res, [1], { w: 11, across: 1.3, along: 66, long: [60, 200], streaks: 0.5, jitter: 7, turn: 44, tol: 42, keep: (x, y) => open(x) && bare(x, y) });
    rims(e, res, [1]);
    const well = fold(paper, res, [1], ["#6d4a5e", "#8a6a86", "#5a4470", "#a8845a"]);
    // the picture has its own weather, and is painted for itself
    const view = only(img, (u, v) => u > CX0 - 1 && u < CX1 + 1 && v - lift(u) > CY0 - 1 && v - lift(u) < CY1 + 1);
    const p = paint(view, {
      brush: true,
      layers: [
        { w: 22, len: [4, 10], tol: 0, gap: 0.6, jitter: 9, bristles: 4 },
        { w: 11, len: [4, 11], tol: 44, gap: 0.9, jitter: 10, bristles: 2 },
        { w: 5, len: [4, 12], tol: 86, gap: 1.35, jitter: 10, bristles: 1 },
        { w: 2.5, len: [4, 12], tol: 150, gap: 2.4, jitter: 6, bristles: 1 },
      ],
      accents: [P.ochre, P.violet, P.blush, P.cobalt, P.straw], accentRate: 0.16, accentMix: 0.24, sigma: 4, seed: 22, quant: 15, edge: 0.3,
    });
    const ink = pen();
    cityInk(ink);
    rightType(ink);
    return { svg: plate(W, H, res, leafBed([1], res, "#c9a468"), bed(only(paper, (u) => u - SPINE < 13), "#33264a"), e.work.svg(), well.svg(), tea(res, RINGS), silk.svg(), bed(view, "#24306e"), pack(p.body), lamps(res), ink.svg(res)), study: img, count: p.count + e.work.count + silk.count };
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
      brush: true, hand: 0.92,
      layers: [
        { w: 24, len: [4, 8], tol: 0, gap: 0.7, jitter: 12, bristles: 2 },
        { w: 11, len: [4, 11], tol: 70, gap: 1.05, jitter: 14, bristles: 1 },
        { w: 6, len: [5, 12], tol: 140, gap: 1.9, jitter: 13, bristles: 1 },
      ],
      accents: ACCENT.bloom, accentRate: 0.16, accentMix: 0.3, sigma: 4, seed: 4, quant: 15, edge: 0.24, specks: 50, speckTones: [P.chalk, P.umber, P.midnight],
      flow: (x, y) => Math.atan2(60 - y / res, 100 - x / res), flowWeight: 1.6,
    });
    const r = rng(6);
    const [scales, marks] = [pulls(), pulls()];
    const px = (pts) => pts.map((q) => q.map((v) => v * res));
    // loose scales along the outer edges, flicked off the wing
    for (const [poly, from, to] of [[FORE, 13, 44], [HIND, 10, 44]]) for (let i = 0; i < 76; i++) { const [x, y] = poly[Math.floor(r.range(from, to))]; const a = Math.atan2(y - 60, x - 100) + r.gauss() * 0.4; const l = r.range(3.2, 5.6); const [u, v] = [x + r.gauss() - Math.cos(a), y + r.gauss() - Math.sin(a)]; scales.lay(px([[u, v], [u + Math.cos(a) * l, v + Math.sin(a) * l]]), r.pick(["#ddd8e8", "#eee8da", "#776f9c", "#4b4270", "#a08468"]), r.range(3, 5.5)); }
    // veins and the long scales between them, each one pull from the root to the edge
    for (const [poly, eye, step] of [[FORE, eyes[0], 1 / 12], [HIND, eyes[1], 1 / 8]]) {
      const ray = (a, from, bend) => {
        const at = (d) => { const b = a + bend * (d / 90) ** 2; return [100 - Math.cos(b) * d, 60 - Math.sin(b) * d]; };
        let d = from;
        while (d < 120 && inside(poly, ...at(d + 3)) && Math.hypot(at(d)[0] - eye.x, at(d)[1] - eye.y) > eye.r * 1.24) d += 2;
        return d - from < 12 ? null : px(run(5, (_i, t) => at(mix(from, d, t))));
      };
      for (let k = -14; k < 15; k++) {
        const vein = ray(k * step, r.range(9, 16), r.gauss() * 0.05);
        if (vein) marks.lay(vein, r.pick(["#4f4a7e", "#5d578c", "#433c6c", "#6a659c"]), r.range(3, 5.5));
        for (let i = 0; i < 2; i++) { const scale = ray((k + r()) * step, r.range(14, 62), r.gauss() * 0.08); if (scale) marks.lay(scale.slice(0, r.pick([3, 4, 5])), r.pick(["#f0ebe0", "#cfcbe6", "#a9b0e4", "#6a6aa8", "#b9a08c"]), r.range(2.5, 5.5)); }
      }
    }
    // eyes: rings turned with the wrist, a loaded pupil, one light
    for (const { x, y, r: R } of eyes) {
      const ring = (k, tone, w, n, s = 2.6) => { const from = r() * TAU; for (let i = 0; i < n; i++) { const a = from + (i / n) * TAU; marks.lay(px(run(6, (_i, t) => [x + (Math.cos(a + s * t) * R * k) / 1.05, y + Math.sin(a + s * t) * R * k])), Array.isArray(tone) ? r.pick(tone) : tone, w * R * res * r.range(0.9, 1.15)); } };
      ring(1.12, ["#e2dae0", "#cfc8dc", "#ece4d6"], 0.13, 3, 2.2);
      ring(0.6, "#2a2c66", 0.5, 4);
      ring(0.93, ["#1e1c44", "#262250"], 0.24, 4);
      ring(0.73, ["#c8922e", "#b27a26", "#dcae52"], 0.24, 4);
      ring(0.77, "#efcf86", 0.07, 2, 1.3);
      ring(0.52, ["#5b6cd4", "#4656b8", "#7f8ee6"], 0.17, 3);
      marks.lay(px([[x - R * 0.22, y - R * 0.16], [x + R * 0.2, y + R * 0.18]]), "#151a48", R * 0.74 * res);
      marks.lay(px([[x - R * 0.16, y - R * 0.12], [x + R * 0.1, y + R * 0.02]]), "#f8f3e4", R * 0.3 * res);
    }
    return { svg: plate(w, h, res, scales.svg(), bed(img, "#a9a3c6"), pack(p.body), marks.svg()), study: img, count: p.count + marks.count + scales.count };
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
    const half = (y) => (y < 26 ? 4.4 * Math.sqrt(Math.max(0, 1 - ((y - 23) / 5) ** 2)) : y < 50 ? 7.6 * Math.sqrt(Math.max(0, 1 - ((y - 38) / 15) ** 2)) : 6.8 * Math.max(0, 1 - ((y - 48) / 50) ** 2.2));
    // feelers and legs are too fine for the painter: they are drawn with the point of the brush
    for (let y = 0; y < h * res; y++) for (let x = 0; x < w * res; x++) if (y < 17.500 * res || Math.abs(x / res - 15) > half(y / res) + (y < 60 * res ? 1.6 : 3.4)) img.data[(y * w * res + x) * 4 + 3] = 0;
    const p = paint(img, {
      brush: true, hand: 0.2,
      layers: [
        { w: 13, len: [3, 6], tol: 0, gap: 0.7, jitter: 10, bristles: 2 },
        { w: 6, len: [3, 8], tol: 84, gap: 1.1, jitter: 13, bristles: 1 },
        { w: 3, len: [4, 9], tol: 165, gap: 2.4, jitter: 10, bristles: 1 },
      ],
      accents: ACCENT.bloom, accentRate: 0.14, accentMix: 0.3, sigma: 2, seed: 8, quant: 15, edge: 0.32,
    });
    const r = rng(23);
    const [limbs, fur] = [pulls(), pulls()];
    const px = (pts) => pts.map((q) => q.map((v) => v * res));
    for (const s of [-1, 1]) {
      const an = curve([15 + s * 1.6, 20], [15 + s * 3, 12], [15 + s * 7, 6], [15 + s * 12.500, 3], 16);
      an.forEach(([x, y], i) => {
        if (i < 2) return;
        const l = 3.4 * Math.sin(Math.PI * Math.min(1, (i / 15) * 0.88 + 0.1));
        for (const [a, k] of [[-Math.PI / 2 + s * 0.15, 0.8], [Math.PI / 2 - s * 0.55, 1]]) limbs.lay(px([[x, y], [x + Math.cos(a) * l * k * 0.6, y + Math.sin(a) * l * k * 0.6], [x + Math.cos(a + s * 0.25) * l * k, y + Math.sin(a + s * 0.25) * l * k]]), r.pick(["#5b4a78", "#3a2f5c", "#6d5a86", "#8a6a4a"]), r.range(2.6, 3.8));
      });
      limbs.lay(px(an.filter((_, i) => i % 3 === 0)), "#2a2146", 4.5);
      for (const [y, l] of [[36, 9], [43, 10]]) limbs.lay(px([[15 + s * 5, y - 1], [15 + s * 8, y - 0.2], [15 + s * l * 1.1, y + 5]]), "#2a2146", 6);
    }
    // down on the shoulders, the rings of the tail, and the two eyes
    for (let i = 0; i < 28; i++) { const y = r.range(23, 40); const u = r.range(-0.85, 0.85); const x = 15 + u * half(y); const l = r.range(4, 9); fur.lay(px([[x, y], [x + u * l * 0.2, y + l * 0.5], [x + u * l * 0.3, y + l]]), r.pick(u < 0.2 ? ["#efe7da", "#d9d2e4", "#c6bcd2", "#a99cc0"] : ["#a99cc0", "#8a7a9c", "#5a4a74", "#c6bcd2"]), r.range(3, 6)); }
    for (let y = 53; y < 90; y += 7.6) for (let i = 0; i < 2; i++) { const m = half(y) * 0.86; const v = y + i * 1.3 + r.gauss() * 0.4; fur.lay(px([[15 - m, v], [15, v + 1.6], [15 + m * r.range(0.7, 1), v + 0.2]]), r.pick(["#2a2148", "#3b2c4e", "#4a3040"]), r.range(5, 8)); }
    for (let i = 0; i < 11; i++) { const [u, l] = [r.gauss(), r.range(6, 12)]; const y = r.range(84, 89); fur.lay(px([[15 + u * 1.6, y], [15 + u * 2.2, y + l * 0.5], [15 + u * 4, Math.min(98, y + l)]]), r.pick(["#8c7a92", "#d9cfc4", "#3c3058", "#a99cc0", "#5a4a74"]), r.range(4, 7.5)); }
    for (const s of [-1, 1]) { fur.lay(px([[15 + s * 3.4, 20.400], [15 + s * 3.7, 22.500]]), "#0c0e2a", 15); fur.lay(px([[15 + s * 3.4 - 0.7, 20.700], [15 + s * 3.4, 20.500]]), "#dfe4ff", 4.5); }
    return { svg: plate(w, h, res, limbs.svg(), bed(img, "#7d7098"), pack(p.body), fur.svg()), study: img, count: p.count + limbs.count + fur.count };
  },
};
