import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { acanthus, ball, box, expose, field, grade, group, lathe, lathe3z, material, plate3, ring, rod, spiral, surface, THREE, tube, volute } from "../studio.js";
import { easel } from "./helpers/pulls.js";
import { accentField, alpha, follow, pulled, trace } from "./city-kit.js";
import { at, dry, glaze, hoop, kept, lining, pack, resize, rivets, rough, run, turned } from "./smith.js";

const TAU = Math.PI * 2;
const mats = () => ({
  enamel: material("enamel", { color: 0x23357e, metalness: 0.5, roughness: 0.34 }),
  deep: material("enamel", { color: 0x141c4a, metalness: 0.5, roughness: 0.4 }),
  iron: material("iron", { color: 0x2c3666 }),
  black: material("iron", { color: 0x161c3e, roughness: 0.55 }),
  steel: material("steel"),
  silver: material("silver"),
  gold: material("gold"),
  lamp: material("glow", { emissiveIntensity: 1.5 }),
  ink: material("ink"),
});
/**
 * Lit windows are two pictures: the glass as if nobody sat behind it, and whoever
 * does, cut in ink and laid over it. `panes` are [x, y, w, h] openings in plate units,
 * arched, or round where h is left out.
 */
const windows = (img, res, panes) => {
  const [W, H] = [img.width, img.height];
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(res, res);
  for (const [x, y, w, h] of panes) {
    g.beginPath();
    if (h === undefined) g.arc(x + w / 2, y + w / 2, w / 2, 0, TAU);
    else arched(x, y, w, h)({ m: (...p) => g.moveTo(...p), l: (...p) => g.lineTo(...p), c: (...p) => g.bezierCurveTo(...p) });
    g.fill();
  }
  const within = g.getImageData(0, 0, W, H).data;
  const inside = (i) => within[i * 4 + 3] > 128;
  const lum = (i) => 0.3 * img.data[i * 4] + 0.59 * img.data[i * 4 + 1] + 0.11 * img.data[i * 4 + 2];
  const [glass, people] = [new ImageData(img.data.slice(), W, H), new ImageData(img.data.slice(), W, H)];
  const shade = new Float32Array(W * H).fill(-99);
  const lit = new ImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    if (!inside(i)) continue;
    shade[i] = 104 - lum(i);
    if (shade[i] < -14) lit.data.set([...img.data.subarray(i * 4, i * 4 + 3), 255], i * 4);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const seen = new OffscreenCanvas(W, H);
  seen.getContext("2d").putImageData(lit, 0, 0);
  const spread = [5, 14, 34].map((r) => { g.clearRect(0, 0, W, H); g.filter = `blur(${r}px)`; g.drawImage(seen, 0, 0); return g.getImageData(0, 0, W, H).data; });
  for (let i = 0; i < W * H; i++) {
    people.data[i * 4 + 3] = shade[i] > 0 ? 255 : 0;
    if (!inside(i) || shade[i] < -14) continue;
    const from = spread.find((d) => d[i * 4 + 3] > 24);
    if (from) glass.data.set(from.subarray(i * 4, i * 4 + 3), i * 4);
  }
  const p = paint(people, { brush: true, layers: [{ w: 9, len: [3, 8], tol: 0, gap: 0.8, jitter: 6, bristles: 2 }], accents: [P.plum, P.umber, P.navy], accentRate: 0.3, accentMix: 0.4, sigma: 3, seed: 5, edge: 0.2, quant: 10 });
  return { inside, glass, body: `<path fill="#0b0b20" d="${trace(shade, W, H, 0, { min: 24 })}"/>${pack(p.body)}`, count: p.count };
};
/**
 * Long pulls laid by hand along a form, each in the colour the study has under it.
 * runs: { path in plate units, wide across, lanes, long: share of the path, w: brush,
 * tones: paint to use instead }.
 */
const glides = (img, res, runs, { seed = 3, ...over } = {}) => {
  const e = easel(img, { seed, quant: 12, accents: [P.violet, P.teal, P.cobalt, P.periwinkle, P.plum], accentRate: 0.26, accentMix: 0.4, ...over });
  const { r } = e;
  for (const { path, wide = 0, lanes = 1, long = [0.35, 0.8], w: [lo, hi], tones, ...how } of runs) {
    const at = [0];
    for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = at.at(-1);
    for (let k = 0; k < lanes; k++) {
      const o = ((k + r.range(0.1, 0.9)) / lanes - 0.5) * wide;
      const size = r.range(...long);
      const from = r.range(0, 1 - Math.min(1, size));
      const steps = Math.max(3, Math.round((size * total * res) / 9));
      const drift = r.gauss() * 1.2;
      const line = Array.from({ length: steps + 1 }, (_, j) => {
        const l = Math.min(1, from + (size * j) / steps) * total;
        const i = Math.max(1, at.findIndex((v) => v >= l - 1e-6));
        const [a, b] = [path[i - 1], path[i]];
        const [d, t] = [at[i] - at[i - 1], (l - at[i - 1]) / (at[i] - at[i - 1])];
        const off = o + drift * (j / steps);
        return [(a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / d) * off) * res, (a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / d) * off) * res];
      });
      if (r() < 0.25) line.reverse();
      if (tones) e.work.lay(line, r.pick(tones), r.range(lo, hi));
      else e.stroke(line, r.range(lo, hi), { turn: 80, streaks: 0.8, jitter: 9, ...how });
    }
  }
  return e.work.svg();
};
const SILVER = ["#c3c8e4", "#e6e4e0", "#9aa6dc"];
const GILT = ["#c8922e", "#e6c06a", "#a8702a", "#f3dc98"];
/** `scrollwork` too small for the brush to find its way through: pulled from the pattern itself. */
const scrolls = (cx, cy, s, tones) =>
  [-1, 1].flatMap((d) => [
    { path: [[cx + d * 40 * s, cy + 18 * s], [cx + d * 58 * s, cy + 26 * s]], long: [1, 1], w: [3, 4], tones: tones.slice(0, 1) },
    { path: spiral(cx + d * 33 * s, cy + s, 19 * s, 5 * s, d > 0 ? Math.PI * 0.9 : Math.PI * 0.1, 1.35, d, 20), long: [1, 1], w: [1.8, 2.3], tones },
    { path: [[cx + d * 5 * s, cy + 22 * s], [cx + d * 22 * s, cy + 28 * s], [cx + d * 45 * s, cy + 22 * s], [cx + d * 72 * s, cy - 12 * s]], long: [1, 1], w: [3, 4], tones },
    { path: [[cx + d * 3 * s, cy + 20 * s], [cx + d * 9 * s, cy - 4 * s], [cx + d * s, cy - 28 * s]], long: [1, 1], w: [2.6, 3.6], tones },
  ]);
/** A lit globe: the turn of the glass, then two loaded pulls down it. */
const globe = (x, y, r, tall) => [
  { path: [[x + r * 0.5, y - tall * 0.9], [x + r, y], [x + r * 0.2, y + tall]], long: [1, 1], w: [4, 5], tones: ["#a8702a", "#c8922e"] },
  { path: [[x - r * 0.4, y - tall], [x - r * 0.9, y], [x, y + tall]], long: [1, 1], w: [4, 5], tones: ["#dfb25a", "#e6c06a"] },
  { path: [[x + r * 0.2, y - tall * 0.8], [x + r * 0.35, y + tall * 0.7]], long: [1, 1], w: [r * 1.5, r * 1.8], tones: ["#f3e2a8", "#f6e8bc"] },
  { path: [[x - r * 0.3, y - tall * 0.7], [x - r * 0.35, y + tall * 0.55]], long: [1, 1], w: [r, r * 1.3], tones: ["#fbf5df"] },
];
/**
 * The real brush: a dark bed, the coats, then every edge of light pulled once along
 * the metal. `lines` is the study the pulls are found in, colours come from `img`.
 */
const brushed = (w, h, img, layers, { panes = [], lines = img, runs = [], chased = [], skip = () => false, bright = 74, cut = {}, ...over } = {}) => {
  const [W, H] = [img.width, img.height];
  const lit = panes.length ? windows(img, W / w, panes) : { inside: () => false, glass: img, body: "" };
  const p = paint(lit.glass, { brush: true, layers, accents: ACCENT.metal, accentRate: 0.2, accentMix: 0.4, sigma: 4, seed: 11, quant: 14, edge: 0.3, ...over });
  const warm = (i) => img.data[i * 4] - img.data[i * 4 + 2] > 24;
  const free = (i) => !lit.inside(i) && !skip(((i % W) * w) / W, (Math.floor(i / W) * w) / W);
  const bed = `<path fill="#0c1238" d="${trace(alpha(img), W, H, 128)}"/>`;
  const [dark, light] = [accentField(lines, 7, -1, 0.6), accentField(lines, 7, 1, 0.6)];
  const crests = (metal, seed, ...coats) => coats.map(([field, level, tone], k) => {
    const f = field.map((v, i) => (free(i) && warm(i) === metal ? v : -40));
    return pulled(kept(img, follow(lines, 0, f, level, tone, { long: [26, 130], thick: [1.5, 7], min: 26, mix: 0.42, seed: seed + k, ...cut })), W, 400);
  }).join("");
  const cool = crests(false, 21, [dark, 28, "#060920"], [light, 28, "#7484d2"], [light, bright, "#f0ece4"]);
  const gilt = crests(true, 31, [dark, 28, "#2a1a14"], [light, 28, "#bd8429"], [light, bright, "#f6dc92"]);
  return { svg: plate(w, h, W / w, bed, pack(p.body), glides(lit.glass, W / w, runs), lit.body, cool, gilt, chased.length ? glides(img, W / w, chased, { seed: 6 }) : ""), study: img, count: p.count };
};
const glow = (g, x, y, r, c, a) => {
  const k = g.createRadialGradient(x, y, 0, x, y, r);
  k.addColorStop(0, c);
  k.addColorStop(1, c + "00");
  g.globalAlpha = a;
  g.fillStyle = k;
  g.fillRect(x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
};
const arched = (x, y, w, h) => (s) => {
  s.m(x, y + h);
  s.l(x, y + w / 2);
  s.c(x, y + w * 0.12, x + w * 0.22, y, x + w / 2, y);
  s.c(x + w * 0.78, y, x + w, y + w * 0.12, x + w, y + w / 2);
  s.l(x + w, y + h);
  s.l(x, y + h);
};
const archLine = (x, y, w, h, z) => [[x, y + h, z], [x, y + h * 0.7, z], [x, y + w / 2, z], [x + w * 0.14, y + w * 0.15, z], [x + w / 2, y, z], [x + w * 0.86, y + w * 0.15, z], [x + w, y + w / 2, z], [x + w, y + h * 0.7, z], [x + w, y + h, z]];
/** A run of paired scrolls with a leaf between, chased onto a panel. */
const scrollwork = (cx, cy, s, mat, z) =>
  group(
    [-1, 1].map((k) => [
      volute(cx + k * 30 * s, cy + 4 * s, 15 * s, k > 0 ? Math.PI * 0.9 : Math.PI * 0.1, k, mat, { w: 2.6 * s, z }),
      tube([[cx + k * 4 * s, cy + 20 * s, z], [cx + k * 14 * s, cy + 24 * s, z], [cx + k * 34 * s, cy + 22 * s, z], [cx + k * 58 * s, cy + 6 * s, z], [cx + k * 70 * s, cy - 8 * s, z]], (t) => 2.4 * s * (1 - t * 0.7), mat),
      acanthus([cx + k * 44 * s, cy + 12 * s], [cx + k * 76 * s, cy - 16 * s], 13 * s, mat, { z, lobes: 3 }),
      acanthus([cx + k * 36 * s, cy + 18 * s], [cx + k * 60 * s, cy + 28 * s], 9 * s, mat, { z, lobes: 3 }),
    ]),
    acanthus([cx, cy + 24 * s], [cx, cy - 26 * s], 20 * s, mat, { z, lobes: 4 }),
    ball(cx, cy + 25 * s, 4 * s, mat, z),
  );
/** Radius of a bar whose ends are rounded off instead of sawn: both of them, or only the far one. */
const blunt = (r, both = true, k = 0.05) => (t) => { const d = Math.min(1, (both ? Math.min(t, 1 - t) : 1 - t) / k); return r * (0.25 + 0.75 * Math.sqrt(1 - (1 - d) ** 2)); };
/** Leaf spring: a stack of shortening blades with a buckle. */
const spring = (cx, cy, L, m, z) =>
  group(
    run(6, (i) => tube([[cx - L * (1 - i * 0.13), cy - 9 + i * 3.2, z], [cx, cy + i * 3.4, z], [cx + L * (1 - i * 0.13), cy - 9 + i * 3.2, z]], 1.8, i % 2 ? m.steel : m.iron, { flat: 4 })),
    box(cx - 5, cy - 4, 10, 25, 14, m.silver, z + 3),
    [-1, 1].map((s) => [ball(cx + s * L, cy - 9, 3.6, m.silver, z + 4), rod([cx + s * L, cy - 9, z], [cx + s * (L + 1), cy + 12, z], 2, m.steel)]),
  );

function locomotive() {
  const m = mats();
  const r = rng(8);
  const coal = material("iron", { color: 0x1a2148, roughness: 0.28, flatShading: true });
  const lump = (x, y, s, z) => {
    const g = new THREE.DodecahedronGeometry(s, 0);
    const o = new THREE.Mesh(g, coal);
    o.castShadow = o.receiveShadow = true;
    at(o, x, y, z, r() * 6, r() * 6, r() * 6);
    o.scale.set(1.2, r.range(0.6, 1), 1);
    return o;
  };
  const tender = group(
    run(190, () => { const x = r.range(38, 266); const top = 242 - 42 * Math.sin(((x - 26) / 256) * Math.PI) ** 0.7 - 6 * Math.sin(x / 13); return lump(x, r.range(top, 256), r.range(5, 13), r.range(-60, 66)); }),
    box(26, 252, 254, 174, 150, m.enamel, 0, 5),
    // flared coping
    plate3((s) => { s.m(26, 262); s.q(24, 246, 13, 241); s.l(293, 241); s.q(282, 246, 280, 262); s.l(26, 262); }, 150, m.deep, { z: -74, bevel: 2 }),
    tube([[12, 240, 80], [150, 239, 80], [294, 240, 80]], 3.4, m.silver),
    tube([[26, 262, 77], [150, 263, 77], [280, 262, 77]], 2, m.gold),
    rivets([[32, 270], [274, 270], [274, 416], [32, 416], [32, 270]], 11, 1.7, m.silver, 75),
    lining(42, 280, 222, 126, m.gold, 76, 1.5, 12),
    lining(49, 287, 208, 112, m.silver, 76, 0.8, 9),
    box(150, 266, 2, 150, 4, m.black, 74, 0.6),
    scrollwork(153, 350, 1.3, m.gold, 78),
    [-1, 1].map((k) => [volute(153 + k * 30, 306, 17, k > 0 ? Math.PI : 0, -k, m.gold, { w: 2.8, z: 78 }), acanthus([153 + k * 44, 306], [153 + k * 78, 294], 13, m.gold, { z: 78, lobes: 3 })]), ball(153, 304, 6, m.gold, 78),
    [[66, 304, 1], [240, 304, -1]].map(([x, y, k]) => volute(x, y, 9, k > 0 ? 0 : Math.PI, k, m.gold, { w: 1.8, z: 77 })),
    [[66, 384, -1], [240, 384, 1]].map(([x, y, k]) => volute(x, y, 9, k < 0 ? 0 : Math.PI, k, m.gold, { w: 1.8, z: 77 })),
    // rail, hand irons, steps and hose
    [20, 288].map((x) => [rod([x, 256, 78], [x, 420, 78], 2.3, m.silver), ball(x, 256, 4, m.silver, 78), ball(x, 420, 4, m.silver, 78)]),
    run(3, (i) => rod([40 + i * 110, 240, 60], [40 + i * 110, 222, 60], 1.8, m.silver)),
    tube([[28, 224, 60], [96, 220, 60], [180, 221, 60], [270, 224, 60]], 2, m.silver),
    box(10, 424, 290, 20, 148, m.black, 0, 3),
    rivets([[16, 434], [292, 434]], 14, 2.2, m.steel, 75),
    [[4, 1], [284, 1]].map(([x]) => [box(x, 474, 20, 5, 34, m.steel, 70), rod([x + 3, 440, 70], [x + 3, 476, 70], 2, m.iron), rod([x + 17, 440, 70], [x + 17, 476, 70], 2, m.iron)]),
    // truck: arch bars over three axles, seen through the spokes
    tube([[26, 500, 40], [52, 478, 40], [120, 466, 40], [160, 463, 40], [200, 466, 40], [268, 478, 40], [294, 500, 40]], blunt(5), m.iron, { flat: 2, seg: 70 }),
    tube([[34, 512, 40], [120, 520, 40], [200, 520, 40], [286, 512, 40]], blunt(4.4), m.steel, { flat: 2, seg: 70 }),
    [80, 160, 240].map((x) => [box(x - 14, 488, 28, 36, 40, m.iron, 30, 9), lathe3z(x, 506, [[14, 0], [14, 5], [9, 9], [0.1, 10]], m.silver, 52)]),
    [120, 200].map((x) => [spring(x, 472, 30, m, 46), rod([x, 446, 40], [x, 520, 40], 4, m.steel), tube([[x - 3, 446, 20], [x - 6, 480, 20], [x, 520, 20]], 3.4, m.black)]),
    tube([[288, 432, 50], [298, 462, 50], [312, 458, 50], [322, 438, 50]], 4, m.black),
  );

  const cabWall = plate3((s) => { s.m(300, 424); s.l(300, 152); s.l(474, 152); s.l(474, 424); s.l(300, 424); }, 8, m.enamel, { z: 70, bevel: 1.6, holes: [arched(326, 188, 50, 92), arched(398, 188, 50, 92)] });
  const cab = group(
    cabWall,
    box(304, 158, 166, 262, 4, m.lamp, -30, 1),
    // inside: backhead, gauge, driver
    box(446, 200, 20, 90, 60, m.ink, 0),
    ring(438, 214, 7, 2.4, m.ink, 30),
    rod([404, 244, 20], [446, 230, 20], 2.4, m.ink),
    lathe(352, [[7, 200], [8, 206], [14, 207], [14, 210], [9, 211], [9, 220], [7, 226], [5, 230], [13, 236], [18, 244], [20, 262], [19, 292]], m.ink, { z: 10 }),
    tube([[362, 244, 14], [380, 256, 14], [404, 246, 14]], 4.4, m.ink),
    [326, 398].map((x) => [
      tube(archLine(x - 3, 184, 56, 98, 80), 3, m.gold, { seg: 60 }),
      tube(archLine(x + 3, 192, 44, 90, 79), 1.3, m.silver, { seg: 60 }),
      box(x - 8, 280, 66, 7, 14, m.silver, 82),
      rod([x + 25, 192, 74], [x + 25, 280, 74], 1.6, m.black),
      rod([x + 2, 232, 74], [x + 48, 232, 74], 1.6, m.black),
      acanthus([x + 25, 190], [x + 25, 168], 13, m.gold, { z: 80, lobes: 3 }),
      [-1, 1].map((k) => volute(x + 25 + k * 17, 178, 7, k > 0 ? Math.PI : 0, -k, m.gold, { w: 1.5, z: 80 })),
    ]),
    box(384, 178, 4, 104, 8, m.silver, 80, 1.6),
    lining(312, 298, 150, 114, m.gold, 81, 1.6, 12),
    lining(319, 305, 136, 100, m.silver, 81, 0.8, 9),
    // number roundel in a wreath
    lathe3z(387, 354, [[27, 0], [27, 3], [23, 5], [21, 3], [0.1, 3]], m.silver, 80),
    ring(387, 354, 15, 1.2, m.gold, 85),
    run(8, (i) => { const a = (i / 8) * TAU; return acanthus([387 + Math.cos(a) * 3, 354 + Math.sin(a) * 3], [387 + Math.cos(a) * 14, 354 + Math.sin(a) * 14], 7, m.gold, { z: 84, lobes: 2 }); }),
    [-1, 1].map((k) => [acanthus([387 + k * 26, 372], [387 + k * 62, 340], 17, m.gold, { z: 80 }), volute(387 + k * 48, 382, 12, k > 0 ? Math.PI : 0, k, m.gold, { w: 2.2, z: 80 }), volute(387 + k * 52, 324, 8, k > 0 ? Math.PI : 0, -k, m.gold, { w: 1.8, z: 80 })]),
    rivets([[304, 160], [304, 418]], 10, 1.6, m.silver, 80),
    rivets([[470, 160], [470, 418]], 10, 1.6, m.silver, 80),
    // roof: boards, cresting, vent
    plate3((s) => { s.m(271, 153); s.c(286, 138, 300, 124, 346, 119); s.q(388, 115, 430, 119); s.c(476, 124, 492, 138, 507, 153); s.l(271, 153); }, 176, m.deep, { z: -88, bevel: 2 }),
    run(9, (i, t) => tube([[284 + t * 210, 150, 91], [300 + t * 180, 134, 91], [330 + t * 118, 121, 91]], 1.2, m.steel)),
    tube([[268, 154, 92], [388, 153, 92], [510, 154, 92]], 3.6, m.silver),
    run(17, (i) => ball(276 + i * 14, 161, 3.1, m.gold, 90)),
    box(352, 106, 66, 13, 70, m.iron, 0), box(346, 101, 78, 6, 80, m.silver, 0),
    lathe(385, [[1, 78], [4, 84], [2, 90], [9, 97], [9, 102]], m.gold),
    [292, 482].map((x) => [rod([x, 300, 84], [x, 418, 84], 2.4, m.silver), ball(x, 299, 4, m.gold, 84), ball(x, 418, 4, m.gold, 84)]),
  );

  const cy = 310;
  const barrel = group(
    turned(cy, [[470, 74], [1032, 74]], m.enamel),
    // lagging boards
    run(11, (i) => { const a = -1.25 + i * 0.25; return rod([474, cy + Math.sin(a) * 74.5, Math.cos(a) * 74.5], [1030, cy + Math.sin(a) * 74.5, Math.cos(a) * 74.5], 0.9, m.black); }),
    [484, 594, 742, 846, 952, 1024].map((x, i) => [hoop(x, cy, 74, 4.4, i % 2 ? m.silver : m.gold, 0, 1.6), hoop(x - 9, cy, 74, 1.3, m.silver), hoop(x + 9, cy, 74, 1.3, m.silver)]),
    [484, 594, 742, 846, 952].map((x) => rivets([[x, 252], [x, 372]], 12, 1.5, m.black, 76)),
    // handrail on stanchions, feed pipe, washout plugs
    tube([[476, 268, 84], [700, 267, 84], [900, 268, 84], [1124, 267, 84], [1138, 282, 84], [1140, 320, 80]], 2.6, m.silver, { seg: 90 }),
    [512, 620, 716, 812, 912, 1000, 1096].map((x) => [ball(x, 268, 4.6, m.gold, 82), rod([x, 268, 60], [x, 268, 86], 2, m.gold)]),
    tube([[500, 420, 70], [512, 392, 82], [540, 362, 84], [700, 356, 86], [880, 352, 86], [906, 336, 84], [908, 322, 74]], 4.4, m.steel, { seg: 80 }),
    lathe(908, [[4, 304], [9, 308], [6, 314], [11, 320], [11, 330], [5, 334]], m.silver, { z: 78 }),
    [560, 660, 790, 870].map((x) => [box(x - 4, 350, 8, 12, 8, m.silver, 84)]),
    // engraved builder's band on the barrel
    lining(770, 290, 62, 36, m.gold, 75, 1.2, 6),
    scrollwork(668, 322, 0.68, m.gold, 75),
    ball(801, 308, 6, m.gold, 75), [-1, 1].map((k) => acanthus([801 + k * 6, 308], [801 + k * 26, 308], 13, m.gold, { z: 75, lobes: 3 })),
  );

  const smoke = group(
    turned(cy, [[1030, 80], [1034, 82], [1112, 82], [1120, 81]], m.black),
    turned(cy, [[1120, 81], [1130, 79], [1138, 68], [1141, 50], [1146, 40], [1146, 20], [1150, 8], [1150, 0]], m.iron),
    hoop(1036, cy, 82, 4, m.silver), hoop(1116, cy, 82, 4.4, m.silver), hoop(1130, cy, 76, 2.4, m.gold),
    run(13, (i) => { const a = -1.3 + i * 0.215; return [ball(1044, cy + Math.sin(a) * 82, 2.3, m.silver, Math.cos(a) * 82), ball(1106, cy + Math.sin(a) * 82, 2.3, m.silver, Math.cos(a) * 82)]; }),
    run(5, (i) => rod([1132, cy - 50 + i * 25, 44], [1144, cy - 50 + i * 25, 40], 2.4, m.silver)),
    lathe3z(1076, 322, [[23, 0], [23, 4], [19, 7], [17, 4], [0.1, 4]], m.gold, 78),
    run(12, (i) => { const a = (i / 12) * TAU; return rod([1076 + Math.cos(a) * 5, 322 + Math.sin(a) * 5, 84], [1076 + Math.cos(a) * 15, 322 + Math.sin(a) * 15, 84], 1.5, m.silver, 0.6); }),
    ball(1076, 322, 5, m.silver, 84),
    // saddle
    plate3((s) => { s.m(1012, 384); s.q(1030, 392, 1030, 412); s.l(1124, 412); s.q(1124, 392, 1138, 380); s.l(1012, 384); }, 60, m.iron, { z: 8 }),
    // stays to the pilot deck
    rod([1124, 300, 60], [1168, 408, 60], 3, m.silver), rod([1118, 350, 66], [1148, 410, 66], 2.4, m.steel),
  );

  const stack = group(
    lathe(1080, [[42, 236], [40, 228], [33, 221], [29, 214], [28, 206]], m.iron),
    lathe(1080, [[28, 208], [28, 186], [31, 180], [31, 174], [27, 170], [29, 160], [38, 144], [52, 128], [64, 112], [71, 98], [74, 88]], m.deep, { smooth: false }),
    lathe(1080, [[72, 92], [80, 88], [82, 82], [76, 78], [78, 74], [70, 69], [60, 68], [54, 74]], m.silver, { smooth: false }),
    [[214, 31, 4], [177, 32, 3.4], [146, 38, 2], [112, 65, 2.2]].map(([y, R, k]) => { const o = ring(1080, y, R, k, m.silver); o.rotation.x = Math.PI / 2; return o; }),
    run(13, (i) => { const a = Math.PI * (0.02 + (i / 12) * 0.96); return tube([[1080 + Math.cos(a) * 30, 168, Math.sin(a) * 30], [1080 + Math.cos(a) * 40, 144, Math.sin(a) * 40], [1080 + Math.cos(a) * 66, 113, Math.sin(a) * 66]], 1.7, m.silver); }),
    run(9, (i) => { const a = Math.PI * (0.06 + (i / 8) * 0.88); return acanthus([1080 + Math.cos(a) * 28, 208], [1080 + Math.cos(a) * 33, 183], 15, m.gold, { z: Math.sin(a) * 30, lobes: 3 }); }),
    run(26, (i) => { const a = (i / 26) * Math.PI; return ball(1080 + Math.cos(a) * 78, 95, 2.8, m.gold, Math.sin(a) * 78); }),
  );

  const dome = (x, k, fin) =>
    group(
      lathe(x, [[45 * k, 244], [44 * k, 238], [36 * k, 230], [33 * k, 226], [36 * k, 222], [36 * k, 217], [31 * k, 213], [30 * k, 190], [31 * k, 186], [35 * k, 182], [35 * k, 178], [30 * k, 174], [29 * k, 166], [24 * k, 156], [14 * k, 149], [6 * k, 147]], m.silver, { smooth: false }),
      run(15, (i) => { const a = Math.PI * (i / 14); return rod([x + Math.cos(a) * 31 * k, 213, Math.sin(a) * 31 * k], [x + Math.cos(a) * 30.500 * k, 189, Math.sin(a) * 30.500 * k], 2, m.enamel); }),
      run(9, (i) => { const a = Math.PI * (0.05 + (i / 8) * 0.9); return [acanthus([x + Math.cos(a) * 32 * k, 226], [x + Math.cos(a) * 45 * k, 240], 15 * k, m.gold, { z: Math.sin(a) * 34 * k, lobes: 3 }), acanthus([x + Math.cos(a) * 30 * k, 174], [x + Math.cos(a) * 15 * k, 151], 12 * k, m.gold, { z: Math.sin(a) * 28 * k, lobes: 3 })]; }),
      run(15, (i) => { const a = Math.PI * (i / 14); return ball(x + Math.cos(a) * 36 * k, 180, 2.6 * k, m.gold, Math.sin(a) * 36 * k); }),
      fin,
    );
  const top = group(
    dome(690, 1, [lathe(690, [[6, 149], [3, 145], [8, 141], [10, 135], [7, 130], [2.5, 126], [4, 122], [0.5, 114]], m.gold), [-1, 1].map((k) => lathe(690 + k * 17, [[4, 158], [3, 142], [6, 138], [6, 132], [2, 128]], m.silver, { z: 10 }))]),
    dome(896, 0.86, [lathe(896, [[6, 149], [3, 145], [7, 140], [3, 134], [0.5, 126]], m.gold)]),
    tube([[924, 214, 30], [948, 226, 40], [958, 260, 66], [962, 330, 76], [968, 398, 70]], 2.8, m.silver, { seg: 40 }),
    // whistle and safety valve
    lathe(560, [[14, 240], [10, 234], [6, 230], [5, 214], [9, 210], [9, 188], [6, 184], [3, 180], [5, 176], [1, 172]], m.gold, { smooth: false }),
    lathe(530, [[12, 240], [8, 232], [4, 226], [4, 206], [7, 203], [7, 196], [2, 192]], m.silver, { smooth: false }),
    tube([[474, 216, 0], [510, 212, 0], [530, 214, 0]], 2, m.steel),
    // bell in its lyre
    [-1, 1].map((k) => [tube([[810 + k * 22, 240, 0], [810 + k * 32, 224, 0], [810 + k * 22, 204, 0], [810 + k * 30, 184, 0], [810 + k * 20, 172, 0], [810, 168, 0]], (t) => 4.2 - t * 1.4, m.gold, { seg: 50 }), volute(810 + k * 32, 230, 9, k > 0 ? Math.PI : 0, k, m.gold, { w: 2 }), box(810 + k * 26 - 9, 236, 18, 6, 30, m.silver, 0)]),
    lathe(810, [[3, 176], [5, 180], [10, 184], [13, 190], [14.500, 202], [17, 212], [24, 222], [26, 227], [23, 229], [18, 226]], m.silver, { smooth: true }),
    ball(810, 231, 5, m.iron), lathe(810, [[4, 170], [5, 164], [2, 160], [4, 156], [0.5, 150]], m.gold),
    rod([782, 186, 0], [838, 186, 0], 2.4, m.steel),
  );

  const lampBox = group(
    plate3((s) => { s.m(1148, 228); s.l(1148, 176); s.l(1194, 176); s.l(1194, 228); s.l(1148, 228); }, 40, m.deep, { z: -20, bevel: 2 }),
    lathe3z(1171, 202, [[21, 0], [21, 5], [18, 7], [17, 2]], m.gold, 22),
    lathe3z(1171, 202, [[17, 0], [12, 3], [0.1, 4]], m.lamp, 23),
    rod([1171, 186, 27], [1171, 218, 27], 1, m.black), rod([1155, 202, 27], [1187, 202, 27], 1, m.black),
    lining(1150, 179, 42, 46, m.silver, 23, 1, 4),
    box(1142, 226, 58, 6, 52, m.silver, 0), box(1143, 170, 56, 6, 50, m.silver, 0),
    plate3((s) => { s.m(1144, 171); s.q(1160, 166, 1163, 154); s.l(1179, 154); s.q(1182, 166, 1198, 171); s.l(1144, 171); }, 34, m.iron, { z: -17 }),
    lathe(1171, [[9, 154], [11, 150], [6, 146], [8, 141], [2, 136], [0.5, 128]], m.gold),
    turned(202, [[1194, 23], [1201, 25], [1204, 22], [1204, 18]], m.gold, { z: 0 }),
    turned(202, [[1202, 19], [1206, 14], [1207, 0]], m.lamp, { z: 0 }),
    // bracket
    tube([[1150, 234, 10], [1160, 250, 10], [1150, 268, 10], [1136, 276, 10]], 3.6, m.gold), volute(1176, 244, 12, Math.PI, 1, m.gold, { w: 2.6, z: 10 }),
    tube([[1194, 232, 8], [1186, 256, 8], [1160, 280, 8], [1140, 292, 8]], 2.8, m.gold),
    acanthus([1160, 262], [1190, 272], 12, m.gold, { z: 12, lobes: 3 }),
  );

  const chassis = group(
    box(296, 424, 872, 21, 166, m.black, 0, 3),
    tube([[296, 424, 86], [730, 423, 86], [1168, 424, 86]], 2.8, m.silver), tube([[296, 446, 85], [730, 446, 85], [1150, 446, 85]], 1.8, m.gold),
    rivets([[304, 435], [1160, 435]], 13, 1.9, m.silver, 84),
    // main frame seen through the wheels
    box(330, 456, 660, 17, 30, m.black, 20, 3),
    box(650, 446, 34, 58, 40, m.iron, 20, 4),
    plate3((s) => { s.m(626, 446); s.l(706, 446); s.l(698, 500); s.q(666, 512, 634, 500); s.l(626, 446); }, 40, m.black, { z: 0 }),
    [560, 770].map((x) => [
      // splasher with its brass beading
      plate3((s) => { s.m(x - 97, 425); s.c(x - 84, 388, x - 46, 368, x, 368); s.c(x + 46, 368, x + 84, 388, x + 97, 425); s.l(x - 97, 425); }, 20, m.deep, { z: 70, bevel: 1.5 }),
      run(9, (i) => { const a = Math.PI * (1.1 + i * 0.1); return rod([x + Math.cos(a) * 40, 424 + Math.sin(a) * 14, 91], [x + Math.cos(a) * 84, 424 + Math.sin(a) * 46, 91], 1.4, m.steel); }),
      tube([[x - 99, 424, 92], [x - 82, 392, 92], [x - 46, 372, 92], [x, 365, 92], [x + 46, 372, 92], [x + 82, 392, 92], [x + 99, 424, 92]], 3.6, m.gold, { seg: 60 }),
      tube([[x - 88, 424, 92], [x - 73, 398, 92], [x - 41, 380, 92], [x, 374, 92], [x + 41, 380, 92], [x + 73, 398, 92], [x + 88, 424, 92]], 1.3, m.silver, { seg: 60 }),
      box(x - 16, 440, 32, 50, 40, m.iron, 16), lathe3z(x, 464, [[18, 0], [18, 6], [10, 10], [0.1, 10]], m.steel, 36),
    ]),
    // nameplate between the splashers
    plate3((s) => { s.m(622, 392); s.q(665, 382, 708, 392); s.l(704, 418); s.q(665, 409, 626, 418); s.l(622, 392); }, 6, m.deep, { z: 90, bevel: 1.6 }),
    tube([[621, 391, 98], [665, 382, 98], [709, 391, 98], [704, 419, 98], [665, 410, 98], [626, 419, 98]], 1.7, m.gold, { closed: true, seg: 60 }),
    run(9, (i) => rod([632 + i * 8, 409 - Math.sin((i / 8) * Math.PI) * 5, 98], [634 + i * 8, 397 - Math.sin((i / 8) * Math.PI) * 5, 98], i % 3 ? 1.4 : 2, m.gold)),
    spring(665, 460, 48, m, 70),
    // brake hangers and rigging
    [[458, 1], [872, -1]].map(([x, k]) => [tube([[x + k * 6, 446, 60], [x, 470, 60], [x + k * 6, 502, 60]], 3.4, m.iron), plate3((s) => { s.m(x - 6, 462); s.q(x + k * 14, 480, x - 4, 506); s.l(x - 12 * k, 502); s.q(x, 480, x - 12 * k, 464); s.l(x - 6, 462); }, 14, m.steel, { z: 56 })]),
    rod([340, 508, 40], [872, 504, 40], 2.4, m.steel),
    // ash pan and injector plumbing under the cab
    plate3((s) => { s.m(336, 446); s.l(462, 446); s.l(448, 492); s.l(362, 492); s.l(336, 446); }, 60, m.black, { z: 0 }),
    rivets([[348, 456], [452, 456]], 11, 1.8, m.steel, 62),
    tube([[322, 446, 70], [324, 478, 74], [350, 490, 76], [392, 486, 76], [420, 470, 76], [440, 474, 76], [446, 446, 72]], 4.6, m.gold, { seg: 60 }),
    turned(480, [[372, 5], [376, 11], [392, 12], [396, 7], [410, 7], [414, 11], [420, 11], [424, 5]], m.silver, { z: 80 }),
    lathe(402, [[2, 458], [8, 462], [3, 467], [4, 474]], m.gold, { z: 82 }),
    tube([[362, 446, 60], [366, 500, 66], [400, 512, 66], [450, 498, 60]], 2.6, m.steel, { seg: 40 }),
    // cab steps
    [[300, 0], [340, 0]].map(([x]) => rod([x, 444, 80], [x + 2, 532, 80], 2.6, m.iron)),
    [474, 502, 530].map((y) => box(296, y, 50, 5, 30, m.steel, 80)),
  );

  const front = group(
    // cylinder, steam chest and motion
    turned(430, [[956, 14], [958, 26], [966, 33], [974, 33], [976, 30], [1090, 30], [1092, 33], [1102, 33], [1108, 27], [1110, 14], [1116, 12], [1118, 0]], m.enamel, { z: 70 }),
    [970, 1096].map((x) => [hoop(x, 430, 33, 2.6, m.silver, 70), run(9, (i) => { const a = -1.3 + i * 0.32; return ball(x, 430 + Math.sin(a) * 30, 2, m.gold, 70 + Math.cos(a) * 33); })]),
    [1000, 1033, 1066].map((x) => hoop(x, 430, 30.500, 1.5, m.gold, 70)),
    box(976, 388, 116, 18, 60, m.iron, 70, 3), box(972, 384, 124, 6, 66, m.silver, 70), rivets([[980, 397], [1090, 397]], 12, 2, m.silver, 101),
    lathe(1033, [[1, 366], [5, 370], [3, 375], [8, 379], [8, 386]], m.gold, { z: 84 }),
    scrollwork(1033, 428, 0.4, m.silver, 101),
    [414, 446].map((y) => box(852, y, 108, 5, 14, m.silver, 78)),
    turned(430, [[850, 3.4], [962, 3.4]], m.silver, { z: 78 }), box(880, 418, 30, 24, 20, m.steel, 82, 4), lathe3z(895, 430, [[7, 0], [7, 4], [0.1, 5]], m.gold, 92),
    box(846, 408, 10, 50, 24, m.iron, 76),
    turned(396, [[830, 2.6], [978, 2.6]], m.steel, { z: 74 }),
    // front truck
    tube([[936, 500, 40], [960, 474, 40], [1035, 464, 40], [1110, 474, 40], [1136, 500, 40]], blunt(5), m.iron, { flat: 2, seg: 70 }),
    tube([[944, 514, 40], [1035, 522, 40], [1128, 514, 40]], blunt(4), m.steel, { flat: 2, seg: 70 }),
    spring(1035, 480, 26, m, 46), rod([1035, 460, 40], [1035, 522, 40], 4, m.steel),
    [985, 1085].map((x) => [box(x - 14, 488, 28, 36, 40, m.iron, 30, 9), lathe3z(x, 506, [[14, 0], [14, 5], [9, 9], [0.1, 10]], m.silver, 52)]),
    // pilot deck and cowcatcher
    box(1112, 406, 74, 18, 170, m.enamel, 0, 3), tube([[1110, 406, 88], [1150, 405, 88], [1190, 406, 88]], 2.4, m.gold), rivets([[1118, 416], [1184, 416]], 10, 2, m.silver, 86),
    box(1144, 424, 50, 12, 150, m.iron, 0),
    run(10, (i, t) => tube([[1148 + t * 40, 430, 74 - t * 40], [1144 + t * 78, 476 + t * 6, 78 - t * 42], [1138 + t * 144, 540, 84 - t * 60]], (u) => 3.6 + u * 0.8, i % 3 ? m.steel : m.silver, { seg: 30 })),
    tube([[1128, 542, 88], [1200, 543, 60], [1286, 540, 14]], 6, m.iron), tube([[1128, 535, 90], [1200, 536, 62], [1284, 533, 16]], 1.8, m.gold),
    tube([[1146, 482, 80], [1186, 484, 60], [1228, 484, 38]], 2.6, m.gold),
    // coupler bar, flagstaff and pennant lamp
    tube([[1190, 426, 0], [1216, 436, 4], [1240, 460, 8], [1252, 486, 8]], blunt(5, false), m.black, { seg: 60 }),
    lathe(1180, [[5, 406], [3, 400], [2, 380], [2, 340], [1.6, 312]], m.silver, { z: 50, smooth: false }), ball(1180, 309, 4.4, m.gold, 50),
    [1118, 1140].map((x) => lathe(x, [[3, 406], [2, 400], [2, 388], [4, 384], [0.5, 380]], m.silver, { z: 80 })),
    lathe(1130, [[14, 390], [14, 384], [9, 380], [9, 352], [12, 350], [5, 342], [2, 336]], m.black, { z: 82 }), 
  );
  return group(tender, cab, barrel, smoke, stack, top, lampBox, chassis, front);
}

/** Glass lit from inside: hot at the lamp, sinking through ochre to brown at the frame. */
function lamplight(g, x, y, rx, ry) {
  g.save();
  g.translate(x, y);
  g.scale(rx * 1.25, ry * 1.25);
  const c = g.createRadialGradient(0.1, -0.1, 0.05, 0, 0, 1);
  [[0, "#fff6da"], [0.3, "#f7dc8c"], [0.6, "#dda040"], [0.85, "#a8622a"], [1, "#6b3a22"]].forEach((s) => c.addColorStop(...s));
  g.globalCompositeOperation = "multiply";
  g.fillStyle = c;
  g.fillRect(-0.8, -0.8, 1.6, 1.62);
  g.restore();
}

function wheel(spokes, driven) {
  const [m, c] = [mats(), 150];
  const spoke = (a) => {
    const at2 = (d, o = 0) => [c + Math.cos(a) * d - Math.sin(a) * o, c + Math.sin(a) * d + Math.cos(a) * o];
    return [
      tube([[...at2(24), 8], [...at2(70), 8], [...at2(124), 8]], (t) => (driven ? 6.4 : 8) - t * 2.4, m.steel, { flat: 0.8 }),
      tube([[...at2(110, -8), 6], [...at2(120), 7], [...at2(110, 8), 6]].map((p, i) => (i === 1 ? p : [...at2(124, i ? 11 : -11), 6])), 3.6, m.enamel),
      lathe3z(...at2(108), [[5.4, 0], [5, 4], [0.1, 6]], m.gold, 12),
      lathe3z(...at2(40), [[6.4, 0], [6, 3], [0.1, 5]], m.silver, 12),
    ];
  };
  return group(
    lathe3z(c, c, [[121, 0], [121, 10], [125, 15], [130, 13], [134, 13], [136, 17], [147, 17], [148, 12], [148, 0]], m.silver),
    ring(c, c, 130, 2.6, m.enamel, 14), ring(c, c, 134, 1.3, m.gold, 17), ring(c, c, 123, 1.8, m.gold, 13),
    run(driven ? 32 : 20, (i, _t, a = ((i + 0.5) / (driven ? 32 : 20)) * TAU) => ball(c + Math.cos(a) * 142, c + Math.sin(a) * 142, 1.8, m.black, 17)),
    run(spokes, (i) => spoke(((i + 0.5) / spokes) * TAU)),
    lathe3z(c, c, [[34, 0], [34, 12], [30, 17], [25, 17], [23, 22], [17, 23], [15, 18], [10, 18], [8, 24], [0.1, 25]], m.silver),
    ring(c, c, 28, 1.8, m.gold, 18), run(8, (i, _t, a = (i / 8) * TAU) => ball(c + Math.cos(a) * 20, c + Math.sin(a) * 20, 2.6, m.gold, 24)),
    driven && [
      plate3((s) => {
        run(25, (i, t) => { const a = Math.PI - 0.92 + t * 1.84; return s[i ? "l" : "m"](c + Math.cos(a) * 122, c + Math.sin(a) * 122); });
        run(25, (i, t) => { const a = Math.PI + 0.92 - t * 1.84; const d = 122 - 36 * Math.sin(t * Math.PI) ** 0.45; return s.l(c + Math.cos(a) * d, c + Math.sin(a) * d); });
      }, 10, material("enamel", { color: 0x1a2560, metalness: 0.1, roughness: 0.75, envMapIntensity: 0.4 }), { z: 10 }),
      tube(run(13, (_i, t) => { const a = Math.PI - 0.8 + t * 1.6; const d = 114 - 21 * Math.sin(t * Math.PI) ** 0.45; return [c + Math.cos(a) * d, c + Math.sin(a) * d, 23]; }), 1.4, m.gold),
      run(7, (_i, t) => { const a = Math.PI - 0.6 + t * 1.2; return ball(c + Math.cos(a) * 112, c + Math.sin(a) * 112, 2.8, m.silver, 23); }),
      plate3((s) => { s.m(176, 132); s.q(200, 134, 212, 130); s.c(238, 130, 238, 170, 212, 170); s.q(200, 166, 176, 168); s.l(176, 132); }, 12, material("iron", { color: 0x2c3666, metalness: 0.4, roughness: 0.7, envMapIntensity: 0.6 }), { z: 8 }), tube([[180, 137, 22], [204, 139, 22], [214, 135, 22]], 1.4, m.silver), tube([[180, 163, 22], [204, 161, 22], [214, 165, 22]], 1.4, m.silver),
      lathe3z(212, 150, [[17, 0], [17, 6], [13, 9], [11, 6], [8, 6], [7, 14], [0.1, 15]], m.gold, 20),
    ],
  );
}
const wheelPlate = (spokes, driven) => {
  const [w, h, res, k] = [300, 300, 0.95, 2.6];
  let img = grade(expose(wheel(spokes, driven), w, h, { res: res * k, keyDir: [0, 0, 1], key: 0.62, dome: 0.4, rim: 0.12, env: 0.75 }), { contrast: 1.25, gold: 0.8, amount: 0.4 });
  img = rough(img, { seed: spokes, k, wander: 1.1, local: 0.7, radius: 8, line: 1.6, ink: 1.2, blotch: 26, tint: 0.2 });
  img = resize(img, Math.round(w * res), Math.round(h * res));
  // every pull goes round the tyre or out along a spoke, broad under narrow
  const c = 150;
  const turn = (R, from) => run(90, (_i, t) => { const q = from + t * TAU * 1.3; return [c + Math.cos(q) * R, c + Math.sin(q) * R]; });
  const round = (R, lanes, wide, lo, hi, over = {}) => [0, 1].map((k) => ({ path: turn(R, k * 2.6 + R), wide, lanes, long: [0.1, 0.3], w: [lo, hi], streaks: 0.2, ...over }));
  const rays = run(spokes, (i) => ((i + 0.5) / spokes) * TAU).map((q) => (o) => [[c + Math.cos(q) * 32 - Math.sin(q) * o, c + Math.sin(q) * 32 + Math.cos(q) * o], [c + Math.cos(q) * 78 - Math.sin(q) * o * 0.85, c + Math.sin(q) * 78 + Math.cos(q) * o * 0.85], [c + Math.cos(q) * 122 - Math.sin(q) * o * 0.6, c + Math.sin(q) * 122 + Math.cos(q) * o * 0.6]]);
  const runs = [
    ...round(123, 4, 3, 4, 6), ...round(130, 5, 5, 5, 8), ...round(141, 6, 11, 8, 12),
    // the tyre: a turning edge on either side, then light and shade drawn along it
    ...round(146.5, 13, 1, 2.4, 3.8, { long: [0.03, 0.11], tones: ["#4a5088", "#2c3264", "#7a5f48", "#6c72ae"] }), ...round(136.8, 12, 0.8, 2, 3.4, { long: [0.03, 0.1], tones: ["#54508a", "#8a6236", "#343a70"] }),
    ...round(143.5, 7, 3, 2.5, 5, { long: [0.03, 0.1], tones: ["#b4b9de", "#c4b6cc", "#a3abd8", "#d2c7ba"] }), ...round(141.5, 11, 4.5, 3.5, 7, { long: [0.04, 0.12], tones: ["#f6f2e6", "#ece8e4", "#fdfaf0", "#e2dfe8"] }),
    ...round(141.5, 10, 8, 1.2, 2.4, { long: [0.02, 0.08], tones: ["#8f98d0", "#a58fb4", "#c9a878", "#5a60a0"] }),
    ...round(123, 4, 2, 2, 3.4, { gain: 16 }), ...round(134, 5, 1, 2, 3, { gain: 14 }),
    ...round(30, 3, 6, 5, 8, { long: [0.2, 0.5] }), ...round(18, 2, 8, 5, 7, { long: [0.2, 0.5] }), ...round(28, 3, 2, 2, 3, { long: [0.2, 0.5], gain: 20 }),
    ...rays.flatMap((at) => [
      { path: at(0), lanes: 1, long: [0.8, 1], w: [6, 9], streaks: 0.3 },
      { path: at(3), wide: 1, lanes: 1, long: [0.5, 0.9], w: [2.5, 4], gain: -24, streaks: 0 },
      { path: at(-2), wide: 1.5, lanes: 2, long: [0.4, 0.9], w: [2.5, 4.2], gain: 26, streaks: 0 },
    ]),
  ];
  return brushed(w, h, img, [
    { w: 14, len: [3, 7], tol: 0, gap: 0.78, jitter: 12, bristles: 1 },
    { w: 6, len: [4, 10], tol: 150, gap: 1.6, jitter: 12, bristles: 1 },
  ], { runs, skip: (x, y) => Math.hypot(x - c, y - c) > 136, sigma: 3, edge: 0.5, bright: 82, cut: { long: [20, 90], thick: [1.5, 5], min: 20 } });
};

/** Passengers, cut in ink: a hat and shoulders is all a lit window gives you. */
function sitter(x, base, hat, dir, m, r) {
  const s = r.range(0.98, 1.1);
  const p = (dx, dy) => [x + dx * s * dir, base + dy * s];
  const body = plate3((g) => { g.m(...p(-19, 0)); g.c(...p(-20, -22), ...p(-13, -30), ...p(-4, -34)); g.l(...p(5, -33)); g.c(...p(15, -28), ...p(18, -14), ...p(17, 0)); g.l(...p(-19, 0)); }, 3, m.ink, { bevel: 0.6, z: 4 });
  const head = plate3((g) => { g.m(...p(-6, -33)); g.c(...p(-13, -42), ...p(-11, -57), ...p(0, -57)); g.c(...p(7, -57), ...p(8, -50), ...p(8, -47)); g.l(...p(11.500, -43)); g.l(...p(8, -41)); g.q(...p(8, -35), ...p(3, -36)); g.l(...p(4, -31)); g.l(...p(-6, -33)); }, 3, m.ink, { bevel: 0.4, z: 4 });
  const poly = (...pts) => plate3((g) => pts.forEach((q, i) => g[i ? "l" : "m"](...p(...q))), 3, m.ink, { bevel: 0.5, z: 5 });
  const hats = {
    top: [poly([-14, -52], [13, -54], [13, -51], [-14, -49]), poly([-9, -52], [-10, -73], [8, -74], [8, -53])],
    bowler: [poly([-14, -52], [13, -53], [12, -50], [-13, -49]), poly([-10, -51], [-9, -61], [-3, -65], [4, -65], [9, -60], [9, -52])],
    bonnet: [poly([-16, -40], [-15, -56], [-6, -66], [6, -66], [13, -58], [9, -54], [-4, -57], [-8, -40]), acanthus(p(-8, -62), p(-22, -76), 10, m.ink, { z: 6 }), acanthus(p(-2, -64), p(-4, -82), 9, m.ink, { z: 6 })],
    bun: [ball(...p(-10, -58), 5.5 * s, m.ink, 5)],
    none: [],
  };
  return group(body, head, hats[hat]);
}

function coach() {
  const m = mats();
  const r = rng(23);
  const cloth = material("petal", { color: 0x5a3a52 });
  const wins = run(8, (i) => 81 + i * 94);
  const hats = ["top", "bonnet", null, "bowler", "bun", "top", null, "bonnet"];
  const body = group(
    plate3((s) => { s.m(58, 326); s.l(58, 104); s.l(842, 104); s.l(842, 326); s.l(58, 326); }, 8, m.enamel, { z: 70, holes: wins.map((x) => arched(x, 136, 60, 92)) }),
    box(62, 124, 776, 116, 4, m.lamp, -20, 1),
    // inside: luggage rack, hanging lamps, seat backs, people
    wins.map((x, i) => [
      plate3((s) => { s.m(x - 14, 236); s.l(x - 14, 206); s.q(x - 10, 196, x - 1, 206); s.l(x + 2, 236); s.l(x - 14, 236); }, 4, m.ink, { z: 0 }),
      hats[i] && sitter(x + r.range(26, 34), 234, hats[i], i % 3 ? 1 : -1, m, r),
      i % 3 === 2 && [rod([x + 30, 138, 10], [x + 30, 152, 10], 1, m.ink), lathe(x + 30, [[3, 151], [9, 158], [10, 161], [1, 161]], m.ink, { z: 10 }), plate3((s) => { s.m(x + 24, 236); s.l(x + 20, 214); s.l(x + 36, 210); s.l(x + 58, 216); s.l(x + 54, 236); s.l(x + 24, 236); }, 3, m.ink, { z: 4 })],
      // curtains, looped back
      [-1, 1].map((k) => run(4, (j) => { const e = k < 0 ? x + 1 + j * 3.6 : x + 59 - j * 3.6; const inn = k < 0 ? 1 : -1; return tube([[e, 134, 40], [e + inn * j * 1.6, 160, 40 + j], [k < 0 ? x + 2 + j * 1.1 : x + 58 - j * 1.1, 194, 42], [e - inn * j * 1.4, 232, 40]], (t) => 2.8 - 1.2 * Math.sin(t * 3.1), cloth, { sides: 8 }); })),
      tube([[x - 1, 140, 44], [x + 14, 147, 46], [x + 30, 142, 46], [x + 46, 147, 46], [x + 61, 140, 44]], 2.4, cloth),
      // surround
      tube(archLine(x - 3, 133, 66, 97, 80), 3, m.gold, { seg: 60 }), tube(archLine(x + 3, 139, 54, 91, 79), 1.3, m.silver, { seg: 60 }),
      rod([x + 2, 176, 72], [x + 58, 176, 72], 2, m.black), rod([x + 30, 136, 72], [x + 30, 176, 72], 1.2, m.black),
      box(x - 7, 229, 74, 6, 16, m.silver, 80), run(6, (j) => ball(x - 2 + j * 12.8, 238, 1.8, m.gold, 82)),
      acanthus([x + 30, 139], [x + 30, 120], 14, m.gold, { z: 80, lobes: 3 }), [-1, 1].map((k) => volute(x + 30 + k * 16, 129, 6, k > 0 ? Math.PI : 0, -k, m.gold, { w: 1.4, z: 80 })),
      // lower panel
      lining(x - 5, 249, 70, 56, m.gold, 79, 1.4, 8), lining(x, 254, 60, 46, m.silver, 79, 0.7, 6),
      i % 2 ? scrollwork(x + 30, 278, 0.36, m.gold, 80) : [lathe3z(x + 30, 277, [[15, 0], [15, 2], [12, 4], [10, 2], [0.1, 2]], m.silver, 79), run(8, (j, _t, a = (j / 8) * TAU) => acanthus([x + 30, 277], [x + 30 + Math.cos(a) * 11, 277 + Math.sin(a) * 11], 6, m.gold, { z: 82, lobes: 2 })), [-1, 1].map((k) => acanthus([x + 30 + k * 13, 282], [x + 30 + k * 27, 270], 9, m.gold, { z: 79, lobes: 3 }))],
    ]),
    // pilasters and sconces between the windows
    run(9, (i) => { const x = 64 + i * 94 + (i === 0 ? 2 : 0) + (i === 8 ? -2 : 0); return [box(x - 5, 112, 10, 212, 8, m.deep, 80, 2), box(x - 7, 240, 14, 6, 10, m.silver, 82), box(x - 7, 312, 14, 8, 10, m.silver, 82), acanthus([x, 138], [x, 114], 13, m.gold, { z: 85, lobes: 3 }), rivets([[x, 252], [x, 310]], 9, 1.3, m.silver, 85), i % 2 === 0 && [tube([[x, 196, 84], [x, 204, 92], [x, 196, 98], [x, 188, 98]], 1.6, m.gold), lathe(x, [[2, 192], [6, 188], [7, 180], [6, 170], [3, 166], [4, 164], [1, 158]], m.lamp, { z: 98 }), lathe(x, [[6.500, 170], [4, 165], [3, 161], [0.5, 156]], m.gold, { z: 99 }), ball(x, 194, 2.600, m.gold, 98)]]; }),
    // letterboard, cornice, sill
    box(56, 106, 788, 11, 10, m.deep, 80, 2), tube([[52, 118, 84], [450, 118.5, 84], [848, 118, 84]], 1.8, m.gold), box(50, 318, 800, 10, 14, m.silver, 80, 3), tube([[50, 332, 86], [450, 332, 86], [850, 332, 86]], 1.6, m.gold),
    box(56, 242, 788, 4, 8, m.silver, 80, 1),
    run(27, (i) => [ball(76 + i * 28.800, 112, 1.700, m.gold, 86)]),
  );
  const roof = group(
    surface2((u, v) => { const a = v * 1.35; return [12 + u * 876 + (u - 0.5) * -14 * v, 106 - Math.sin(a) * 44, 96 - (1 - Math.cos(a)) * 70]; }, m.deep),
    tube([[10, 106, 98], [450, 107, 98], [890, 106, 98]], 3.4, m.silver), tube([[14, 100, 98], [450, 101, 98], [886, 100, 98]], 1.2, m.gold),
    run(30, (i) => tube([[24 + i * 29.400, 103, 98], [27 + i * 29.100, 86, 92], [32 + i * 28.800, 68, 74]], 1, m.steel)),
    run(58, (i) => ball(16 + i * 15.200, 111, 2.400, m.gold, 97)),
    // clerestory
    box(94, 38, 712, 28, 60, m.enamel, 0, 2), box(96, 40, 708, 24, 4, m.black, 28),
    run(15, (i) => { const x = 108 + i * 46.500; return [plate3(arched(x, 41, 30, 19), 3, m.lamp, { z: 31, bevel: 0.5 }), tube(archLine(x - 1.500, 39.500, 33, 21, 34), 1.700, m.gold, { seg: 30 }), rod([x + 15, 41, 35], [x + 15, 60, 35], 1, m.black), box(x + 34, 38, 6, 25, 6, m.silver, 32, 1.500)]; }),
    plate3((s) => { s.m(82, 39); s.q(92, 30, 128, 28); s.l(772, 28); s.q(808, 30, 818, 39); s.l(82, 39); }, 70, m.deep, { z: -30 }),
    tube([[80, 40, 42], [450, 40.5, 42], [820, 40, 42]], 2.4, m.silver),
    [160, 330, 570, 740].map((x) => lathe(x, [[4, 30], [4, 26], [13, 24], [15, 20], [9, 16], [3, 14], [0.5, 9]], m.iron, { smooth: false })),
    [240, 450, 660].map((x) => [lathe(x, [[9, 30], [7, 24], [11, 21], [12, 18], [2, 14]], m.silver)]),
    [70, 830].map((x) => [lathe(x, [[12, 84], [9, 76], [9, 58], [14, 54], [15, 50], [4, 42], [0.5, 38]], m.iron, { z: 40, smooth: false })]),
  );
  const ends = [0, 1].map((e) => {
    const X = (x) => (e ? 900 - x : x);
    return group(
      box(e ? 842 : 20, 318, 38, 12, 130, m.black, 0), 
      [24, 52].map((x) => rod([X(x), 108, 60], [X(x), 320, 60], 2.4, m.silver)),
      tube([[X(22), 262, 66], [X(40), 259, 66], [X(58), 262, 66]], 2.600, m.gold), tube([[X(22), 308, 66], [X(58), 308, 66]], 1.800, m.silver),
      run(5, (i) => rod([X(26 + i * 7), 262, 66], [X(26 + i * 7), 318, 66], 1.200, m.steel)), volute(X(40), 284, 11, e ? 0 : Math.PI, e ? 1 : -1, m.gold, { w: 2.200, z: 70 }),
      volute(X(34), 124, 13, Math.PI / 2, e ? 1 : -1, m.gold, { w: 2.200, z: 66 }), 
      lathe(X(38), [[2, 122], [6, 128], [9, 134], [10, 146], [7, 154], [2, 158]], m.lamp, { z: 66 }), lathe(X(38), [[10, 134], [6, 128], [3, 122], [1, 114]], m.gold, { z: 67 }), ring(X(38), 143, 9.500, 1, m.gold, 72),
      [332, 350].map((y) => box(e ? 846 : 16, y, 38, 5, 30, m.steel, 70)), [18, 50].map((x) => rod([X(x), 322, 80], [X(x), 354, 80], 2, m.iron)),
      tube([[X(20), 330, 0], [X(8), 336, 0], [X(4), 330, 0], [X(8), 324, 0]], 4, m.iron),
    );
  });
  const under = group(
    box(40, 330, 820, 14, 120, m.black, 0, 3), rivets([[48, 337], [852, 337]], 14, 1.700, m.steel, 61),
    [[270, 0], [270, 12]].map(([x, d]) => tube([[x, 342, 50 + d], [330, 366 + d * 0.4, 50 + d], [450, 368 + d * 0.4, 50 + d], [570, 366 + d * 0.4, 50 + d], [900 - x, 342, 50 + d]], 2.200, m.steel, { seg: 60 })),
    [340, 560].map((x) => rod([x, 342, 40], [x, 370, 60], 3, m.iron)), box(372, 344, 96, 22, 50, m.iron, 20, 4), rivets([[380, 350], [460, 350]], 10, 1.500, m.silver, 46), turned(356, [[486, 3], [490, 9], [538, 9], [542, 3], [556, 3]], m.iron, { z: 40 }),
    [163, 737].map((c) => [
      tube([[c - 92, 352, 30], [c - 60, 340, 30], [c, 336, 30], [c + 60, 340, 30], [c + 92, 352, 30]], blunt(4.6), m.iron, { flat: 2, seg: 70 }), tube([[c - 88, 362, 30], [c - 40, 374, 30], [c + 40, 374, 30], [c + 88, 362, 30]], blunt(4), m.steel, { flat: 2, seg: 70 }),
      spring(c, 350, 30, m, 40), box(c - 6, 338, 12, 42, 20, m.iron, 30),
      [-43, 43].map((d) => [box(c + d - 13, 340, 26, 32, 30, m.iron, 26, 8), lathe3z(c + d, 356, [[12, 0], [12, 4], [8, 8], [0.1, 9]], m.silver, 42)]),
      [-1, 1].map((k) => [tube([[c + k * 92, 340, 40], [c + k * 90, 360, 40], [c + k * 92, 378, 40]], 3, m.steel)]),
    ]),
  );
  return group(body, roof, ends, under);
}
const surface2 = (f, mat) => surface(f, 60, 14, mat);

const MOON = [P.bone, P.ash, P.periwinkle, P.periwinkle, P.slate];
const HOLLOW = [P.void, P.midnight, P.plum, P.navy];
const EMBER = [P.ochre, P.gold, P.sienna, P.umber];

export default {
  "wheel-drive": () => wheelPlate(16, true),
  "wheel-bogie": () => wheelPlate(10, false),
  carriage() {
    const [w, h, res, k] = [900, 400, 1.35, 2];
    let img = grade(expose(coach(), w, h, { res: res * k, key: 1.35, dome: 0.85, warm: 0xe9edff }), { contrast: 1.16, gold: 0.75, amount: 0.4 });
    const lamps = (g) => {
      for (let i = 0; i < 8; i++) lamplight(g, 111 + i * 94, 180, 30, 50);
      for (let i = 0; i < 15; i++) lamplight(g, 123 + i * 46.5, 52, 15, 11);
      g.globalCompositeOperation = "overlay";
      for (let i = 0; i < 8; i++) glow(g, 111 + i * 94, 246, 52, P.gold, 0.75);
      for (let i = 0; i < 5; i++) glow(g, 66 + i * 188, 176, 34, P.straw, 0.8);
      glow(g, 38, 150, 40, P.gold, 0.8);
      glow(g, 862, 150, 40, P.gold, 0.8);
    };
    const settle = (study) => resize(rough(glaze(study, res * k, lamps), { seed: 14, k, local: 0.5, radius: 9, wander: 1.5, line: 1.7, ink: 1, tint: 0.24, blotch: 20 }), Math.round(w * res), Math.round(h * res));
    const lines = settle(img);
    img = settle(glaze(img, res * k, (g) => {
      const r = rng(9);
      dry(g, r, [[20, 92], [450, 90], [880, 92]], 20, 420, MOON, { alpha: [0.08, 0.5], w: [0.5, 2.6], len: [0.04, 0.2] });
      dry(g, r, [[40, 74], [860, 74]], 12, 200, HOLLOW, { alpha: [0.1, 0.5], w: [0.6, 3], len: [0.03, 0.14] });
      dry(g, r, [[100, 33], [800, 33]], 6, 160, MOON, { alpha: [0.1, 0.6], len: [0.03, 0.14] });
      for (let i = 0; i < 9; i++) {
        const x = 60 + i * 94;
        dry(g, r, [[x - 10, 316], [x + 60, 246]], 44, 60, MOON, { alpha: [0.05, 0.36], w: [0.5, 2.6], len: [0.15, 0.5] });
        dry(g, r, [[x + 30, 318], [x + 80, 260]], 24, 40, HOLLOW, { alpha: [0.1, 0.5], w: [1, 4], len: [0.1, 0.4] });
      }
      dry(g, r, [[60, 314], [840, 314]], 8, 200, EMBER, { alpha: [0.1, 0.6], len: [0.03, 0.12] });
    }, { gilt: true }));
    const bays = run(8, (i) => 81 + i * 94);
    const runs = [
      // the roof in long sweeps, the rails and sill along their length, each panel dragged across its field
      { path: [[14, 78], [450, 77], [886, 78]], wide: 46, lanes: 40, long: [0.07, 0.2], w: [8, 15], gain: 8 },
      { path: [[14, 96], [450, 96], [886, 96]], wide: 12, lanes: 18, long: [0.07, 0.2], w: [5, 9], gain: 26, turn: 120 },
      { path: [[90, 33], [810, 33]], wide: 7, lanes: 9, long: [0.08, 0.2], w: [4, 8] },
      { path: [[44, 337], [856, 337]], wide: 12, lanes: 16, long: [0.06, 0.18], w: [6, 10] },
      ...run(30, (i) => ({ path: [[24 + i * 29.4, 102], [27 + i * 29.1, 86], [32 + i * 28.8, 68]], long: [0.6, 0.95], w: [2, 3.6], tones: ["#5a68b8", "#7f8bd0", "#2c3a80", "#a9b2e0"] })),
      ...bays.map((x) => ({ path: [[x - 2, 302], [x + 62, 252]], wide: 50, lanes: 8, long: [0.3, 0.75], w: [6, 11], gain: 4 })),
      ...run(9, (i) => ({ path: [[64 + i * 94, 118], [64 + i * 94, 238]], wide: 16, lanes: 4, long: [0.25, 0.6], w: [6, 10] })),
    ];
    const globes = [...run(5, (i) => [64 + i * 188 + (i === 0 ? 2 : i === 4 ? -2 : 0), 179, 5.5, 11]), [38, 142, 8, 14], [862, 142, 8, 14]];
    const chased = [...run(4, (i) => scrolls(205 + i * 188, 278, 0.36, GILT)), ...globes.map((g) => globe(...g))].flat();
    const skip = (x, y) => (y > 63 && y < 98) || globes.some(([gx, gy, r, tall]) => Math.abs(x - gx) < r + 3 && Math.abs(y - gy) < tall + 5) || (y > 266 && y < 292 && (((x - 205) % 188) + 282) % 188 > 64 && (((x - 205) % 188) + 282) % 188 < 124);
    return brushed(w, h, img, [
      { w: 22, len: [3, 8], tol: 0, gap: 0.84, jitter: 9, bristles: 4 },
      { w: 11, len: [4, 10], tol: 50, gap: 1.05, jitter: 12, bristles: 2 },
      { w: 5.6, len: [4, 12], tol: 104, gap: 1.35, jitter: 11, bristles: 1 },
      { w: 3.4, len: [4, 14], tol: 170, gap: 2.2, jitter: 8, bristles: 1 },
    ], { lines, runs, detail: (_x, y) => (y > 345 * res ? 1.4 : y > 120 * res && y < 232 * res ? 0.85 : 1.2), skip, bright: 80, cut: { mix: 0.5 }, chased, panes: [...bays.map((x) => [x + 3, 140, 54, 87]), ...run(15, (i) => [109 + i * 46.5, 42, 28, 18])] });
  },
  /** Billows as a height field, moonlit from the upper left, furnace-lit from below. */
  puff() {
    const [w, h, res] = [300, 300, 1.05];
    const n = noise2(33);
    const r = rng(27);
    // laid out by hand: a crown, two shoulders, a trailing skirt
    const lobes = [[122, 130, 50], [178, 116, 46], [150, 172, 52], [204, 162, 48], [94, 174, 46], [108, 90, 38], [152, 82, 40], [214, 110, 36], [234, 146, 26], [72, 136, 34], [118, 212, 40], [176, 218, 36], [212, 198, 34], [68, 192, 26], [190, 74, 26], [142, 134, 46], [84, 108, 24]].map(([x, y, a]) => [x + r.range(-3, 3), y + r.range(-3, 3), a]);
    const height = (px, py) => {
      const x = px + 22 * n.fbm(px / 70, py / 70, 2);
      const y = py + 22 * n.fbm(px / 70 + 8, py / 70 - 5, 2);
      let z = 0;
      for (const [cx, cy, R] of lobes) {
        const d = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (R * R);
        if (d > 0) z += (Math.sqrt(d) * R * 0.9 + Math.max(0, 70 - Math.hypot(cx - 150, cy - 150)) * 0.12 * d) ** 9;
      }
      return z ** (1 / 9);
    };
    const tone = ramp([[0, "#232a6c"], [0.2, "#4a4a9c"], [0.4, "#7a72c2"], [0.58, "#949fe6"], [0.76, "#c3c8ec"], [0.9, "#e9e4dc"], [1, "#fbf8ef"]]);
    const cloud = (grow, cutoff, fade) =>
      field(w * res, h * res, (qx, qy) => {
        const [x, y] = [150 + (qx / res - 150) / grow, 150 + (qy / res - 150) / grow];
        const z = height(x, y);
        const dx = (height(x + 3, y) - height(x - 3, y)) / 6;
        const dy = (height(x, y + 3) - height(x, y - 3)) / 6;
        const l = Math.hypot(dx, dy, 1.1);
        const lit = Math.max(0, (dx * 0.5 + dy * 0.62 + 0.62) / l);
        const curls = n.fbm(x / 26 + dy * 0.9, y / 26 - dx * 0.9, 3);
        const pit = Math.max(0, (height(x + 9, y) + height(x - 9, y) + height(x, y + 9) + height(x, y - 9)) / 4 - z) / 9;
        let c = tone(Math.max(0, Math.min(1, 0.18 + lit * 0.72 - pit * 0.9 + curls * 0.2 - Math.max(0, y - 150) / 480)));
        const under = Math.max(0, -dy / l) * Math.max(0, (y - 110) / 130);
        c = blend(c, n.fbm(x / 26, y / 40, 2) > -0.05 ? P.ochre : P.blush, under * 0.85);
        c = blend(c, P.teal, Math.max(0, n.fbm(x / 40 + 5, y / 30, 3)) * 0.35);
        c = blend(c, P.periwinkle, Math.max(0, 1 - z / 26) * fade);
        return [...c, z > cutoff + 8 * n.fbm(x / 13, y / 13, 2) ? 255 : 0];
      });
    const flow = (x, y) => { const [u, v] = [x / res, y / res]; return Math.atan2(height(u + 4, v) - height(u - 4, v), -(height(u, v + 4) - height(u, v - 4))) + 0.35; };
    const over = { brush: true, accents: ACCENT.bloom, accentRate: 0.24, accentMix: 0.4, flow, flowWeight: 2.4, edge: 0.22, sigma: 4, quant: 14 };
    // wisps first, thin and wide apart, then the body of the smoke
    const veil = (grow, cutoff, seed, gap, wide) => paint(cloud(grow, cutoff, 0.7), { ...over, layers: [{ w: wide, len: [4, 8], tol: 0, gap, jitter: 13, bristles: 2 }], seed });
    const [far, near] = [veil(1.13, 9, 5, 0.95, 15), veil(1.06, 9, 9, 0.85, 14)];
    const img = cloud(0.98, 22, 0.35);
    const body = paint(img, { ...over, seed: 11, layers: [
      { w: 24, len: [3, 6], tol: 0, gap: 0.62, jitter: 10, bristles: 5 },
      { w: 13, len: [4, 8], tol: 38, gap: 0.9, jitter: 12, bristles: 3 },
      { w: 6, len: [4, 10], tol: 66, gap: 1.4, jitter: 11, bristles: 1 },
    ] });
    // each billow is closed with a few loaded pulls that roll round it with the smoke
    const e = easel(img, { seed: 12, quant: 12, accents: ACCENT.bloom, accentRate: 0.2, accentMix: 0.35, slack: 3, punch: 0.12 });
    const q = e.r;
    const roll = (x, y, long) => {
      const line = [[x, y]];
      for (let k = 0; k < long; k += 5) {
        const t = flow(x, y);
        [x, y] = [x + Math.cos(t) * 5, y + Math.sin(t) * 5];
        line.push([x, y]);
      }
      return line;
    };
    for (const [count, wide, long, gain] of [[80, [9, 16], [40, 90], 0], [50, [4, 8], [30, 80], 9]])
      for (let k = 0; k < count; k++) {
        const [cx, cy, R] = q.pick(lobes);
        const [t, d] = [q() * TAU, R * q.range(0.35, 1)];
        e.stroke(roll((cx + Math.cos(t) * d) * res, (cy + Math.sin(t) * d) * res, q.range(...long)), q.range(...wide), { turn: 95, streaks: gain ? 0 : 1, jitter: 8, gain });
      }
    // then the round of every billow that shows: its shade below, its light over the crown
    const mine = (i, x, y) => { const z = ([cx, cy, R]) => { const d = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (R * R); return d > 0 ? Math.sqrt(d) * R : -9; }; return lobes.every((l, j) => j === i || z(l) < z(lobes[i]) + 3); };
    const sweep = (i, a, b, k, tones, wide, mix) => {
      const [cx, cy, R] = lobes[i];
      const line = [];
      for (let t = 0; t <= 1; t += 5 / (R * Math.abs(b - a))) {
        const [x, y] = [cx + Math.cos(a + (b - a) * t) * R * (k - t * 0.1), cy + Math.sin(a + (b - a) * t) * R * (k - t * 0.1)];
        const [u, v] = [Math.round(x * res), Math.round(y * res)];
        if (mine(i, x, y) && img.data[(v * img.width + u) * 4 + 3]) line.push([x * res, y * res]);
        else if (line.length) break;
      }
      if (line.length < 4) return;
      const [u, v] = line[line.length >> 1].map(Math.round);
      const c = blend([...img.data.subarray((v * img.width + u) * 4, (v * img.width + u) * 4 + 3)], q.pick(tones), mix * q.range(0.7, 1.2));
      e.work.lay(line, `#${c.map((n) => Math.max(0, Math.min(255, Math.round((n + q.gauss() * 7) / 10) * 10)).toString(16).padStart(2, "0")).join("")}`, wide * q.range(0.8, 1.2));
    };
    for (const [i, [, cy, R]] of lobes.entries()) {
      const low = Math.max(0, (cy - 120) / 100);
      for (const k of [0.88, 0.66]) sweep(i, q.range(1.9, 2.7), q.range(0.5, 1.1), k, low > 0.6 ? ["#c99a5a", "#7a6ab4", "#d8a48c"] : ["#6a62b4", "#7f7ac8", "#8a6fb0"], R * 0.17, 0.2);
      for (const [k, wide, mix] of [[0.62, 0.24, 0.35], [0.74, 0.2, 0.45], [0.9, 0.22, 0.7], [0.86, 0.09, 0.95]]) sweep(i, q.range(3, 3.5), q.range(5.2, 5.9), k, ["#f3eee2", "#fbf8ef", "#dfe2f6"], R * wide, mix * (1 - low * 0.55));
    }
    const veils = [[far, 0.22], [near, 0.42]].map(([v, o]) => `<g opacity="${o}">${pack(v.body)}</g>`).join("");
    return { svg: plate(w, h, res, veils, pack(body.body), e.work.svg()), study: img, count: body.count + far.count + near.count + e.work.count };
  },
  loco() {
    const [w, h, res, k] = [1300, 560, 1.3, 2];
    let img = grade(expose(locomotive(), w, h, { res: res * k, key: 1.35, dome: 0.85, warm: 0xe9edff }), { contrast: 1.16, gold: 0.75, amount: 0.4 });
    const lamps = (g) => {
      for (const x of [351, 423]) lamplight(g, x, 226, 25, 52);
      lamplight(g, 1171, 200, 16, 17);
      g.globalCompositeOperation = "overlay";
      for (const [x, y, rad, a] of [[352, 236, 70, 0.6], [424, 236, 70, 0.6], [388, 440, 110, 0.7], [506, 300, 80, 0.7], [1171, 202, 60, 0.7], [1150, 290, 70, 0.6]]) glow(g, x, y, rad, P.gold, a);
    };
    const settle = (study) => resize(rough(glaze(study, res * k, lamps), { seed: 6, k, local: 0.55, radius: 9, wander: 1.5, line: 1.7, ink: 1, tint: 0.24, blotch: 20 }), Math.round(w * res), Math.round(h * res));
    // the pulls along the metal are found before moonlight is dragged over the enamel
    const lines = settle(img);
    img = settle(glaze(img, res * k, (g) => {
      const r = rng(31);
      // moonlight dragged across the enamel, hollows sunk under it
      dry(g, r, [[478, 256], [760, 254], [1026, 257]], 26, 420, MOON, { alpha: [0.15, 0.7], w: [0.5, 2.6] });
      dry(g, r, [[478, 288], [1026, 290]], 34, 200, [P.slate, P.cobalt, P.periwinkle, P.teal], { alpha: [0.1, 0.4], w: [0.6, 3] });
      dry(g, r, [[478, 346], [1026, 346]], 44, 260, HOLLOW, { alpha: [0.2, 0.6], w: [1, 4] });
      dry(g, r, [[478, 377], [1026, 378]], 10, 150, EMBER, { alpha: [0.15, 0.6], w: [0.5, 1.8] });
      dry(g, r, [[1040, 246], [1110, 246]], 18, 80, MOON, { alpha: [0.1, 0.5] });
      for (const [x0, y0, x1, y1] of [[50, 392, 170, 284], [180, 396, 262, 296], [318, 398, 392, 304], [306, 270, 330, 160], [452, 286, 470, 170]]) {
        dry(g, r, [[x0, y0], [x1, y1]], 54, 110, MOON, { alpha: [0.06, 0.34], w: [0.6, 3], len: [0.15, 0.5] });
        dry(g, r, [[x0 + 50, y0], [x1 + 44, y1]], 40, 70, HOLLOW, { alpha: [0.1, 0.5], w: [1, 5], len: [0.1, 0.4] });
      }
      dry(g, r, [[40, 412], [270, 412]], 10, 90, EMBER, { alpha: [0.1, 0.5] });
      dry(g, r, [[284, 146], [320, 128], [388, 121], [450, 126]], 12, 120, MOON, { alpha: [0.1, 0.6] });
      dry(g, r, [[964, 410], [1104, 410]], 10, 80, MOON, { alpha: [0.2, 0.7] });
      dry(g, r, [[964, 454], [1104, 454]], 8, 60, EMBER, { alpha: [0.2, 0.6] });
      dry(g, r, [[1040, 100], [1062, 170]], 18, 80, MOON, { alpha: [0.1, 0.6] });
      dry(g, r, [[1128, 104], [1102, 170]], 14, 60, EMBER, { alpha: [0.1, 0.4] });
    }, { gilt: true }));
    const runs = [
      // the barrel, board by board between its hoops: broad half-lights, then the moon along the top
      ...[[494, 584], [604, 732], [752, 836], [856, 942], [962, 1014], [1042, 1104]].flatMap(([a, b]) => [
        { path: [[a, 312], [b, 312]], wide: 136, lanes: 17, long: [0.55, 0.95], w: [9, 15] },
        { path: [[a, 251], [b, 250]], wide: 24, lanes: 8, long: [0.5, 1], w: [5, 10], gain: 44, turn: 120 },
        { path: [[a, 375], [b, 376]], wide: 9, lanes: 3, long: [0.3, 0.8], w: [3, 6], tones: ["#7a4c22", "#a86e28", "#5c3a2c", "#8c5f34"] },
      ]),
      { path: [[276, 151], [300, 134], [346, 123], [388, 120], [430, 122], [480, 135], [504, 151]], wide: 14, lanes: 12, long: [0.2, 0.5], w: [6, 11], gain: 6 },
      { path: [[300, 435], [1160, 435]], wide: 12, lanes: 16, long: [0.08, 0.24], w: [6, 10] },
      { path: [[24, 252], [284, 252]], wide: 12, lanes: 10, long: [0.2, 0.5], w: [6, 10] },
      { path: [[978, 430], [1088, 430]], wide: 54, lanes: 9, long: [0.5, 0.95], w: [7, 12], gain: 6 },
      { path: [[978, 455], [1088, 456]], wide: 7, lanes: 3, long: [0.4, 0.9], w: [4, 7], tones: ["#7a4c22", "#a86e28", "#c08a3c"] },
      ...[[56, 150, 96], [170, 262, 96]].map(([a, b]) => ({ path: [[a, 396], [b, 290]], wide: 100, lanes: 12, long: [0.3, 0.7], w: [8, 15] })),
      { path: [[318, 404], [440, 306]], wide: 90, lanes: 11, long: [0.25, 0.6], w: [8, 14] },
      ...[[312, 170, 276], [463, 170, 276]].map(([x, a, b]) => ({ path: [[x, a], [x + 1, b]], wide: 14, lanes: 5, long: [0.4, 0.8], w: [6, 10], gain: 16 })),
    ];
    const spot = (x, y) => (y < 460 * res && x > 300 * res ? 1.05 : 1.4);
    return brushed(w, h, img, [
      { w: 24, len: [3, 8], tol: 0, gap: 0.84, jitter: 9, bristles: 4 },
      { w: 12, len: [4, 10], tol: 50, gap: 1.05, jitter: 12, bristles: 2 },
      { w: 6, len: [4, 12], tol: 112, gap: 1.35, jitter: 11, bristles: 1 },
      { w: 3.5, len: [4, 14], tol: 180, gap: 2.2, jitter: 8, bristles: 1 },
    ], { lines, runs, chased: scrolls(1033, 428, 0.4, SILVER), detail: spot, panes: [[327, 190, 48, 89], [399, 190, 48, 89], [1155, 186, 32]], skip: (x, y) => x > 1004 && x < 1062 && y > 410 && y < 446 });
  },
};
