import { ACCENT, P, plate } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { ball, box, group, lathe, lathe3z, plate3, ring, rod, surface, tube, volute } from "../studio.js";
import { corner, lace, lapis, ochre } from "./window-panels.js";
import { easel, edges, silhouette } from "./helpers/pulls.js";
import { arcOf, blade, clamp, graved, ground, hoop, HOOPS, marks, metal, smooth, stuff, sweep, TAU, thrift } from "./window-kit.js";

/** Few bristles, long strokes: these plates are on the first screen. */
const fine = (k = 1, t = 1) => [
  { w: 13 * k, len: [2, 5], tol: 0, gap: 0.95, jitter: 10, bristles: 1 },
  { w: 6 * k, len: [2, 7], tol: 64 * t, gap: 1.1, jitter: 9, bristles: 1 },
  { w: 2.8 * k, len: [2, 9], tol: 150 * t, gap: 2, jitter: 6 },
];
const finish = (w, h, res, img, over = {}, top = "", below = "") => {
  const p = paint(img, { layers: fine(1, w === 400 ? 1.15 : 1), accents: ACCENT.metal, accentRate: 0.12, accentMix: 0.35, sigma: 3, seed: 7, quant: 17, specks: 300, speckTones: [P.bone, P.ochre, P.void], ...over });
  return { svg: plate(w, h, res, below, ground(img, "#10163c"), thrift(p.body), top), study: img, count: p.count };
};
const polar = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

// ── window frame ──────────────────────────────────────────────────────────
// The opening: x 120–600, y 140–1000, head radius 240 about (360, 380).
const [MX, CY, R0, FOOT] = [360, 380, 240, 1000];
const SIDE = FOOT - CY;
const HEAD = Math.PI * R0;
/** s runs up the left jamb, over the head and down the right; d is outward. */
const jamb = (s, d) => {
  if (s < SIDE) return [MX - R0 - d, FOOT - s];
  if (s > SIDE + HEAD) return [MX + R0 + d, CY + (s - SIDE - HEAD)];
  return polar(MX, CY, R0 + d, Math.PI + (s - SIDE) / R0);
};
const inside = (x, y) => (y < CY ? Math.hypot(x - MX, y - CY) < R0 : y < FOOT && Math.abs(x - MX) < R0);

function mouldings() {
  const n = noise2(31);
  const bump = (v) => Math.sqrt(Math.max(0, 1 - v * v));
  const relief = (s, d) => {
    let z;
    if (d < 7) z = 14 + 7 * bump((d - 3.5) / 3.5) + 0.9 * Math.sin(s * 0.9 + d * 1.1);
    else if (d < 10) z = 10;
    else if (d < 18.5) {
      const k = ((s % 11.5) + 11.5) % 11.5;
      const e = Math.hypot((k - 4) / 4, (d - 14.2) / 4);
      const reel = Math.abs(k - 9.6) < 1.1 ? 4 * bump((d - 14.2) / 4) : 0;
      z = 6 + Math.max(9 * bump(e), reel);
    } else if (d < 21.5) z = 17 + bump((d - 20) / 1.5);
    else if (d < 41) z = 5 + 9 * ((d - 31) / 10) ** 2 + 0.7 * Math.sin(s * 1.9) * Math.sin(d * 1.7);
    else if (d < 45) z = 17 + 3 * bump((d - 43) / 2) + 1.4 * Math.sin(s * 0.75 + d);
    else {
      const k = (((s % 17) + 17) % 17) - 8.5;
      const e = Math.hypot(k / 5, (d - 50) / 5.6);
      const shell = Math.hypot(k / 7.4, (d - 49.4) / 7);
      const dart = Math.abs(k) > 7.5 ? 5 * (1 - (d - 45) / 13) : 0;
      z = 14 - 0.5 * (d - 45) + Math.max(8 * bump(e), shell > 0.86 && shell < 1.04 ? 5 : 0, dart);
    }
    if (d > 55) z -= (d - 55) * 9;
    const chip = Math.max(0, n.fbm(s / 14, d / 11, 3) - 0.36) * 26;
    return z + 0.8 * n.fbm(s / 20, d / 9, 3) - chip;
  };
  return sweep(jamb, relief, [0, SIDE * 2 + HEAD], [0, 57.5], 2900, 150, stuff("silver"));
}

/** Leaves climbing the hollow of the head from both sides, meeting under the jewel. */
function garland() {
  const kids = [];
  const r = rng(12);
  const [silver, gold] = [stuff("silver"), stuff("gold")];
  const half = HEAD / 2;
  const count = 7;
  for (const side of [0, 1])
    for (let i = count - 1; i >= 0; i--) {
      const at = (v, d) => jamb(SIDE + (side ? HEAD - v : v), d);
      const s0 = (i / count) * half + r.gauss() * 1.5 - 3;
      const l = (half / count) * 1.24;
      kids.push(blade(at(s0, 31), at(s0 + l, 31 + r.gauss() * 1.5), 31, silver, { z: 7, roll: 0.42, lobes: 4, cut: 0.55 }));
      for (const d of [21.5, 40.5]) kids.push(ball(...at(s0 + 3, d), r.range(2.6, 3.4), gold, 13), ball(...at(s0 + 9, d + (d > 30 ? 0.6 : -0.6)), 1.8, gold, 13));
    }
  return kids;
}

function colonette(x, seed) {
  const n = noise2(seed);
  const [silver, gold] = [stuff("silver"), stuff("gold")];
  const [top, foot] = [446, 938];
  const shaft = surface((u, v) => {
    const y = top + (foot - top) * u;
    const a = v * TAU;
    const twist = y > 640 && y < 760 ? 0 : (y * 0.052);
    const mid = y > 640 && y < 760;
    const lobes = mid ? 0.8 * Math.abs(Math.sin(a * 6 + Math.sin(y / 9) * 1.4)) : 2.6 * Math.abs(Math.sin(a * 2.5 + twist)) ** 0.7;
    const q = 8.6 + 1.6 * Math.sin(u * Math.PI) + lobes + 0.4 * n.fbm(y / 14, a, 2);
    return [x + Math.cos(a) * q, y, 12 + Math.sin(a) * q];
  }, 900, 72, silver);
  const collar = (y) => lathe(x, [[8, y - 9], [13, y - 7], [14.5, y - 4], [11, y - 2], [15.5, y + 1], [11, y + 4], [13.5, y + 7], [8, y + 9]], gold, { z: 12 });
  const leaves = (y, len, w, count, out) => Array.from({ length: count }, (_, i) => {
    const a = Math.PI * (0.02 + (0.96 * i) / (count - 1));
    return blade([x + Math.cos(a) * 9, y, 0], [x + Math.cos(a) * out, y - len, 0], w, silver, { z: 12 + Math.sin(a) * 13, roll: 0.45, lobes: 4 });
  });
  return group(
    shaft, collar(640), collar(760), collar(top + 2), collar(foot - 2),
    lathe(x, [[10, 392], [13, 398], [11, 420], [9, 444]], silver, { z: 12 }),
    leaves(442, 26, 15, 6, 19), leaves(424, 30, 14, 5, 22),
    [-1, 1].map((s) => volute(x + s * 15, 396, 8, s > 0 ? Math.PI : 0, s, silver, { z: 26, w: 2.6 })),
    box(x - 24, 374, 48, 6, 44, silver, 12), box(x - 21, 380, 42, 5, 38, gold, 12), ball(x, 390, 5.5, gold, 32),
    lathe(x, [[9, 940], [15, 945], [17, 952], [13, 958], [12, 964], [19, 970], [21, 977], [18, 983]], silver, { z: 12 }),
    Array.from({ length: 5 }, (_, i) => { const a = Math.PI * (0.1 + i * 0.2); return blade([x + Math.cos(a) * 10, 922], [x + Math.cos(a) * 17, 950], 12, silver, { z: 14 + Math.sin(a) * 11, roll: 0.25 }); }),
    box(x - 24, 982, 48, 18, 46, silver, 10, 2), ring(x, 991, 5, 1.4, gold, 34), ball(x, 991, 2.6, silver, 34),
    Array.from({ length: 9 }, (_, i) => ball(x - 18 + i * 4.5, 976, 1.9, gold, 32)),
  );
}

/** Husks strung down the outer edge, each a little different. */
function husks(x, seed) {
  const r = rng(seed);
  const s = x < MX ? -1 : 1;
  const kids = [box(s < 0 ? x - 8 : x - 14, 400, 22, 602, 12, stuff("silver"), -10)];
  let y = 408;
  while (y < 968) {
    const l = r.range(22, 30) * (1 - 0.28 * smooth(420, 960, y));
    kids.push(
      blade([x, y], [x + r.gauss(), y + l], l * 0.5, stuff("silver"), { z: 0, roll: 0.2, lobes: 3 }),
      blade([x - 1, y + 3], [x - 7, y + l * 0.72], l * 0.32, stuff("silver"), { z: -1, roll: 0.3, lobes: 2 }),
      blade([x + 1, y + 3], [x + 7, y + l * 0.72], l * 0.32, stuff("silver"), { z: -1, roll: 0.3, lobes: 2 }),
      ball(x, y + l + 2.5, 2.8, stuff("gold"), 6),
    );
    y += l + 6;
  }
  kids.push(volute(x + s * 5, 392, 15, s > 0 ? Math.PI * 0.9 : 0.3, s, stuff("silver"), { z: 6, w: 4.500 }), blade([x, 388], [x + s * 15, 352], 20, stuff("silver"), { z: 6 }));
  return kids;
}

function crest() {
  const [silver, gold] = [stuff("silver"), stuff("gold")];
  const kids = [];
  const leaf = (a, b, w0, o = {}) => kids.push(blade(a, b, w0, silver, { z: 20, roll: 0.32, ...o }));
  // fan of eleven blades behind the jewel
  for (let i = -5; i <= 5; i++) {
    const a = -Math.PI / 2 + i * 0.255;
    const l = 82 - Math.abs(i) * 5.5;
    leaf(polar(MX, 84, 18, a), polar(MX, 84, l, a), 31 - Math.abs(i), { z: 14 - Math.abs(i) * 1.5, lobes: 3, cut: 0.3 });
    if (i < 5) kids.push(ball(...polar(MX, 84, l - 6, a + 0.127), 3.4, gold, 20));
  }
  for (const s of [-1, 1]) {
    const X = (x) => MX + s * x;
    // great S-scroll shouldering the arch
    const a0 = s > 0 ? -Math.PI / 2 : -Math.PI / 2;
    const S = [[22, 118], [48, 120], [74, 104], [90, 78], [112, 62], [136, 66], [147, 86], [138, 104], [121, 105], [114, 93], [121, 85]].map(([x, y], i) => [X(x), y, 26 + i * 0.6]);
    kids.push(tube(S, (t) => 9 - 5.4 * t, silver, { seg: 160 }), ball(X(121), 87, 5, gold, 34));
    kids.push(tube(S.map(([x, y, z]) => [x, y - 0.5, z + 6]), (t) => 2.1 - 1.2 * t, gold, { seg: 160, sides: 6 }));
    const S2 = [[136, 118], [160, 116], [182, 128], [198, 150], [214, 158], [226, 148], [222, 136], [212, 138]].map(([x, y]) => [X(x), y, 22]);
    kids.push(tube(S2, (t) => 6.6 - 3.8 * t, silver, { seg: 120 }), ball(X(215), 143, 3.8, gold, 27));
    leaf([X(40), 122], [X(86), 74], 28, { z: 27 });
    leaf([X(84), 92], [X(74), 36], 27, { z: 24 });
    leaf([X(62), 108], [X(118), 122], 24, { z: 24 });
    leaf([X(52), 100], [X(56), 52], 22, { z: 18 });
    leaf([X(100), 66], [X(114), 24], 25, { z: 24 });
    leaf([X(126), 64], [X(162), 42], 23, { z: 24 });
    leaf([X(146), 92], [X(182), 98], 23, { z: 25 });
    leaf([X(120), 110], [X(156), 138], 19, { z: 26 });
    leaf([X(176), 126], [X(196), 108], 16, { z: 22 });
    leaf([X(206), 160], [X(236), 178], 17, { z: 22 });
    // crockets climbing the back of the head
    for (let i = 0; i < 5; i++) {
      const a = (s > 0 ? 0 : Math.PI) - s * (0.12 + i * 0.13);
      const [p, q] = [polar(MX, CY, 292, a), polar(MX, CY, 322 + i * 2 + (i * 7 + s) % 3, a - s * 0.085)];
      kids.push(blade(p, q, 25, silver, { z: 10, roll: 0.5, lobes: 3 }), ball(...polar(MX, CY, 299, a + s * 0.035), 3.2, gold, 14));
    }
  }
  // jewel and its beaded seat
  kids.push(
    surface((u, v) => { const [a, q] = [u * TAU, v]; return [MX + Math.cos(a) * 19 * q, 100 + Math.sin(a) * 24 * q, 26 + 15 * Math.sqrt(Math.max(0, 1 - q * q))]; }, 80, 24, stuff("gem")),
    tube(Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * TAU; return [MX + Math.cos(a) * 22, 100 + Math.sin(a) * 27.500, 30]; }), 3.6, silver, { closed: true, seg: 160 }),
    Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * TAU; return ball(MX + Math.cos(a) * 28.500, 100 + Math.sin(a) * 34, 2.7, gold, 30); }),
    blade([MX, 74], [MX, 32], 25, silver, { z: 32, roll: 0.35, lobes: 5 }), blade([MX, 126], [MX, 166 - 27], 24, silver, { z: 34, roll: 0.05 }),
    lathe(MX, [[1.5, 3.500], [5, 8], [8, 13], [4, 17], [11, 21], [6, 25], [9, 30], [5, 35]], gold, { z: 34 }),
  );
  return kids;
}

function sill() {
  const [silver, gold] = [stuff("silver"), stuff("gold")];
  const n = noise2(77);
  const course = (y0, y1, x0, x1, z, nu = 1800) =>
    sweep((s, d) => [s, y0 + d], (s, d) => {
      const e = Math.min(1, (s - x0) / 2, (x1 - s) / 2);
      return z(s, d / (y1 - y0)) + 1.1 * n.fbm(s / 22, (y0 + d) / 8, 3) - Math.max(0, n.fbm(s / 17, y0 + d / 9, 3) - 0.38) * 18 - (1 - e) * 26;
    }, [x0, x1], [0, y1 - y0], nu, 34, silver);
  const wave = (s, l) => (((s % l) + l) % l) / l;
  return group(
    box(20, 1003, 680, 58, 30, silver, -8),
    course(1000, 1007, 6, 714, (s, t) => 42 + 6 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))),
    course(1007, 1019, 10, 710, (s, t) => 38 - 9 * t + (Math.abs(wave(s, 15) - 0.5) < 0.42 * Math.sqrt(1 - t * 0.9) ? 5 * Math.cos((wave(s, 15) - 0.5) * 3) : 0)),
    course(1019, 1023, 14, 706, () => 32),
    course(1023, 1046, 24, 696, (s, t) => 14 + 6 * (2 * t - 1) ** 2 + 1.2 * Math.sin(s * 0.7) * Math.sin(t * 9)),
    course(1046, 1053, 14, 706, (s, t) => 27 + 4 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) + 2.2 * Math.sin(s * 0.62 + t * 5)),
    course(1053, 1066, 8, 712, (s, t) => 32 + 6 * Math.sin(t * Math.PI) + (wave(s, 21) < 0.12 ? -7 : 0)),
    Array.from({ length: 30 }, (_, i) => { const x = 38 + i * 22.2; return Math.abs(x - MX) < 58 || Math.abs(x - 89) < 26 || Math.abs(x - 631) < 26 ? null : [blade([x, 1024], [x, 1045], 12, silver, { z: 21, roll: 0.2, lobes: 3 }), ball(x + 11, 1030, 3, gold, 21), ball(x + 11, 1040, 1.9, gold, 21)]; }),
    [89, 631].map((x) => [box(x - 23, 1019, 46, 34, 40, silver, 10, 3), volute(x - 11, 1034, 10, 0, -1, silver, { z: 33, w: 3 }), volute(x + 11, 1034, 10, Math.PI, 1, silver, { z: 33, w: 3 }), blade([x, 1022], [x, 1052], 20, silver, { z: 33, roll: 0.15 })]),
    // a shell in the middle with leaves sweeping from it
    Array.from({ length: 9 }, (_, i) => { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; return blade([MX, 1050], polar(MX, 1050, 31, a), 11, silver, { z: 34, roll: 0.12, lobes: 1 }); }),
    ball(MX, 1049, 6, gold, 40),
    [-1, 1].map((s) => [blade([MX + s * 22, 1044], [MX + s * 64, 1030], 17, silver, { z: 26 }), volute(MX + s * 36, 1040, 8, s > 0 ? Math.PI : 0, -s, silver, { z: 30, w: 2.8 })]),
  );
}

/** Ivy over the right shoulder, with a few pale stars of blossom. */
function ivy() {
  const r = rng(41);
  const n = noise2(9);
  const kids = [];
  const run = (from, to, d0, sway, w0, every) => {
    const N = 60;
    const at = (t) => {
      const s = from + (to - from) * t;
      return [...jamb(SIDE + HEAD - s, d0 + sway * Math.sin(t * 13 + d0) + 9 * n(t * 7, d0)), 32 + 5 * Math.sin(t * 21)];
    };
    kids.push(tube(Array.from({ length: N }, (_, i) => at(i / (N - 1))), (t) => w0 * (1 - 0.7 * t), stuff("leaf"), { seg: 300, sides: 8 }));
    for (let t = 0.01; t < 1; t += every * r.range(0.7, 1.35)) {
      const p = at(t);
      const size = r.range(13, 23) * (1.1 - 0.5 * t);
      const a = r() * TAU;
      const c = [p[0] + Math.cos(a) * size * 0.8, p[1] + Math.sin(a) * size * 0.8];
      if (inside(c[0] - size, c[1]) || inside(c[0], c[1] + size) || inside(c[0] - size * 0.7, c[1] + size * 0.7) || c[0] > 712 - size) continue;
      kids.push(tube([p, [(p[0] + c[0]) / 2, (p[1] + c[1]) / 2 - 3, p[2] + 4], [...c, p[2] + 4]], 0.7, stuff("leaf"), { sides: 6 }));
      kids.push(ivyLeaf(c, size, a + r.gauss() * 0.7, p[2] + 3 + r() * 5, r.gauss() * 0.9, r.gauss() * 0.9));
    }
  };
  run(-520, 480, 52, 9, 2.6, 0.026);
  run(-200, 250, 30, 11, 1.8, 0.05);
  run(-610, -380, 62, 8, 2, 0.05);
  for (const [s, d] of [[-470, 50], [-300, 62], [-140, 48], [40, 58], [170, 40], [300, 62], [-385, 36]]) {
    const [cx, cy] = jamb(SIDE + HEAD - s, d);
    for (let k = 0; k < r.range(2, 5); k++) {
      const [x, y] = [cx + r.gauss() * 10, cy + r.gauss() * 12];
      if (inside(x - 8, y + 8) || inside(x - 8, y)) continue;
      const turn = r() * TAU;
      for (let p = 0; p < 5; p++) kids.push(blade([x, y], polar(x, y, r.range(6, 8.5), turn + (p / 5) * TAU), 6, stuff("petal"), { z: 46, lobes: 1, roll: 0.2 }));
      kids.push(ball(x, y, 1.7, stuff("gold"), 49));
    }
  }
  return kids;
}
function ivyLeaf([cx, cy], size, rot, z, tx, ty) {
  const lobe = (a) => 0.56 + 0.44 * Math.max(...[[0, 1, 0.42], [0.98, 0.78, 0.4], [-0.98, 0.78, 0.4], [2.1, 0.55, 0.5], [-2.1, 0.55, 0.5]].map(([c, l, k]) => { const q = Math.atan2(Math.sin(a - c), Math.cos(a - c)); return l * Math.exp(-(Math.abs(q / k) ** 1.3)); }));
  return surface((u, v) => {
    const a = u * TAU - Math.PI;
    const q = lobe(a) * v * size * (Math.abs(a) > 2.75 ? 0.55 : 1);
    const [x, y] = [Math.cos(a) * q, Math.sin(a) * q];
    const vein = Math.min(...[0, 0.98, -0.98, 2.1, -2.1].map((c) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c)))));
    const lift = size * (0.2 * v * v * smooth(0, 0.5, vein) - 0.16 * v * v) + x * tx * 0.4 + y * ty * 0.4;
    return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot), z + lift];
  }, 90, 8, stuff("leaf"));
}

// ── glazing bars ──────────────────────────────────────────────────────────
function glazing() {
  const [iron, gold, silver] = [stuff("iron"), stuff("gold"), stuff("silver")];
  const n = noise2(55);
  const kids = [];
  const bar = (a, b, q, o = {}) => {
    const N = 30;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (t, off) => { const k = off + 0.7 * n(t * 5, a[0] + b[1]); return [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * k, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * k, o.z ?? 0]; };
    kids.push(tube(Array.from({ length: N }, (_, i) => at(i / (N - 1), 0)), q, iron, { seg: 180, sides: 10 }));
    // a fillet either side, as a real sash bar has
    for (const e of [-1, 1]) kids.push(tube(Array.from({ length: N }, (_, i) => [...at(i / (N - 1), e * q * 1.15).slice(0, 2), (o.z ?? 0) - 1]), q * 0.42, e < 0 ? silver : iron, { seg: 140, sides: 6 }));
  };
  const boss = (x, y, q, petals = 8) => {
    for (let i = 0; i < petals; i++) { const a = (i / petals) * TAU + 0.2; kids.push(blade(polar(x, y, q * 0.2, a), polar(x, y, q, a), q * 0.72, iron, { z: 5, lobes: 1, roll: 0.15 })); }
    kids.push(ball(x, y, q * 0.33, gold, 9), ring(x, y, q * 0.5, q * 0.08, gold, 9));
  };
  const knop = (x, y, q = 1) => kids.push(lathe(x, [[3, y - 17 * q], [5.500, y - 13 * q], [3.500, y - 10 * q], [8 * q, y - 3 * q], [8.500 * q, y + 2 * q], [4, y + 9 * q], [6, y + 13 * q], [3, y + 17 * q]], iron), ring(x, y, 1, 0.3, gold, 9), blade([x, y + 12 * q], [x, y - 9 * q], 9 * q, silver, { z: 7, lobes: 3, roll: 0.05 }));
  const spokes = Array.from({ length: 7 }, (_, i) => Math.PI + ((i + 1) / 8) * Math.PI);
  for (const a of spokes) {
    bar(polar(MX, CY, 44, a), polar(MX, CY, 241, a), 2.8);
    boss(...polar(MX, CY, 142, a), 9, 6);
    kids.push(blade(polar(MX, CY, 214, a), polar(MX, CY, 238, a), 13, iron, { z: 4, lobes: 3 }), ball(...polar(MX, CY, 208, a), 3.2, gold, 4));
  }
  kids.push(tube(arcOf(MX, CY, 142, Math.PI, TAU, 40).map((p) => [...p, 1]), 2.300, iron, { seg: 260, sides: 8 }), tube(arcOf(MX, CY, 148, Math.PI, TAU, 40).map((p) => [...p, 0]), 0.9, silver, { seg: 260, sides: 6 }));
  // a pair of scrolls in every bay, springing off the inner arc
  for (let i = 0; i < 8; i++) {
    const m0 = Math.PI + ((i + 0.5) / 8) * Math.PI;
    for (const e of [-1, 1]) {
      const pts = [[150, 0.02], [172, 0.022], [194, 0.05], [208, 0.105], [204, 0.15], [190, 0.15], [185, 0.115], [192, 0.095]].map(([q, d]) => [...polar(MX, CY, q, m0 + e * d), 1]);
      kids.push(tube(pts, (t) => 2.7 - 1.3 * t, iron, { seg: 80, sides: 8 }), ball(...pts[7].slice(0, 2), 3, gold, 2));
    }
    kids.push(blade(polar(MX, CY, 152, m0), polar(MX, CY, 186, m0), 11, iron, { z: 2, lobes: 4 }), ball(...polar(MX, CY, 191, m0), 2.1, gold, 3));
    kids.push(tube(Array.from({ length: 9 }, (_, k) => [...polar(MX, CY, 118 + 22 * Math.abs(k / 4 - 1) ** 2, m0 + (k / 4 - 1) * 0.19), 0]), 2, iron, { seg: 60, sides: 6 }), ball(...polar(MX, CY, 113, m0), 2.6, gold, 1));
  }
  // half rosette on the transom
  for (let i = 0; i < 13; i++) { const a = Math.PI + ((i + 0.5) / 13) * Math.PI; kids.push(blade(polar(MX, CY, 14, a), polar(MX, CY, i % 2 ? 43 : 52, a), 13, i % 2 ? silver : iron, { z: i % 2 ? 7 : 4, lobes: 2, roll: 0.15 })); }
  kids.push(tube(arcOf(MX, CY, 26, Math.PI, TAU, 20).map((p) => [...p, 13]), 2, gold, { sides: 8 }), ball(MX, CY - 2, 13, iron, 6), ball(MX, CY - 3, 5.500, gold, 17));
  bar([118, CY], [602, CY], 4.6, { z: 3 });
  for (let x = 128; x < 600; x += 11.8) if (Math.abs(x - MX) > 10) kids.push(ball(x, CY + 0.5 * n(x, 2), 1.7, gold, 7.500));
  for (const x of [280, 440]) {
    bar([x, CY], [x, 1001], 3.2);
    knop(x, 520, 0.9); knop(x, 850, 0.9);
    for (const e of [-1, 1]) {
      const pts = [[4, 418], [7, 404], [18, 392], [33, 389], [40, 396], [35, 403], [28, 400]].map(([u, y]) => [x + e * u, y, 0]);
      kids.push(tube(pts, (t) => 2.8 - 1.2 * t, iron, { seg: 80, sides: 8 }), ball(x + e * 29, 399, 2.3, gold, 1), blade([x + e * 16, 394], [x + e * 26, 412], 8, iron, { z: 1, lobes: 2 }));
      const foot = [[4, 966], [7, 980], [18, 990], [30, 990], [33, 982], [27, 979]].map(([u, y]) => [x + e * u, y, 0]);
      kids.push(tube(foot, (t) => 2.6 - 1.1 * t, iron, { seg: 70, sides: 8 }), ball(x + e * 27, 981, 2, gold, 1));
    }
    boss(x, CY, 13);
  }
  bar([118, 690], [602, 690], 3.2, { z: 1 });
  for (const x of [280, 440]) boss(x, 690, 15);
  for (const x of [200, 360, 520]) boss(x, 690, 7.5, 6);
  for (const [x0, x1] of [[120, 280], [280, 440], [440, 600]]) for (const e of [0, 1]) {
    const [x, f] = e ? [x1, -1] : [x0, 1];
    kids.push(tube([[5, 660], [8, 674], [20, 682], [32, 680], [35, 672], [29, 669]].map(([u, y]) => [x + f * u, y, 0]), (t) => 2.4 - 1.1 * t, iron, { seg: 70, sides: 8 }), ball(x + f * 29, 671, 1.9, gold, 1));
  }
  return group(kids);
}

// ── astrolabe ─────────────────────────────────────────────────────────────
function instrument() {
  const [gold, silver, iron] = [stuff("gold"), stuff("silver"), stuff("iron")];
  const kids = [];
  const r = rng(71);
  const C = 500;
  const at = (q, a, z) => (z === undefined ? polar(C, C, q, a) : [...polar(C, C, q, a), z]);
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; if (i % 6 === 0) kids.push(rod(at(484, a, 0), at(444, a, 0), 2.2, gold), ball(...at(462, a), 5, silver, 2)); else if (i % 6 === 3) kids.push(ball(...at(462, a), 3.6, gold, 2), blade(at(476, a), at(452, a), 9, silver, { z: 0, lobes: 1 })); }
  // the ecliptic, off centre
  const [ex, ey] = [562, 412];
  // planets, seated on it
  for (const [a, q, k] of [[0.7, 11, silver], [2.500, 8, gold], [4.1, 14, stuff("gem")], [5.4, 7, silver]]) kids.push(ball(...polar(ex, ey, 251, a), q, k, 14), ring(...polar(ex, ey, 251, a), q + 2.6, 1.2, gold, 14));
  // rete: seven stems climb from the inner ring to the limb, throwing pointers
  for (let i = 0; i < 7; i++) {
    const a0 = (i / 7) * TAU + r.gauss() * 0.05;
    const f = 1;
    const path = (t) => at(172 + 268 * t ** 0.92, a0 + f * (0.62 * t + 0.17 * Math.sin(t * TAU)), 6);
    kids.push(tube(Array.from({ length: 24 }, (_, k) => path(k / 23)), (t) => 4 - 1.7 * t, i % 2 ? silver : gold, { seg: 200, sides: 10 }));
    for (const [t, e, l] of [[0.12, 1, 1.05], [0.3, -1, 1.3], [0.47, 1, 1.45], [0.62, -1, 1.35], [0.76, 1, 1.2], [0.88, -1, 0.85]]) {
      const [p, q] = [path(t), path(t + 0.02)];
      const dir = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const L = l * r.range(44, 60);
      const go = (u, v) => [p[0] + Math.cos(dir) * u - Math.sin(dir) * v * e, p[1] + Math.sin(dir) * u + Math.cos(dir) * v * e];
      // a branch that curls home, and beside it the star pointer: a flame with a set point
      const c = go(L * 0.62, L * 0.44);
      const spin = Array.from({ length: 22 }, (_, k) => { const s = k / 21; const h = L * 0.3 * (1 - 0.8 * s); const b = dir + e * (-1.7 + s * TAU * 1.25); return [c[0] + Math.cos(b) * h, c[1] + Math.sin(b) * h, 6]; });
      kids.push(tube([p, go(L * 0.2, L * 0.03).concat(6), ...spin], (s) => 3.3 - 1.7 * s, i % 2 ? silver : gold, { seg: 120, sides: 8 }), ball(spin[21][0], spin[21][1], 2.8, gold, 8));
      const [b0, tip] = [p.slice(0, 2), go(L * -0.12, L * 0.98)];
      kids.push(blade(b0, tip, L * 0.27, i % 2 ? gold : silver, { z: 7, lobes: 2, sag: 0.16 * e, roll: 0.1, cut: 0.25 }), ball(...b0, 3, iron, 8));
      kids.push(blade(go(L * 0.24, 0), go(L * 0.7, L * -0.26), L * 0.2, silver, { z: 6, lobes: 3 }));
    }
  }
  // rule with sights
  const u = -1.08;
  for (const e of [0, Math.PI]) {
    kids.push(tube([at(60, u + e, 20), at(200, u + e, 20), at(330, u + e, 20), at(436, u + e, 20)], (t) => 4.4 - 2.8 * t, silver, { seg: 160, flat: 0.6 }), blade(at(424, u + e), at(484, u + e), 17, gold, { z: 18, lobes: 2 }));
    for (const q of [118, 232, 300, 404]) kids.push(ball(...at(q, u + e), q === 232 ? 9 : 5.5, q === 232 ? silver : gold, 20));
  }
  // star of sixteen rays, each a folded blade
  const ray = (a, l, wd, m, z) => kids.push(surface((s, v) => { const e = v * 2 - 1; const q = 12 + (l - 12) * s; const half = wd * (1 - s) * e; const [x, y] = at(q, a); return [x - Math.sin(a) * half, y + Math.cos(a) * half, z + (1 - Math.abs(e)) * wd * 0.9 * (1 - s)]; }, 16, 8, m));
  for (let i = 0; i < 16; i++) ray((i / 16) * TAU, i % 2 ? 72 : i % 4 ? 112 : 150, i % 2 ? 8 : 13, i % 2 ? silver : gold, i % 2 ? 14 : 20);
  kids.push(lathe3z(C, C, [[26, 0], [26, 6], [21, 10], [17, 8], [13, 14], [6, 17], [0.1, 18]], gold, 28), Array.from({ length: 12 }, (_, i) => ball(...at(21.500, (i / 12) * TAU), 2.2, silver, 38)));
  return group(kids);
}

// ── gears ─────────────────────────────────────────────────────────────────
function wheelwork({ teeth, spokes, tooth, kind, second, rim, hub, arm, seed, bend = 0 }) {
  const [c, R] = [200, 190];
  const r = rng(seed);
  const [body, trim] = [stuff(kind), stuff(second)];
  const pitch = TAU / teeth;
  const root = R - tooth;
  const outline = (s) => {
    for (let i = 0; i < teeth; i++) {
      const a = i * pitch + r.gauss() * 0.02 * pitch;
      const tip = R - Math.abs(r.gauss()) * 1.6 - (r() < 0.08 ? tooth * 0.22 : 0);
      [[0, root], [0.16, root + 1], [0.24, root + tooth * 0.5], [0.34, tip], [0.5, tip + 0.4], [0.64, tip - r() * 1.4], [0.75, root + tooth * 0.5], [0.84, root + 1]].forEach(([f, q], j) => s[i + j ? "l" : "m"](...polar(c, c, q, a + pitch * f)));
    }
  };
  const holes = Array.from({ length: spokes }, (_, i) => (s) => {
    const [a0, a1] = [(i / spokes) * TAU, ((i + 1) / spokes) * TAU];
    const side = (t, e) => { const q = hub * 1.12 + (rim - hub * 1.12) * t; const half = (arm * (0.5 + 0.55 * (2 * t - 1) ** 4 + 0.12 * Math.sin(t * Math.PI))) / q; return polar(c, c, q, (e > 0 ? a0 : a1) + e * half + bend * Math.sin(t * Math.PI)); };
    const pts = [...Array.from({ length: 15 }, (_, k) => side(k / 14, 1)), ...arcOf(c, c, rim, a0 + (arm * 1.1) / rim, a1 - (arm * 1.1) / rim, 18).slice(1, -1), ...Array.from({ length: 15 }, (_, k) => side(1 - k / 14, -1)), ...arcOf(c, c, hub * 1.12, a1 - (arm * 1.1) / hub, a0 + (arm * 1.1) / hub, 6).slice(1, -1)];
    pts.forEach((p, k) => s[k ? "l" : "m"](...p));
  });
  const step = (r0, r1, h, m = body) => lathe3z(c, c, [[r1, 0], [r1, h * 0.7], [r1 - 2, h], [r0 + 2, h], [r0, h * 0.7], [r0, 0]], m, 20);
  return group(
    plate3(outline, 20, body, { holes, bevel: 2.4 }),
    step(root - 13, root - 5, 6), step(rim + 2, rim + 9, 8), ring(c, c, root - 19, 1.7, trim, 21),
    Array.from({ length: teeth }, (_, i) => { const [x, y] = polar(c, c, root + tooth * 0.12, (i + 0.5) * pitch); return ball(x, y, Math.min(3.4, tooth * 0.14), trim, 21); }),
    Array.from({ length: spokes }, (_, i) => {
      const a = (i / spokes) * TAU;
      const at = (t, z = 24) => [...polar(c, c, hub + (rim - hub) * t, a + bend * Math.sin(t * Math.PI)), z];
      return [
        tube(Array.from({ length: 14 }, (_, k) => at(k / 13)), (t) => arm * (0.15 + 0.13 * Math.sin(t * Math.PI) + 0.07 * Math.exp(-(((t - 0.5) / 0.04) ** 2))), body, { seg: 90 }),
        lathe3z(...polar(c, c, hub + (rim - hub) * 0.5, a + bend), [[arm * 0.46, 0], [arm * 0.46, 5], [arm * 0.3, 8], [arm * 0.24, 6], [0.1, 9]], trim, 20),
        blade(at(0.98).slice(0, 2), at(0.64).slice(0, 2), arm * 1.05, body, { z: 24, roll: 0.06, lobes: 3 }),
        blade(at(0.02).slice(0, 2), at(0.36).slice(0, 2), arm * 0.95, body, { z: 24, roll: 0.06, lobes: 3 }),
        ...[-1, 1].map((s) => { const [x, y] = polar(c, c, rim + 15, a + (s * TAU) / spokes / 4); return [ball(x, y, 3.6, trim, 21), ring(x, y, 5, 1, body, 21)]; }),
      ];
    }),
    lathe3z(c, c, [[hub * 1.18, 0], [hub * 1.18, 6], [hub * 1.08, 10], [hub * 0.95, 10], [hub * 0.9, 6], [hub * 0.72, 6], [hub * 0.68, 13], [hub * 0.5, 15], [hub * 0.42, 15], [hub * 0.38, 3], [0.1, 3]], body, 20),
    Array.from({ length: spokes * 2 }, (_, i) => { const [x, y] = polar(c, c, hub * 0.81, ((i + 0.5) / (spokes * 2)) * TAU); return ball(x, y, hub * 0.075, trim, 27); }),
    ring(c, c, hub * 0.6, hub * 0.03, trim, 35),
  );
}
/** Lathe marks and handling: rings of tone, a soft worn cross, thumbed patches. */
const turned = (seed) => {
  const n = noise2(seed + 30);
  return (x, y, nz) => {
    const [q, a] = [Math.hypot(x - 200, y - 200), Math.atan2(y - 200, x - 200)];
    return smooth(0.6, 0.95, nz) * (0.16 * n(q / 1.7, a * 0.9 + 4) + 0.2 * n(q / 7, a * 1.6 + 9) + 0.17 * n.fbm(x / 34, y / 34, 4) + 0.08 * Math.sin(a * 2 + 1 + q / 90) - 0.13);
  };
};
function gear(o) {
  const res = 2;
  const model = wheelwork(o);
  const img = metal(model, 400, 400, { res, light: [-0.14, 0.24, 1], seed: o.seed, patina: o.patina, gloss: 0.5, hammer: 1.1, gain: o.gain ?? 0.74, grain: turned(o.seed) });
  const m = marks();
  const [c, k] = [200 * res, rng(o.seed + 3)];
  const root = 190 - o.tooth;
  const tones = [P.void, P.void, P.midnight, P.bone, o.kind === "iron" ? P.periwinkle : P.ochre];
  [root - 2, root - 3.6, root - 15, root - 16.6, root - 23, o.rim + 12, o.hub * 1.0, o.hub * 0.86].forEach((q, i) => graved(m, c, c, q * res, tones, 1.3, o.seed + i));
  // a graduated ring, cut by hand
  const N = o.teeth * 5;
  for (let i = 0; i < N; i++) {
    if (k() < 0.12) continue;
    const a = (i / N) * TAU + k.gauss() * 0.003;
    const q = (root - 22) * res;
    m.line([[c + Math.cos(a) * q, c + Math.sin(a) * q], [c + Math.cos(a) * (q - (i % 5 ? 5 : 10) * res * 0.7), c + Math.sin(a) * (q - (i % 5 ? 5 : 10) * res * 0.7)]], k() < 0.7 ? P.void : P.bone, i % 5 ? 1.2 : 2);
  }
  // the square arbor hole, filed by hand
  const e = o.hub * 0.24 * res;
  const hole = [[-1, -0.94], [0.95, -1.03], [1.04, 0.96], [-0.97, 1]].map(([x, y]) => [c + x * e, c + y * e]);
  m.fill(hole, P.void);
  m.line([hole[1], hole[2], hole[3]], P.bone, 2.4);
  m.line([hole[3], hole[0], hole[1]], P.umber, 2);
  const hand = easel(img, { seed: o.seed, quant: 12, accentRate: 0.2, punch: 0.28, accents: o.kind === "gold" ? ACCENT.gold : ACCENT.metal });
  const { r } = hand;
  const lean = noise2(o.seed + 60);
  // the brush runs round the rim and the hub, along the arms and out along each tooth
  const flow = (x, y) => {
    const [q, a] = [Math.hypot(x - c, y - c) / res, Math.atan2(y - c, x - c)];
    if (q > root + 3) return a + Math.PI + Math.min(0.5, o.tooth / 70) * lean(x / 34, y / 34);
    if (q > o.rim - 1 || q < o.hub * 1.2) return a + Math.PI / 2;
    const t = (q - o.hub) / (o.rim - o.hub);
    // pressed at the joint and lifted toward the middle of the arm
    return a + Math.atan((q * (o.bend ?? 0) * Math.PI * Math.cos(t * Math.PI)) / (o.rim - o.hub)) + (t > 0.5 ? Math.PI : 0);
  };
  const trail = (x, y, w, most) => {
    const step = Math.max(5, w * 0.8);
    const pts = [[x, y]];
    let last = flow(x, y);
    const sign = r() < 0.12 ? -1 : 1;
    while (pts.length <= most) {
      let a = flow(x, y);
      if (Math.cos(a - last) < 0) a += Math.PI;
      if (Math.cos(a - last) < 0.6) break;
      last = a;
      x += Math.cos(a) * step * sign;
      y += Math.sin(a) * step * sign;
      if (!hand.on(x, y)) break;
      pts.push([x, y]);
    }
    return pts;
  };
  const loops = silhouette(img, 1.5);
  for (const { w: wide, len, gap, cut, teeth, ...how } of COATS) {
    const w = teeth ? Math.min(wide, o.tooth * 0.36) : wide;
    if (cut) {
      // cut in the edges: one drag along each face of a tooth, several round a rim
      for (const loop of loops) for (const run of edges(loop, w * 0.36)) for (let i = 0; i < run.length - 2; ) {
        const n = Math.round(r.range(...len));
        const part = run.slice(i, run.length - i < n * 1.4 ? undefined : i + n);
        if (!hand.stroke(r() < 0.3 ? part.reverse() : part, w, how)) hand.stroke(part, w * 0.7, how);
        i += Math.max(2, Math.round(part.length * 0.82));
      }
      continue;
    }
    const starts = [];
    const cell = w * gap;
    for (let y = cell / 2; y < 400 * res; y += cell) for (let x = cell / 2; x < 400 * res; x += cell) {
      const [u, v] = [x + r.range(-0.5, 0.5) * cell, y + r.range(-0.5, 0.5) * cell];
      if (hand.on(u, v) && (!teeth || Math.hypot(u - c, v - c) > (root + 4) * res)) starts.push([r(), u, v]);
    }
    for (const [, x, y] of starts.sort((a, b) => a[0] - b[0])) {
      const pts = trail(x, y, w, Math.round(r.range(...len)));
      if (pts.length > 1) hand.stroke(pts, w, how);
    }
  }
  const base = loops.map((l) => l.map((p, i) => (i ? "L" : "M") + p.join(" ")).join("") + "Z").join("");
  // rivets: a turn of dark, then one touch of light where the lamp finds it
  const rivet = (q, a, size) => {
    const [x, y] = polar(c, c, q * res, a + r.gauss() * 0.004);
    const s = size * res * r.range(0.85, 1.15);
    const way = r.range(0.3, 1.1);
    hand.work.lay([[x - Math.cos(way) * s * 0.7, y + Math.sin(way) * s * 0.7], [x, y], [x + Math.cos(way) * s * 0.7, y - Math.sin(way) * s * 0.5]], r.pick(o.studs[0]), s * 1.7);
    const [u, v] = [x - s * 0.3, y - s * 0.35];
    hand.work.lay(r() < 0.2 ? [[u, v]] : [[u - s * 0.25, v + s * 0.2], [u + s * 0.35, v - s * 0.15]], r.pick(o.studs[1]), s * r.range(0.6, 0.95));
  };
  for (let i = 0; i < o.teeth; i++) rivet(root + o.tooth * 0.12, ((i + 0.5) / o.teeth) * TAU, Math.min(3, o.tooth * 0.13));
  for (let i = 0; i < o.spokes * 2; i++) {
    rivet(o.rim + 15, ((i + 0.5) / (o.spokes * 2)) * TAU, 3.4);
    rivet(o.hub * 0.81, ((i + 0.5) / (o.spokes * 2)) * TAU, o.hub * 0.075);
  }
  return { svg: plate(400, 400, res, '<path fill="' + o.ground + '" d="' + base + '"/>', hand.work.svg(), m.svg().replace("<g ", '<g data-brush="1" ')), study: img, count: hand.work.count };
}
/** Loaded, dragged and lifted: broad pulls first, then the turn of the metal, then its edges, then thick light. */
const COATS = [
  { w: 18, len: [7, 14], gap: 1, tol: 0, least: 5, turn: 140, streaks: 1, jitter: 11 },
  { w: 9, len: [5, 9], gap: 0.85, tol: 60, teeth: true, least: 4, turn: 130, streaks: 0.3, jitter: 11 },
  { w: 10, len: [8, 18], gap: 0.95, tol: 80, least: 7, short: 4, turn: 120, streaks: 0.5, jitter: 11 },
  { w: 4.4, len: [10, 26], gap: 1.4, tol: 105, least: 9, short: 6, turn: 130, jitter: 10 },
  { w: 7.5, len: [9, 20], cut: true, least: 4, turn: 170, streaks: 0.3, jitter: 10, spill: 2.4 },
  { w: 2.8, len: [10, 30], gap: 2.1, tol: 115, least: 10, short: 7, turn: 140, jitter: 9 },
  { w: 8, len: [9, 20], gap: 7, tol: 0, streaks: 2, least: 7, short: 6, jitter: 9, over: 195, gain: 16, turn: 100 },
];

export default {
  "window-frame"() {
    const res = 2.4;
    const [silver] = [stuff("silver")];
    const back = plate3((s) => { s.m(62, 1002).l(62, 380).arc(MX, CY, 298, Math.PI, TAU).l(658, 1002).l(600, 1002).l(600, 380).arc(MX, CY, 240, 0, -Math.PI, true).l(120, 1002).l(62, 1002); }, 4, silver, { bevel: 0, z: -12 });
    const model = group(back, mouldings(), garland(), colonette(89, 3), colonette(631, 4), husks(52, 5), husks(668, 6), crest(), sill(), ivy());
    const img = metal(model, 720, 1080, { res, seed: 8, gain: 1.6, patina: 0.95, mask: (x, y) => !inside(x, y) });
    // strokes go to the crest first, then to the moulding you pass closest to
    const care = (x, y) => (y < 190 * res ? 1 : y > 1000 * res ? 1.7 : 1.55);
    return finish(720, 1080, res, img, { specks: 700, detail: care });
  },
  "window-bars"() {
    const res = 2.4;
    const img = metal(glazing(), 720, 1080, { res, seed: 12, gain: 1.25, patina: 0.7, mask: (x, y) => inside(x, y) || Math.abs(y - FOOT) < 1 });
    return finish(720, 1080, res, img, { layers: fine(0.8, 1.2), specks: 150 });
  },
  "panel-ochre": ochre,
  "panel-lapis": lapis,
  corner,
  lace,
  astrolabe() {
    const [res, C] = [1.7, 500];
    const img = metal(instrument(), 1000, 1000, { res, seed: 14, gain: 1.3, patina: 0.8 });
    const m = marks();
    const k = rng(3);
    const under = marks();
    const px = (pts) => pts.map(([x, y]) => [x * res, y * res]);
    [[486.500, 8.500, "silver"], [476, 2.4, "gold"], [448, 5, "gold"], [439.500, 2, "silver"], [330, 4.4, "silver"], [322, 1.8, "gold"], [172, 5.200, "gold"], [162, 2, "silver"], [88, 2, "gold"], [58, 3.6, "silver"]].forEach(([q, t, c], i) => hoop(under, C, C, q, t, HOOPS[c], 60 + i, res));
    // the degree scale, engraved between the limb rings
    for (let i = 0; i < 360; i++) {
      if (k() < 0.05) continue;
      const a = (i / 360) * TAU + k.gauss() * 0.0015;
      under.line(px([polar(C, C, 451, a), polar(C, C, i % 10 ? (i % 5 ? 457 : 462) : 469, a)]), k.pick([P.slate, P.periwinkle, P.ochre, P.slate]), i % 5 ? 1.5 : 2.6);
    }
    for (let i = 0; i < 180; i++) { const a = (i / 180) * TAU; if (k() < 0.85) under.line(px([polar(C, C, 333, a), polar(C, C, i % 5 ? 338 : 344, a)]), k.pick([P.slate, P.periwinkle]), 1.6); }
    [345, 176, 100].forEach((q, i) => graved(under, C * res, C * res, q * res, [P.slate, P.ochre, P.periwinkle], 1.6, 80 + i, { keep: 0.6 }));
    // the ecliptic rides above the rete
    const [ex, ey] = [562, 412];
    hoop(m, ex, ey, 262, 6, HOOPS.gold, 90, res);
    hoop(m, ex, ey, 240, 3.2, HOOPS.silver, 91, res);
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; for (const [o, c] of [[0.8, P.void], [0, i % 6 ? P.ash : P.gold]]) m.line(px([polar(ex, ey, 242, a), polar(ex, ey, i % 6 ? 249 : 259, a)]).map(([x, y]) => [x + o, y + o]), c, i % 6 ? 1.6 : 3.4); }
    return finish(1000, 1000, res, img, { layers: fine(0.8, 1.45), specks: 150 }, m.svg(), under.svg());
  },
  "gear-a": () => gear({ teeth: 36, spokes: 8, tooth: 15, kind: "gold", second: "silver", rim: 134, hub: 44, arm: 17, seed: 21, patina: 1, ground: "#6d4a28", studs: [["#1a1d40", "#2a2140", "#3a2820"], [P.chalk, P.ash, P.periwinkle]] }),
  "gear-b": () => gear({ teeth: 22, spokes: 5, tooth: 23, kind: "iron", second: "gold", rim: 124, hub: 46, arm: 25, seed: 22, patina: 0.8, bend: 0.2, ground: "#46549c", studs: [["#0b1030", "#3a2820", "#2a1c30"], [P.gold, P.straw, P.ochre]] }),
  "gear-c": () => gear({ teeth: 14, spokes: 4, tooth: 32, kind: "silver", second: "gold", rim: 114, hub: 50, arm: 30, seed: 23, patina: 1.15, gain: 0.64, ground: "#6a7296", studs: [["#0b1030", "#3a2820", "#2a1c30"], [P.gold, P.straw, P.ochre]] }),
};
