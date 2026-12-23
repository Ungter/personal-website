import { air, embroider } from "./helpers/balloon.js";
import { swallow } from "./helpers/swallow.js";
import { ACCENT, blend, P, plate } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { expose, grade, group, place, spiral, THREE, V } from "../studio.js";
import { anthers, blade, bristles, chart, flat, hand, leafage, leaflet, petal, petals, stalk, stamens, stem, vessel } from "./helpers/botany.js";
import { clamp, ground, pigment, slim, smooth, touch } from "./helpers/pigment.js";

const TAU = Math.PI * 2;

/** Paints a plant form by form from the back, each with the pulls its kind asks for. */
const grow = (w, h, res, img, model, { seed, under = "", bed = "", plan, specks = 0, tones = [], ...how }) => {
  const map = chart(model, img.width, img.height, res);
  const brush = hand(img, map, { seed, ...how });
  for (const f of map.order) (plan[f.kind] ?? plan.leaf)(brush, f);
  anthers(brush, model, res);
  dust(brush, img, specks, tones);
  return { svg: plate(w, h, res, under, bed && ground(img, bed, { cell: 5, inset: 9 }), brush.work.svg()), study: img, count: brush.work.count };
};
/** Grit: round touches of the tip of a brush, few of them and no two the same size. */
const dust = ({ r, put }, img, count, tones) => {
  for (let i = 0; i < count; i++) {
    const [x, y] = [r() * img.width, r() * img.height];
    if (img.data[((y | 0) * img.width + (x | 0)) * 4 + 3] > 200) put([[x, y]], r.pick(tones), 1.5 + 3 * r() ** 3);
  }
};

// ── poppies ───────────────────────────────────────────────────────────────
const BLUE = [
  { heart: "#1c1f66", mid: "#6f80dc", rim: "#c3ccf4", stain: "#3b4fc0", warm: "#d9b9cc", vein: "#2434a0", edge: "#f3efe6" },
  { heart: "#231d62", mid: "#5a6cd4", rim: "#aebaf0", stain: "#6a55a8", warm: "#c9a9c8", vein: "#1d2a88", edge: "#ebe8ee" },
  { heart: "#1b2468", mid: "#8390e2", rim: "#dcdff2", stain: "#5268d2", warm: "#e2c6c8", vein: "#33449f", edge: "#fbf6e8" },
  { heart: "#17205c", mid: "#4559c6", rim: "#8f9dea", stain: "#7a63b4", warm: "#a68cc4", vein: "#18236f", edge: "#d6daf2" },
];
const BLUSH = [
  { heart: "#4a2f66", mid: "#c08fa6", rim: "#ecd3cd", stain: "#9a7cb4", warm: "#e6c6a4", vein: "#7a4a80", edge: "#fbf1e4" },
  { heart: "#3e2a62", mid: "#b083a6", rim: "#e2c3c6", stain: "#8d86c4", warm: "#ddb8a0", vein: "#6a417a", edge: "#f7ead9" },
];

function bloom(r, R, colours, { petals = 5, cup = 0.4, boss = 0.27, count = 76, back = 4, fan = 1.45 } = {}) {
  const seed = Math.round(r() * 900);
  const ringOf = (n, size, z, c, off) => Array.from({ length: n }, (_, i) => {
    const o = petal({ R: size * r.range(0.86, 1.1), half: (Math.PI / n) * fan * r.range(0.9, 1.1), cup: c * r.range(0.6, 1.3), curl: r.range(0.1, 0.5), ruffle: r.range(0.08, 0.17), seed: seed + i * 7 + n * 31 + Math.round(off * 9), colours: r.pick(colours) });
    return place(o, 0, 0, z + i * 1.6, r.gauss() * 0.16, r.gauss() * 0.14, (i / n) * TAU + off + r.gauss() * 0.16);
  });
  const cone = flat(0x5a6bb2);
  return group(
    ringOf(back, R, -10, cup * 0.45, 0.5),
    ringOf(petals, R * 0.86, 2, cup, 1.3),
    vessel(R * boss * 0.38, cone, flat(0xd8c08a)),
    stamens(r, R * boss, count, 3),
  );
}
const leafTone = (seed, dry = 0.3) => {
  const n = noise2(seed);
  return (u, s) => {
    let c = blend("#6377bd", "#aebbe4", smooth(-0.3, 0.4, n.fbm(u * 5, s * 2, 4)));
    c = blend(c, "#8a76c0", 0.6 * smooth(0.05, 0.4, n.fbm(u * 4 + 9, s * 2, 3)));
    c = blend(c, "#6fa9ba", 0.5 * smooth(0.08, 0.4, n.fbm(u * 3 - 9, s * 2, 3)));
    const rib = Math.abs(Math.sin((u * 16 - Math.abs(s) * 2.6) * Math.PI));
    c = blend(c, "#3a478e", 0.6 * smooth(0.34, 0.04, rib) * smooth(1, 0.5, Math.abs(s)));
    c = blend(c, "#eef0f6", 0.9 * smooth(0.1, 0.02, Math.abs(s)));
    c = blend(c, "#f3efe4", 0.8 * smooth(0.8, 1, Math.abs(s)) * smooth(-0.2, 0.2, n(u * 9, s)));
    return blend(c, blend(P.ochre, P.rose, 0.35), dry * smooth(0.68, 1, u + 0.25 * n.fbm(u * 4, s * 3 + 5, 3)) * 2);
  };
};
const leaf = (pts, width, seed, over = {}) =>
  blade(pts, (t) => width * Math.sin(Math.PI * clamp(t * 0.93 + 0.06)) ** 0.8 * (1 - 0.25 * t), { seed, tone: leafTone(seed), teeth: 0.16, wave: 0.2, cup: 0.36, twist: (t) => over.turn * t * t, nu: 80, nv: 18, ...over });

/** Closed bud: overlapping sepals with a split showing the petals inside. */
function bud(r, R, colours) {
  const shut = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + r.gauss() * 0.2;
    const [x, z] = [Math.cos(a) * R, Math.sin(a) * R];
    const inner = i % 2;
    const k = inner ? 0.82 : 1;
    shut.push(blade([[0, 0, 0], [x * 0.8 * k, -R * 0.6, z * 0.8 * k], [x * 0.86 * k, -R * 1.6, z * 0.86 * k], [x * (inner ? 0.1 : 0.3), -R * (inner ? 2.9 : 2.5), z * 0.2]], (t) => R * 0.8 * Math.sin(Math.PI * clamp(t * 0.95 + 0.03)) ** 0.7, {
      seed: i + 40 + Math.round(R), cup: -0.3, wave: 0.05, nu: 26, nv: 10,
      tone: inner ? (u, s, n) => blend(colours.mid, colours.rim, clamp(u + 0.5 * n(u * 5, s * 5))) : leafTone(i + 60, 0.4),
    }));
  }
  const m = flat(0x8d97c4);
  const fuzz = Array.from({ length: 44 }, () => {
    const [a, y] = [r() * TAU, r()];
    const k = R * Math.sin(Math.PI * clamp(y * 0.8 + 0.12)) * 0.98;
    return hairAt(Math.cos(a) * k, -y * R * 2.2, Math.sin(a) * k, Math.cos(a) * 6, -2, Math.sin(a) * 6, m);
  });
  return group(shut, fuzz);
}
const hairAt = (x, y, z, dx, dy, dz, mat) => {
  const [p, q] = [V(x, y, z), V(x + dx, y + dy, z + dz)];
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.8, p.distanceTo(q), 4, 1), mat);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
  return m;
};
/** Frond: a tapering midrib with lobed leaflets, no two alike. */
function frond(r, pts, len, [dark, mid, pale, dry], fuzz, { pairs = 24, width = 0.19 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));
  const parts = [];
  for (let i = 0; i < pairs; i++)
    for (const s of [-1, 1]) {
      const t = 0.17 + 0.82 * ((i + 0.5 + s * 0.16 + r.gauss() * 0.12) / pairs) ** 0.92;
      if (r() < 0.035) continue;
      const k = (t - 0.17) / 0.83;
      const [p, d] = [c.getPointAt(Math.min(1, t)), c.getTangentAt(Math.min(1, t))];
      const l = len * (0.12 + 0.94 * Math.sin(Math.PI * Math.min(1, k * 0.8 + 0.24)) ** 1.1) * (1 - 0.55 * k * k) * r.range(0.8, 1.14);
      const lean = 0.42 + 0.5 * k + r.gauss() * 0.12;
      const [nx, ny] = [-d.y * s, d.x * s];
      const [ax, ay] = [nx * (1 - lean * 0.5) + d.x * lean, ny * (1 - lean * 0.5) + d.y * lean];
      const m = Math.hypot(ax, ay);
      const [ux, uy] = [ax / m, ay / m];
      const sag = r.range(0.02, 0.34);
      const lift = r.range(4, 16);
      const lobes = r.range(5, 8);
      const old = clamp(smooth(0.62, 1, k) + (r() < 0.14 ? 0.8 : 0) + r.gauss() * 0.2);
      const body = blend(blend(dark, mid, r.range(0.1, 1)), pale, clamp(r.range(-0.3, 0.6)));
      const seed = Math.round(r() * 900);
      const w0 = l * width * r.range(0.85, 1.2) + 2.5;
      parts.push(blade([[p.x, p.y, p.z], [p.x + ux * l * 0.45, p.y + uy * l * 0.45 + sag * l * 0.06, p.z + lift], [p.x + ux * l * 0.8 + d.x * l * 0.08, p.y + uy * l * 0.8 + sag * l * 0.24, p.z + lift * 0.8], [p.x + ux * l * 0.98 + d.x * l * 0.16, p.y + uy * l * 0.96 + sag * l * 0.5, p.z]], (u) => w0 * (1 - u) ** 0.62 * (0.42 + 0.62 * Math.abs(Math.sin(u * Math.PI * lobes)) ** 0.7) * Math.min(1, u * 9 + 0.25), {
        seed, nu: 40, nv: 8, cup: 0.3, wave: 0.22, waves: 3, twist: (u) => r.gauss() * 0.02 + s * 0.5 * u,
        pen: { kind: "leaflet", lobes },
        tone: (u, q, n) => {
          let v = blend(body, pale, 0.7 * smooth(0.3, 1, Math.abs(q)) * smooth(-0.3, 0.3, n(u * 4, q * 2)));
          v = blend(v, dark, 0.6 * smooth(0.28, 0.04, Math.abs(Math.sin((u * lobes - Math.abs(q) * 0.5) * Math.PI))));
          return blend(v, dry, old * smooth(0.25, 0.95, u + 0.4 * n(u * 5, q * 3)));
        },
      }));
    }
  return group(stem(pts, 3.6, 1.5, r, { fuzz, hairs: 0.5, tone: ["#5d66a4", "#363f7c", "#9a86ae"] }), parts);
}
/** Young frond still rolled up, scales standing along its back. */
function fiddle(r, foot, eye, R, dir, tones, fuzz) {
  const coil = spiral(eye[0], eye[1], R, R * 0.13, dir > 0 ? Math.PI : 0, 1.9, dir, 46, 10).map(([x, y], i) => [x, y, 10 + i * 0.24]);
  const [sx, sy] = coil[0];
  const pts = [foot, [foot[0] + (sx - foot[0]) * 0.3, foot[1] + (sy - foot[1]) * 0.4, 0], [sx - dir * 5, sy + (foot[1] - sy) * 0.3, 6], ...coil.filter((_, i) => i % 2 === 0)];
  const scales = coil.slice(2, 40).map(([x, y, z], i) => {
    const a = Math.atan2(y - eye[1], x - eye[0]) + r.gauss() * 0.2;
    const l = R * 0.62 * (1 - i / 52) * r.range(0.7, 1.2);
    const t = a + dir * 0.9;
    return blade([[x, y, z], [x + Math.cos(a) * l * 0.6, y + Math.sin(a) * l * 0.6, z + 5], [x + Math.cos(a) * l * 0.7 + Math.cos(t) * l * 0.5, y + Math.sin(a) * l * 0.7 + Math.sin(t) * l * 0.5, z + 3]], (u) => l * 0.27 * Math.sin(Math.PI * clamp(u * 0.9 + 0.1)), { nu: 14, nv: 6, seed: i, tone: (u) => blend(blend(tones[0], tones[1], u), i % 5 ? tones[2] : tones[3], u * 0.8) });
  });
  return group(stem(pts, 6, 2, r, { fuzz, hairs: 1.1, tone: [tones[1], tones[0], tones[2]] }), scales);
}

/** Dry seed head standing on its stem. */
function pod(R) {
  const v = vessel(R, flat(0x6b74aa), flat(0xb99a5c));
  v.scale.z = 1.5;
  v.rotation.x = -Math.PI / 2 + 0.35;
  return group(v);
}

/** Leaves out the dabs that never became a stroke: on work this thin they only fray the edge. */
const dragged = (body) => body.replace(/<path stroke="[^"]+" stroke-width="([^"]+)" d="([^"]+)"\/>/g, (all, width, d) => {
  if (d.includes("h0")) return all;
  const long = d.split("M").slice(1).filter((s) => {
    const v = s.match(/-?\d+/g).map(Number);
    let sum = 0;
    for (let i = 2; i + 1 < v.length; i += 2) sum += Math.hypot(v[i], v[i + 1]);
    return sum > width * 1.5;
  });
  return long.length ? all.replace(d, `M${long.join("M")}`) : "";
});

/** The basket is all small work, so it is painted on its own larger canvas. */
function car(model, warm, scale, [x, y, w, h]) {
  const res = 3;
  const lit = grade(expose(place(group(model), -x, -y), w, h, { res, env: 0.6, key: 1.05, dome: 1.1, rim: 0.8 }), { amount: 0.12, contrast: 1.12 });
  const near = touch(lit, res, (g) => {
    g.translate(-x, -y);
    warm(g);
  });
  const img = pigment(near, { seed: 33, tones: [P.violet, "#4f8fa8", P.blush, P.ochre], amount: 0.26, scale: 60, crisp: 0.6, radius: 6, grain: 12 });
  const p = paint(img, {
    quant: 17, brush: true,
    layers: [
      { w: 13, len: [3, 6], tol: 0, gap: 0.62, jitter: 9, bristles: 2 },
      { w: 6.5, len: [3, 9], tol: 62, gap: 0.9, jitter: 11 },
      { w: 3, len: [4, 12], tol: 110, gap: 1.3, jitter: 9 },
    ],
    accents: ACCENT.gold, accentRate: 0.16, accentMix: 0.34, sigma: 3, seed: 4, specks: 50, speckTones: [P.bone, P.navy],
  });
  const k = scale / res;
  return `<g transform="translate(${x * scale} ${y * scale}) scale(${k.toFixed(4)})">${ground(img, "#4b3a52")}${slim(dragged(p.body))}</g>`;
}

export default {
  poppies() {
    const [w, h] = [620, 1000];
    const r = rng(23);
    const res = 1.3;
    const fuzz = [];
    const model = group(
      stem([[318, 1006, 0], [296, 820, 10], [322, 620, -10], [262, 430, -20], [232, 250, -44]], 9, 5.5, r, { fuzz }),
      stem([[326, 1006, -14], [372, 850, -10], [392, 700, -30], [452, 560, -40], [440, 420, -50]], 8, 5, r, { fuzz }),
      stem([[312, 1006, 12], [270, 900, 24], [232, 790, 20], [160, 700, 10], [142, 610, -14]], 7, 4, r, { fuzz, tone: ["#7c6fae", "#4a3f82", "#a88aa8"] }),
      stem([[324, 1006, -34], [352, 780, -50], [336, 520, -70], [420, 250, -60], [496, 150, -40], [530, 132, -20], [548, 168, -10]], 6, 3, r, { fuzz }),
      stem([[330, 1006, -30], [430, 860, -40], [512, 760, -40], [560, 690, -30]], 5.5, 3, r, { fuzz }),
      stem([[314, 1006, -40], [230, 760, -60], [120, 500, -70], [78, 400, -60], [52, 390, -50], [40, 422, -44]], 5, 2.6, r, { fuzz }),
      place(bloom(r, 188, BLUE, { cup: 0.34, boss: 0.25, count: 96, petals: 4, back: 4, fan: 1.36 }), 222, 212, 20, -0.34, -0.28, 0.1),
      place(bloom(r, 152, BLUE, { cup: 0.5, petals: 4, back: 4, fan: 1.42 }), 446, 428, 40, -0.62, 0.62, 0.35),
      place(bloom(r, 104, BLUSH, { cup: 0.74, petals: 4, back: 3, count: 50, boss: 0.28 }), 138, 592, 40, -0.95, -0.42, -0.1),
      place(bud(r, 21, BLUE[1]), 548, 160, 0, 0.2, 0, Math.PI * 0.94),
      place(bud(r, 15, BLUSH[0]), 40, 416, -40, 0.2, 0, Math.PI * 1.04),
      place(pod(20), 562, 692, -30, 0, 0, 0.3),
      leaf([[322, 1002, 10], [246, 880, 60], [140, 800, 80], [54, 806, 60], [22, 868, 30]], 40, 3, { turn: 1.2 }),
      leaf([[326, 1002, 0], [404, 860, 50], [500, 830, 70], [580, 868, 40], [604, 930, 10]], 38, 5, { turn: -1.3 }),
      leaf([[318, 1002, -20], [276, 830, 10], [196, 700, 20], [178, 640, 30], [214, 606, 50]], 32, 8, { turn: 1.5 }),
      leaf([[326, 1002, 30], [350, 880, 70], [420, 760, 80], [520, 610, 60], [596, 590, 20]], 36, 11, { turn: -1.0 }),
      leaf([[320, 1002, 40], [296, 930, 90], [236, 900, 110], [160, 916, 100], [120, 966, 70]], 27, 14, { turn: 1.4 }),
      leaf([[324, 1002, 40], [360, 930, 100], [420, 912, 110], [474, 946, 80], [488, 990, 60]], 25, 17, { turn: -1.6 }),
      leaf([[322, 1002, 20], [318, 860, 50], [352, 740, 60], [338, 640, 50]], 26, 20, { turn: 0.8 }),
      leaf([[300, 560, -10], [340, 520, 10], [372, 520, 20], [392, 560, 10]], 13, 26, { turn: 1 }),
      place(petal({ R: 64, half: 1.15, cup: 0.12, curl: 0.4, ruffle: 0.1, seed: 77, colours: BLUE[2] }), 462, 66, 60, -0.75, 0.35, -0.6),
      place(petal({ R: 66, half: 1.2, cup: 0.18, curl: 0.5, ruffle: 0.1, seed: 81, colours: BLUSH[0] }), 24, 726, 130, 0.3, -0.4, 1.1),
      place(petal({ R: 60, half: 1.2, cup: 0.2, curl: 0.6, ruffle: 0.1, seed: 90, colours: BLUE[2] }), 548, 978, 130, -0.9, 0.3, 0.7),
    );
    const img = pigment(grade(expose(model, w, h, { res, env: 0.5, key: 0.86, dome: 1.15, rim: 0.5 }), { amount: 0.16, contrast: 1.16 }), {
      seed: 6, tones: [P.violet, P.blush, "#4f8fa8", P.cobalt], amount: 0.36, scale: 70, crisp: 0.7, radius: 7, grain: 12, lift: 5,
    });
    return grow(w, h, res, img, model, {
      seed: 7, bed: "#2b3578", accents: ACCENT.bloom, accentRate: 0.2, accentMix: 0.4, specks: 80, tones: [P.chalk, P.navy, P.ochre, P.violet],
      under: bristles(r, fuzz, res, ["#7d88bd", "#4a5596", "#a898ae", "#8f86b4"]),
      plan: {
        petal: (b, f) => petals(b, f, {
          coats: [
            { w: 24, len: [4, 7], gap: 0.75, tol: 34, turn: 140, streaks: 0.55, jitter: 10 },
            { w: 12, len: [4, 9], gap: 0.9, tol: 78, turn: 125, streaks: 0.3, jitter: 12 },
            { w: 6, len: [5, 12], gap: 1.3, tol: 170, turn: 130, jitter: 12, least: 3 },
          ],
          veins: 4, rim: [5, 10],
        }),
        leaf: (b, f) => leafage(b, f, {
          coats: [
            { w: 21, len: [7, 13], gap: 0.6, tol: 26, turn: 170, streaks: 0.9, jitter: 10 },
            { w: 10, len: [8, 18], gap: 1.05, tol: 80, turn: 150, streaks: 0.3, jitter: 11 },
            { w: 5, len: [10, 24], gap: 1.5, tol: 180, turn: 150, jitter: 10, least: 4 },
          ],
        }),
        stem: (b, f) => stalk(b, f),
        rib: (b, f) => b.coat(f, { w: 5, len: [4, 7], gap: 0.8, tol: 20, turn: 200, limit: 0.6 }),
        turned: (b, f) => [16, 7].forEach((w, i) => b.coat(f, { w, len: [3, 6], gap: 0.6, tol: 14 + 36 * i, turn: 160, streaks: 0.6 })),
      },
    });
  },
  fern() {
    const [w, h, res] = [520, 760, 1.6];
    const r = rng(41);
    const fuzz = [];
    const slate = ["#33459c", "#7088d2", "#c4cff0", "#c8922e"];
    const violet = ["#4c3e8c", "#8d7bc8", "#cdbfe4", "#c08f52"];
    const bone = ["#8c90b8", "#cfd1de", "#f7f1e2", "#d4a24a"];
    const teal = ["#2c4f8a", "#5a8db2", "#b0cdda", "#b98a7a"];
    const model = group(
      frond(r, [[262, 764, -60], [240, 580, -70], [176, 410, -60], [96, 296, -40], [22, 262, -10]], 82, teal, fuzz, { pairs: 21 }),
      frond(r, [[260, 764, -20], [284, 560, -30], [262, 340, -10], [304, 150, 20], [398, 40, 30]], 100, slate, fuzz, { pairs: 25 }),
      frond(r, [[264, 764, -40], [316, 610, -40], [392, 470, -20], [464, 388, 0], [512, 392, 20]], 74, violet, fuzz, { pairs: 19 }),
      frond(r, [[256, 764, 40], [212, 670, 70], [140, 596, 90], [66, 580, 80], [18, 634, 50]], 64, bone, fuzz, { pairs: 18 }),
      frond(r, [[266, 764, 50], [318, 690, 80], [388, 650, 90], [456, 662, 80], [502, 722, 50]], 54, slate, fuzz, { pairs: 16 }),
      fiddle(r, [252, 764, 10], [150, 150, 20], 36, 1, violet, fuzz),
      fiddle(r, [268, 764, 0], [432, 226, 20], 27, -1, teal, fuzz),
      fiddle(r, [260, 764, 110], [212, 486, 120], 21, 1, bone, fuzz),
    );
    const img = pigment(grade(expose(model, w, h, { res, env: 0.5, key: 1.05, dome: 1.3, rim: 0.5 }), { amount: 0.12, contrast: 1.12 }), {
      seed: 16, tones: [P.violet, "#4f8fa8", P.blush, P.cobalt], amount: 0.3, scale: 60, crisp: 0.7, radius: 6, grain: 10, lift: 4,
    });
    return grow(w, h, res, img, model, {
      seed: 9, punch: 0.13, accents: ACCENT.bloom, accentRate: 0.2, accentMix: 0.4, specks: 60, tones: [P.chalk, P.navy, P.ochre],
      under: bristles(r, fuzz, res, ["#7d88bd", "#4a5596", "#a898ae"]),
      plan: {
        leaflet,
        leaf: (b, f) => b.coat(f, { w: 9, len: [2, 4], gap: 0.7, tol: 16, turn: 170, streaks: 0.4, limit: 0.6 }),
        stem: (b, f) => stalk(b, f, { long: [70, 180], tip: 0.2, patch: 24 }),
      },
    });
  },
  balloon() {
    const [w, h, res] = [400, 580, 1.5];
    const { model, silk, warm, cords, basket } = air();
    const lit = grade(expose(model, w, h, { res, env: 0.6, key: 0.95, dome: 1, rim: 0.7 }), { amount: 0.14, contrast: 1.12 });
    const img = pigment(touch(lit, res, warm), { seed: 31, tones: [P.violet, "#4f8fa8", P.blush, P.ochre], amount: 0.3, scale: 80, crisp: 0.6, radius: 6, grain: 12 });
    const map = chart(silk, img.width, img.height, res);
    const brush = hand(img, map, { seed: 12, accents: [...ACCENT.stone, P.ochre, P.cobalt], accentRate: 0.18, accentMix: 0.36, punch: 0.1 });
    embroider(brush, map.order[0]);
    dust(brush, img, 60, [P.bone, P.navy, P.ochre]);
    return { svg: plate(w, h, res, ground(img, "#4a4f86"), brush.work.svg(), cords(res), car(basket, warm, res, [150, 432, 158, 148])), study: img, count: brush.work.count };
  },
  "swallow-up": () => swallow("up"),
  "swallow-glide": () => swallow("glide"),
  "swallow-down": () => swallow("down"),
};
