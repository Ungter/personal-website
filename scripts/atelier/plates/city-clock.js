// The clock tower, its dial and hands, and the railway viaduct.
import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, paint as brush, rng } from "../painter.js";
import { acanthus, ball, box, expose, grade, group, lathe, lathe3z, material, over, plate3, ring, rod, sketch, THREE, tube, volute } from "../studio.js";
import { accentField, alpha, arch, archLine, bake, bead, exposeRow, flat, grit, luma, mesh, paintTile, recolour, slab, slim, trace } from "./city-kit.js";

const paint = (img, options) => {
  const p = brush(img, options);
  return { ...p, body: slim(p.body) };
};
const T = Math.PI * 2;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Stone in several hues so that no two neighbouring blocks agree. */
const masonry = () => {
  const mk = (color, over = {}) => {
    const m = material("stone", { color, bumpScale: 4, ...over });
    m.userData.span = 190;
    return m;
  };
  return {
    blocks: [0x6f7fbe, 0x8fa0dc, 0x46548e, 0xb0bcea, 0x7a7cb8, 0x6a86b4, 0x354280, 0x9c96c6].map((c) => mk(c)),
    trim: mk(0xa9b5e2), deep: mk(0x2c376c), slates: [0x3c4a8c, 0x4c5ba4, 0x323f7c, 0x56548e, 0x3e5a8c].map((c) => mk(c, { roughness: 0.6 })),
    gold: material("gold"), iron: material("iron"), lead: material("iron", { color: 0x5966a0, roughness: 0.6 }),
    glow: [0.14, 0.27, 0.48].map((k) => material("glow", { emissive: 0xe89a30, emissiveIntensity: k })), black: material("ink", { color: 0x02030f }),
    ivy: [0x3f8a94, 0x3a62a4, 0x64a89c, 0x24507c].map((c) => material("leaf", { color: c })),
  };
};
/** Ashlar laid block by block; `keep(x, y, w, h)` may refuse a stone. */
const lay = (r, M, x0, y0, x1, y1, z, { course = 19, d = 14, keep = () => true, rough = 3.4 } = {}) => {
  const out = [];
  const rows = Math.max(1, Math.round((y1 - y0) / course));
  for (let j = 0; j < rows; j++) {
    const h = (y1 - y0) / rows;
    const y = y0 + j * h;
    let x = x0;
    while (x < x1 - 1) {
      let w = course * r.range(1.1, 2.6);
      if (x1 - x - w < course * 0.9) w = x1 - x;
      if (keep(x, y, w, h)) {
        const b = box(x + 0.7, y + 0.7, w - r.range(1, 2.2), h - r.range(1, 2.2), d, r.pick(M.blocks), z - d / 2 + r.range(-rough, rough) * 0.6, 3.4);
        b.rotation.z += r.gauss() * 0.012;
        b.rotation.x = r.gauss() * 0.05;
        b.rotation.y = r.gauss() * 0.06;
        out.push(b);
      }
      x += w;
    }
  }
  return out;
};
const line = (pts, k, mat) => tube(pts, k, mat, { sides: 8, seg: pts.length * 6 });
/** String course: three members of different weight. */
const band = (x0, x1, y, h, z, M, d = 30) => [
  box(x0 - 4, y, x1 - x0 + 8, h * 0.34, d + 12, M.trim, z), box(x0 - 1, y + h * 0.36, x1 - x0 + 2, h * 0.28, d + 5, M.blocks[2], z), box(x0 - 3, y + h * 0.68, x1 - x0 + 6, h * 0.3, d + 9, M.trim, z),
];
const pinnacle = (x, y, w, h, z, M) => {
  const f = y - h * 0.36;
  const n = Math.max(4, Math.round((h * 0.6) / 13));
  return group(
    slab(x - w / 2, f, w, h * 0.36 + 2, w, M.blocks[0], z), plate3(arch(x, y - 3, w * 0.46, h * 0.27), 1.5, M.deep, { bevel: 0, z: z + w / 2 }), line(archLine(x, y - 3, w * 0.56, h * 0.29, z + w / 2 + 2), w * 0.05, M.trim),
    box(x - w * 0.64, f - 3, w * 1.28, 4.5, w * 1.28, M.trim, z), [-1, 1].map((s) => plate3((q) => q.m(x + s * w * 0.6, f - 2).l(x + s * w * 0.3, f - w * 0.55).l(x, f - 2).l(x + s * w * 0.6, f - 2), 2, M.trim, { bevel: 0.8, z: z + w * 0.52 })),
    flat(lathe(x, [[w * 0.6, f - 3], [w * 0.5, f - 9], [1.4, y - h + 8]], M.blocks[1], { smooth: false, seg: 4, z })),
    Array.from({ length: n }, (_, i) => { const t = 0.08 + (0.84 * i) / n; const k = w * 0.52 * (1 - t); const yy = f - (y - h * 0.36 - (y - h + 8)) * t; return [-1, 1].map((s) => [bead(x + s * (k + 2), yy, 2.7 - t, M.trim, z), rod([x + s * k, yy + 4, z], [x + s * (k + 4), yy - 2.5, z], 1.3, M.trim)]); }),
    bead(x, y - h + 7, 3.6, M.trim, z), bead(x - 4, y - h + 3, 2.4, M.trim, z), bead(x + 4, y - h + 3, 2.4, M.trim, z), rod([x, y - h + 8, z], [x, y - h - 5, z], 1.7, M.trim, 0.7),
  );
};
/** A crouching, winged grotesque leaning out to side s. */
const gargoyle = (x, y, s, k, z, m) => {
  const q = (dx, dy, dz = 0) => [x + s * dx * k, y + dy * k, z + dz * k];
  const at = (dx, dy, r, dz = 0) => ball(x + s * dx * k, y + dy * k, r * k, m, z + dz * k);
  return group(
    tube([q(-12, 6), q(0, 2, 4), q(12, -2, 6), q(24, -8, 6), q(32, -10, 6)], (t) => k * (9 - 4.4 * t), m), at(4, 2, 9, 4),
    at(35, -11, 6.6, 6), tube([q(35, -11, 6), q(42, -9, 7), q(48, -6, 7)], (t) => k * (4.6 - 2.8 * t), m), tube([q(35, -8, 6), q(41, -3, 7), q(45, 1, 7)], (t) => k * (3 - 1.8 * t), m),
    [3, 9].map((dz) => [tube([q(33, -16, dz), q(29, -24, dz), q(23, -28, dz)], (t) => k * (2.6 - 2.1 * t), m), ball(q(38, -14)[0], q(38, -14)[1], 1.5 * k, m, z + (dz + 2) * k)]),
    [0, 1].map((i) => [tube([q(2, 0, 8), q(-8 - i * 6, -20 + i * 4, 9), q(-4 - i * 12, -40 + i * 12, 8)], (t) => k * (2.6 - 1.7 * t), m)]),
    acanthus(q(0, 0), q(-10, -40), 24 * k, m, { z: z + 8 * k, lobes: 3, curl: 0.15 }), acanthus(q(-2, 4), q(-24, -26), 20 * k, m, { z: z + 6 * k, lobes: 3, curl: 0.15 }),
    [[14, 8], [2, 12]].map(([dx, dy]) => [tube([q(dx - 4, 0, 8), q(dx + 4, dy - 2, 11), q(dx, dy + 8, 11)], (t) => k * (4.2 - 1.8 * t), m), at(dx + 3, dy + 9, 2.4, 13)]),
  );
};
/** Hooded saint for a niche; foot at y. */
const figure = (x, y, h, z, m, r) => {
  const lean = r.range(-0.04, 0.04) * h;
  return group(
    lathe(x, [[h * 0.17, y], [h * 0.15, y - h * 0.2], [h * 0.11, y - h * 0.46], [h * 0.155, y - h * 0.68], [h * 0.12, y - h * 0.76], [h * 0.045, y - h * 0.8]], m, { z, seg: 26 }),
    Array.from({ length: 7 }, (_, i) => { const k = (i - 3) * h * 0.045; return tube([[x + k * 0.5, y - h * 0.62, z + h * 0.12], [x + k * 0.8 + lean, y - h * 0.3, z + h * 0.13], [x + k * 1.1, y, z + h * 0.14]], h * 0.014, m); }),
    ball(x + lean * 0.4, y - h * 0.87, h * 0.085, m, z + h * 0.02), tube([[x - h * 0.1, y - h * 0.76, z], [x - h * 0.09, y - h * 0.92, z], [x, y - h, z], [x + h * 0.09, y - h * 0.92, z], [x + h * 0.1, y - h * 0.76, z]], h * 0.028, m),
    tube([[x - h * 0.14, y - h * 0.7, z + 2], [x - h * 0.15, y - h * 0.52, z + h * 0.13], [x + h * 0.02, y - h * 0.5, z + h * 0.18]], h * 0.036, m), tube([[x + h * 0.14, y - h * 0.7, z + 2], [x + h * 0.17, y - h * 0.55, z + h * 0.13], [x + h * 0.12, y - h * 0.48, z + h * 0.18]], h * 0.036, m),
    rod([x + h * 0.13, y, z + h * 0.18], [x + h * 0.11, y - h * 0.98, z + h * 0.16], h * 0.014, m),
  );
};
const foil = (x, y, R, z, m, n = 4, a0 = Math.PI / 4) => [ring(x, y, R, R * 0.09, m, z), Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * T; const k = R * (n === 3 ? 0.5 : 0.52); return ring(x + Math.cos(a) * k, y + Math.sin(a) * k, R * (n === 3 ? 0.44 : 0.36), R * 0.075, m, z); })];

/** Moonlit grade for stone, warm passages kept aside. */
const moon = ramp([[0, "#050717"], [0.13, "#0b1236"], [0.27, "#172560"], [0.42, "#2d4494"], [0.58, "#5871c0"], [0.74, "#93a6de"], [0.88, "#cfd6ea"], [1, "#efe9da"]]);
const weather = (img, seed, { gain = 1, lift = 0, warmth = 1, fall = () => 1 } = {}) => {
  const n = noise2(seed);
  return recolour(img, (l, x, y, c) => {
    const warm = sm(14, 60, c[0] - c[2]) * warmth;
    const stain = n.fbm(x / 90, y / 210, 4);
    const run = Math.max(0, n.fbm(x / 15, y / 300, 3) - 0.08);
    let k = moon(Math.max(0, Math.min(1, l * gain * fall(x, y) + lift + stain * 0.17 - run * 0.42)));
    const hue = n.fbm(x / 60 + 40, y / 60, 3);
    k = blend(k, hue > 0 ? P.violet : P.teal, Math.min(0.34, Math.abs(hue) * 0.95) * (0.35 + l * 0.6));
    k = blend(k, P.rose, sm(0.1, 0.45, n.fbm(x / 44, y / 44 + 70, 3)) * 0.24);
    // leaves are the only thing here greener than the moon
    const leaf = sm(0.02, 0.26, (2 * c[1] - c[0] - c[2]) / (c[2] + 24));
    k = blend(k, blend("#0a2438", "#4f8f96", sm(0.15, 0.8, l)), leaf * 0.72);
    return [...blend(k, blend([c[0] * 1.02, c[1] * 0.96, c[2] * 0.9], P.ochre, 0.25), warm), c[3]];
  });
};
/** Crisp darks, half-lights and lights over the brushwork. */
const cuts = (img, tones, { R = 9, soft = 0.8, dx = 0, lo = 14, mid = 14, hi = 34, min = 12, eps = 0.85, only } = {}) => {
  const [W, H] = [img.width, img.height];
  const [d, l] = [accentField(img, R, -1, soft), accentField(img, R, 1, soft)];
  if (only) for (let i = 0; i < d.length; i++) if (!only(i)) d[i] = l[i] = -99;
  const o = { dx, min, eps };
  return [[d, lo, tones[0], 0.85], [l, mid, tones[1], 0.7], [l, hi, tones[2], 0.92]].map(([f, k, c, a]) => `<path fill="${c}" opacity="${a}" d="${trace(f, W, H, k, o)}"/>`).join("");
};
const isWarm = (img, lo = 26) => (i) => img.data[i * 4] - img.data[i * 4 + 2] > lo;

/** Roman capital as strokes: [x0, y0, x1, y1, weight] on a unit cell, serifs added. */
const GLYPH = {
  I: { w: 0.3, s: [[0.15, 0, 0.15, 1, 1]] },
  V: { w: 0.78, s: [[0.1, 0, 0.4, 1, 1], [0.68, 0, 0.4, 1, 0.36]] },
  X: { w: 0.78, s: [[0.1, 0, 0.68, 1, 1], [0.68, 0, 0.1, 1, 0.36]] },
};
function numeral(g, text, H, r) {
  const total = [...text].reduce((a, c) => a + GLYPH[c].w * H, 0);
  let x = -total / 2;
  const wob = () => r.gauss() * H * 0.012;
  for (const c of text) {
    for (const [x0, y0, x1, y1, k] of GLYPH[c].s) {
      const t = (k * H * 0.165) / 2;
      const [a, b] = [x + x0 * H, x + x1 * H];
      const [ya, yb] = [y0 * H - H / 2, y1 * H - H / 2];
      g.beginPath();
      g.moveTo(a - t + wob(), ya);
      g.lineTo(a + t + wob(), ya);
      g.quadraticCurveTo((a + b) / 2 + t * 0.86, (ya + yb) / 2, b + t + wob(), yb);
      g.lineTo(b - t + wob(), yb);
      g.quadraticCurveTo((a + b) / 2 - t * 0.86, (ya + yb) / 2, a - t, ya);
      g.fill();
    }
    x += GLYPH[c].w * H;
  }
  // one serif bar ties the group together, as dial painters did
  g.fillRect(-total / 2 - H * 0.01, -H / 2 - H * 0.03, total + H * 0.02, H * 0.05);
  g.fillRect(-total / 2 - H * 0.01, H / 2 - H * 0.02, total + H * 0.02, H * 0.05);
}

const hand = (w, h, pivot, tip, tail, wide) => {
  const [x, y] = [pivot[0], pivot[1]];
  const steel = material("silver", { color: 0xe4e9fb, roughness: 0.4 });
  const gold = material("gold");
  const L = y - tip;
  const at = (t) => y - L * t;
  const eye = at(0.6);
  const R = wide * 0.5;
  const blade = plate3(
    (s) => {
      s.m(x - 5.4, y - 6).l(x - 4.8, at(0.31)).c(x - wide * 0.16, at(0.34), x - wide * 0.1, at(0.38), x - 4, at(0.41)).l(x - 3.8, at(0.47));
      s.c(x - R * 1.15, at(0.5), x - R * 1.2, at(0.62), x - 4.6, at(0.72)).c(x - wide * 0.17, at(0.74), x - wide * 0.12, at(0.78), x - 4, at(0.8)).l(x, tip);
      s.l(x + 4, at(0.8)).c(x + wide * 0.12, at(0.78), x + wide * 0.17, at(0.74), x + 4.6, at(0.72)).c(x + R * 1.2, at(0.62), x + R * 1.15, at(0.5), x + 3.8, at(0.47));
      s.l(x + 4, at(0.41)).c(x + wide * 0.1, at(0.38), x + wide * 0.16, at(0.34), x + 4.8, at(0.31)).l(x + 5.4, y - 6).l(x - 5.4, y - 6);
    },
    2.4, steel, { bevel: 2, holes: [(s) => s.m(x, at(0.495)).c(x - R * 0.96, at(0.525), x - R * 0.94, at(0.615), x, at(0.69)).c(x + R * 0.94, at(0.615), x + R * 0.96, at(0.525), x, at(0.495))] },
  );
  const len = tail - y;
  return group(
    blade, [-1, 1].map((s) => [volute(x + s * R * 0.52, eye + L * 0.03, R * 0.32, s > 0 ? Math.PI : 0, -s, gold, { w: 1.7, z: 5, turns: 1.2 }), tube([[x + s, at(0.5), 5], [x + s * R * 0.34, at(0.54), 6], [x + s * R * 0.3, at(0.6), 6], [x, at(0.66), 5]], 1.1, gold), tube([[x + s * R * 0.6, at(0.6), 4], [x + s * R * 0.3, at(0.615), 5], [x + s, at(0.57), 5]], 1, gold), ring(x + s * R * 0.2, at(0.63), R * 0.1, 0.8, gold, 5), acanthus([x + s * 2, at(0.3)], [x + s * wide * 0.34, at(0.4)], wide * 0.22, gold, { z: 4, lobes: 3, curl: 0.2 }), acanthus([x + s * 2, at(0.72)], [x + s * wide * 0.26, at(0.79)], wide * 0.16, gold, { z: 4, lobes: 2, curl: 0.2 })]),
    [0.27, 0.44, 0.7, 0.82].map((t) => ball(x, at(t), t > 0.8 ? 2.4 : 3.4, gold, 5)), ball(x, eye + L * 0.05, 3, gold, 6), rod([x, at(0.5), 5], [x, at(0.7), 5], 1.2, steel), foil(x, at(0.575), R * 0.2, 6, gold, 4), rod([x, y - 18, 5], [x, at(0.3), 5], 0.9, gold),
    lathe3z(x, y, [[wide * 0.32, 0], [wide * 0.32, 3], [wide * 0.27, 6], [wide * 0.22, 6], [wide * 0.19, 9], [wide * 0.13, 9], [wide * 0.1, 13], [wide * 0.03, 15], [0.1, 15]], steel, 0), ring(x, y, wide * 0.3, 2, gold, 6), ring(x, y, wide * 0.17, 1.5, gold, 10), ball(x, y, wide * 0.07, gold, 14),
    Array.from({ length: 12 }, (_, i) => ball(x + Math.cos((i / 12) * T) * wide * 0.245, y + Math.sin((i / 12) * T) * wide * 0.245, 1.2, gold, 7)),
    plate3((s) => s.m(x - 3, y + 6).l(x - 2.2, y + len * 0.5).c(x - wide * 0.26, y + len * 0.56, x - wide * 0.3, y + len * 0.86, x, tail).c(x + wide * 0.3, y + len * 0.86, x + wide * 0.26, y + len * 0.56, x + 2.2, y + len * 0.5).l(x + 3, y + 6).l(x - 3, y + 6), 3, steel, { bevel: 1.2, holes: [(s) => s.m(x + wide * 0.09, y + len * 0.76).arc(x, y + len * 0.76, wide * 0.09, 0, T)] }), ring(x, y + len * 0.76, wide * 0.11, 1.1, gold, 5), ball(x, y + len * 0.5, 2.6, gold, 5),
  );
};
const finishHand = (w, h, model, seed) => {
  const img = grade(expose(model, w, h, { res: 2.6, env: 1.3, key: 1.15 }), { gold: 0.9, amount: 0.3, contrast: 1.2 });
  // the blade is ground to a central ridge: one side takes the sky, the other the dark
  const n = noise2(seed);
  recolour(img, (l, x, y, c) => {
    if (c[0] - c[2] > -10) return c;
    const s = (x / 2.6 - w / 2) / 9;
    const streak = n.fbm(x / 5, y / 90, 3);
    const k = blend(c.slice(0, 3), s < 0 ? "#7f95ea" : "#080c2c", Math.max(0, Math.min(0.8, 0.44 + streak * 0.9)) * Math.min(1, Math.abs(s) + 0.4));
    return [...(streak > 0.3 && s < 0 ? blend(k, P.bone, 0.6) : k), c[3]];
  });
  const p = paint(img, { layers: [{ w: 9, len: [2, 6], tol: 0, gap: 0.9, jitter: 11, bristles: 3 }, { w: 3.6, len: [2, 9], tol: 60, gap: 1.5, jitter: 11 }], accents: [...ACCENT.metal, P.cobalt], accentRate: 0.2, sigma: 4, seed });
  const warm = isWarm(img, 20);
  return { svg: plate(w, h, 2.6, `<path fill="#0c1236" d="${trace(alpha(img), img.width, img.height, 120)}"/>`, p.body, cuts(img, ["#070a1e", "#7f97ea", "#f3efe2"], { R: 7, lo: 26, mid: 26, hi: 56, min: 10, only: (i) => !warm(i) }), cuts(img, ["#3b2512", "#e6bd4c", "#faf0c8"], { R: 7, lo: 22, mid: 22, hi: 56, min: 9, only: warm })), study: img, count: p.count };
};

export default {
  tower() {
    const [w, h, res] = [620, 1290, 1.5];
    const r = rng(41);
    const M = masonry();
    const [cx, cy] = [310, 560];
    const out = [];
    // ── shaft ──
    out.push(lay(r, M, 146, 868, 474, 1330, 0, { keep: (x, y, bw, bh) => ![[222, 28], [310, 38], [398, 28]].some(([a, k]) => x + bw > a - k + 5 && x < a + k - 5 && y + bh > (a === 310 ? 916 : 944) && y < 1236) }));
    out.push(slab(150, 868, 320, 460, 6, M.deep, -22));
    for (const [x, k, top] of [[222, 50, 940], [310, 68, 908], [398, 50, 940]]) {
      const H = 1232 - top;
      const win = (y) => { const t = r(); return t < 0.06 ? M.deep : M.glow[t < 0.55 ? 0 : t < 0.88 - y / 9000 ? 1 : 2]; };
      // leaded lights: small panes, some dead, some burning low
      for (let y = 1230; y > top + 12; y -= 17) for (let i = 0; i < Math.round(k / 12); i++) { const n = Math.round(k / 12); const px = x - k / 2 + (k * (i + 0.5)) / n; if (y - 14 < top + (Math.abs(px - x) / (k / 2)) ** 1.6 * k * 0.92) continue; const q = slab(px - 5.4, y - 15.6, 10.8, 14.8, 2, win(y), -11); q.rotation.y = r.gauss() * 0.1; out.push(q); }
      out.push(plate3(arch(x, 1234, k + 12, H + 8), 9, M.trim, { bevel: 2.4, holes: [arch(x, 1230, k - 5, H - 5)], z: -4 }), line(archLine(x, 1236, k + 19, H + 14, 7), 3.2, M.trim), line(archLine(x, 1236, k + 3, H + 3, 8), 1.9, M.blocks[6]));
      const n = k > 60 ? 2 : 1;
      for (let i = 1; i <= n; i++) { const px = x - k / 2 + (k * i) / (n + 1); out.push(rod([px, 1232, -4], [px, top + k * 0.72, -4], 2.6, M.trim)); }
      out.push(foil(x, top + k * 0.56, k * 0.25, -2, M.trim, 4), line(archLine(x - k * 0.24, top + k * 1.5, k * 0.42, k * 0.62, -3), 1.8, M.trim), line(archLine(x + k * 0.24, top + k * 1.5, k * 0.42, k * 0.62, -3), 1.8, M.trim));
      out.push(box(x - k / 2 - 9, 1232, k + 18, 8, 26, M.trim, 0), box(x - k / 2 - 6, 1241, k + 12, 5, 18, M.blocks[3], 0));
      out.push(box(x - k / 2, 1080, k, 4, 6, M.trim, -5));
      [-1, 1].forEach((s) => out.push(ball(x + s * (k / 2 + 9), top + k * 0.86, 5, M.trim, 9)));
      out.push(acanthus([x, top - 1], [x, top - 26], 20, M.trim, { z: 9, lobes: 3 }));
    }
    out.push(band(142, 478, 1254, 22, 0, M), band(142, 478, 866, 18, 0, M));
    for (let i = 0; i < 17; i++) out.push(ball(158 + i * 19, 1284, 4, M.trim, 12));
    // buttresses, stepping out toward the ground
    for (const s of [-1, 1]) {
      const X = (k) => (s < 0 ? k : w - k);
      for (const [a, b, y0, y1, z] of [[124, 160, 880, 1010, 26], [114, 162, 1026, 1158, 34], [104, 164, 1176, 1340, 42]]) {
        out.push(lay(r, M, Math.min(X(a), X(b)), y0, Math.max(X(a), X(b)), y1, z, { course: 18, d: 34 }));
        out.push(plate3((q) => q.m(X(a - 5), y0 + 2).l(X(a - 5), y0 - 5).l(X(b - 6), y0 - 24).l(X(b), y0 + 2).l(X(a - 5), y0 + 2), 30, M.trim, { bevel: 2, z: z - 10 }), box(Math.min(X(a - 6), X(b)), y0 - 1, b - a + 6, 5, 46, M.trim, z));
        const mx = X((a + b) / 2);
        out.push(plate3(arch(mx, y1 - 16, 15, (y1 - y0) * 0.66), 1.5, M.deep, { bevel: 0, z: z + 19 }), line(archLine(mx, y1 - 16, 18, (y1 - y0) * 0.69, z + 21), 2, M.trim), ring(mx, y0 + 18, 6.5, 1.5, M.trim, z + 20));
      }
      out.push(gargoyle(X(122), 1000, s, 0.62, 46, M.blocks[3]));
    }
    // corbel table: the head oversails the shaft
    for (let i = 0; i < 6; i++) { const [a, y] = [140 - i * 15, 862 - i * 6.500]; out.push(box(a, y - 7, w - a * 2, 7.400, 30 + i * 9, i % 2 ? M.blocks[1] : M.trim, i * 3)); }
    for (let i = 0; i < 15; i++) { const x = 86 + i * 32; out.push(acanthus([x, 836], [x, 866], 22, M.trim, { z: 34, lobes: 3, curl: 0.3 }), line(archLine(x + 16, 844, 20, 20, 40), 1.8, M.trim)); }
    // ── head ──
    const R = 236;
    out.push(lay(r, M, 78, 318, 542, 822, 20, { course: 21, keep: (x, y, bw, bh) => Math.hypot(Math.max(x - cx, 0, cx - x - bw), Math.max(y - cy, 0, cy - y - bh)) > R - 6 }));
    out.push(plate3((q) => q.m(70, 312).l(550, 312).l(550, 826).l(70, 826).l(70, 312), 4, M.deep, { bevel: 0, z: 4, holes: [(q) => q.m(cx + R - 4, cy).arc(cx, cy, R - 4, 0, T)] }));
    for (let i = 0; i < 44; i++) {
      const [a, b] = [(i / 44) * T + 0.006, ((i + 1) / 44) * T - 0.012];
      const [r0, r1] = [R - 3, R + 17 + (i % 2) * 4 + r.range(-1, 1)];
      out.push(plate3((q) => q.m(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0).l(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1).l(cx + Math.cos(b) * r1, cy + Math.sin(b) * r1).l(cx + Math.cos(b) * r0, cy + Math.sin(b) * r0).l(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0), 12 + r.range(0, 4), r.pick(M.blocks), { bevel: 1.6, z: 18 }));
    }
    out.push(ring(cx, cy, R + 20, 2.6, M.trim, 34), ring(cx, cy, R - 4, 6, M.gold, 98), ring(cx, cy, R - 12, 2.6, M.gold, 96), ring(cx, cy, R + 3, 1.8, M.gold, 98), ring(cx, cy, R + 8, 4, M.trim, 92));
    for (let i = 0; i < 72; i++) out.push(bead(cx + Math.cos((i / 72) * T) * (R - 4), cy + Math.sin((i / 72) * T) * (R - 4), i % 6 ? 2.4 : 4.6, M.gold, 104));
    out.push(mesh(new THREE.CylinderGeometry(R + 2, R + 2, 2, 90).rotateX(Math.PI / 2), M.black, cx, cy, -40));
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const at = (dx, dy) => [cx + sx * dx, cy + sy * dy];
      const [qx, qy] = at(197, 214);
      out.push(foil(qx, qy, 29, 36, M.trim), ring(qx, qy, 34, 2, M.gold, 34), mesh(new THREE.CylinderGeometry(28, 28, 2, 40).rotateX(Math.PI / 2), M.deep, qx, qy, 31), ball(qx, qy, 6, M.gold, 38), Array.from({ length: 4 }, (_, i) => acanthus([qx, qy], [qx + Math.cos((i / 4) * T) * 16, qy + Math.sin((i / 4) * T) * 16], 9, M.gold, { z: 36, lobes: 2 })));
      for (const [dx, dy, k] of [[136, 238, 13], [220, 154, 13], [97, 252, 7.500], [231, 112, 7.500]]) { const [a, b] = at(dx, dy); out.push(foil(a, b, k, 34, M.trim, 3, sy > 0 ? 0.52 : -0.52), mesh(new THREE.CylinderGeometry(k, k, 2, 24).rotateX(Math.PI / 2), M.deep, a, b, 31)); }
      out.push(line([[...at(70, 258), 35], [...at(118, 236), 36], [...at(160, 200), 37]], 2.6, M.trim), line([[...at(232, 84), 35], [...at(214, 128), 36], [...at(172, 190), 37]], 2.6, M.trim));
      const c = at(212, 180);
      out.push(acanthus(at(166, 206), at(136, 214), 14, M.trim, { z: 36, lobes: 3 }), acanthus(at(178, 192), c, 12, M.trim, { z: 36, lobes: 3 }));
    }
    out.push(band(66, 554, 296, 24, 24, M, 36), band(66, 554, 816, 20, 24, M, 36));
    for (let i = 0; i < 25; i++) out.push(box(74 + i * 19.200, 321, 10, 8, 14, M.trim, 40));
    // corner turrets: niches with saints under canopies
    for (const s of [-1, 1]) {
      const x = cx + s * 241;
      out.push(flat(lathe(x, [[22, 834], [22, 300]], M.blocks[1], { smooth: false, seg: 8, z: 40 })), lay(r, M, x - 19, 306, x + 19, 826, 66, { course: 20, d: 12, keep: (_, y) => !((y > 326 && y < 430) || (y > 700 && y < 800)) }));
      for (const fy of [440, 806]) out.push(figure(x, fy, 104, 58, M.trim, r), box(x - 25, fy, 50, 7, 30, M.trim, 62), flat(lathe(x, [[18, fy + 7], [3, fy + 24]], M.blocks[0], { smooth: false, seg: 8, z: 62 })), plate3((q) => q.m(x - 24, fy - 104).l(x, fy - 146).l(x + 24, fy - 104).l(x - 24, fy - 104), 16, M.trim, { bevel: 2, z: 60 }), foil(x, fy - 116, 8, 80, M.blocks[0], 3, -Math.PI / 2), pinnacle(x - 21, fy - 98, 8, 46, 76, M), pinnacle(x + 21, fy - 98, 8, 46, 76, M), slab(x - 18, fy - 106, 36, 106, 3, M.deep, 52));
      for (const y of [300, 458, 660, 814]) out.push(flat(lathe(x, [[27, y + 12], [31, y + 8], [31, y + 3], [27, y]], M.trim, { smooth: false, seg: 8, z: 42 })));
      out.push(flat(lathe(x, [[24, 846], [16, 868], [5, 892], [1, 900]], M.trim, { smooth: false, seg: 8, z: 40 })), pinnacle(x, 300, 40, 196, 42, M), [-1, 1].map((k) => pinnacle(x + k * 21, 298, 12, 92, 60, M)));
      out.push(gargoyle(cx + s * 254, 288, s, 1.02, 70, M.blocks[3]), gargoyle(cx + s * 250, 850, s, 0.9, 60, M.blocks[1]));
    }
    // ── parapet and the great gable over the dial ──
    for (let i = 0; i < 13; i++) { const x = 104 + i * 34.300; if (Math.abs(x - cx) < 84) continue; out.push(line(archLine(x, 294, 24, 32, 34), 2.4, M.trim), foil(x, 281, 5.500, 34, M.trim, 3, -Math.PI / 2)); }
    out.push(box(88, 254, 444, 6, 16, M.trim, 34));
    for (let i = 0; i < 9; i++) { const x = 110 + i * 50; if (Math.abs(x - cx) > 90) out.push(pinnacle(x, 256, 9, 48, 36, M)); }
    out.push(plate3((q) => q.m(cx - 100, 300).l(cx, 128).l(cx + 100, 300).l(cx - 100, 300), 14, M.blocks[0], { bevel: 2, z: 26 }), line([[cx - 104, 302, 44], [cx - 52, 212, 44], [cx, 122, 44]], 5, M.trim), line([[cx + 104, 302, 44], [cx + 52, 212, 44], [cx, 122, 44]], 5, M.trim));
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) { const t = i / 10; const [a, b] = [cx + s * (104 - 104 * t), 298 - 176 * t]; out.push(acanthus([a, b], [a + s * 13, b - 13], 11, M.trim, { z: 44, lobes: 2, curl: 0.5 }), bead(a + s * 12, b - 12, 2.6, M.trim, 46)); }
    out.push(mesh(new THREE.CylinderGeometry(30, 30, 2, 40).rotateX(Math.PI / 2), M.glow[1], cx, 248, 42), foil(cx, 248, 32, 46, M.trim, 6, 0), ring(cx, 248, 37, 2, M.gold, 45), ball(cx, 248, 6, M.gold, 47), foil(cx, 190, 11, 44, M.trim, 3, -Math.PI / 2), foil(cx - 62, 283, 10, 44, M.trim, 3, -Math.PI / 2), foil(cx + 62, 283, 10, 44, M.trim, 3, -Math.PI / 2), pinnacle(cx, 134, 14, 62, 44, M));
    // ── roof: slates laid in courses, lucarnes, hips with crockets ──
    const half = (y) => 88 + (y + 20) * 0.450;
    for (let y = 292; y > -20; y -= 10.500) { const k = half(y); let x = cx - k + r.range(-6, 0); while (x < cx + k) { const q = r.range(9, 16); const a = box(x, y - 13, Math.min(q, cx + k - x + 2) - 0.8, 15, 4, r.pick(M.slates), -30 - (292 - y) * 0.2 + r.range(-1.4, 1.4), 2.6); a.rotation.x = 0.22 + r.gauss() * 0.06; a.rotation.z = r.gauss() * 0.04; out.push(a); x += q; } }
    out.push(plate3((q) => q.m(cx - half(292), 294).l(cx - half(-20), -20).l(cx + half(-20), -20).l(cx + half(292), 294).l(cx - half(292), 294), 2, M.deep, { bevel: 0, z: -110 }));
    for (const s of [-1, 1]) { out.push(line([[cx + s * half(292), 292, -20], [cx + s * half(140), 140, -40], [cx + s * half(-20), -20, -60]], 4.400, M.lead)); for (let y = 280; y > -10; y -= 21) out.push(bead(cx + s * (half(y) + 4), y, 4, M.lead, -22), rod([cx + s * half(y), y + 6, -22], [cx + s * (half(y) + 8), y - 5, -22], 2, M.lead)); }
    for (const [x, y, k] of [[cx - 98, 226, 1], [cx + 98, 226, 1], [cx - 66, 96, 0.780], [cx + 66, 96, 0.780], [cx, 52, 0.900]]) out.push(slab(x - 17 * k, y - 34 * k, 34 * k, 40 * k, 30, M.blocks[0], -14), plate3(arch(x, y + 3 * k, 19 * k, 34 * k), 1.5, r.pick(M.glow), { bevel: 0, z: 2 }), line(archLine(x, y + 4 * k, 23 * k, 37 * k, 4), 2.2 * k, M.trim), rod([x, y + 3, 4], [x, y - 27 * k, 4], 1.2, M.trim), plate3((q) => q.m(x - 27 * k, y - 30 * k).l(x, y - 84 * k).l(x + 27 * k, y - 30 * k).l(x - 27 * k, y - 30 * k), 26, M.slates[1], { bevel: 1.4, z: -20 }), line([[x - 28 * k, y - 29 * k, 8], [x - 14 * k, y - 57 * k, 8], [x, y - 86 * k, 8]], 2.6 * k, M.trim), line([[x + 28 * k, y - 29 * k, 8], [x + 14 * k, y - 57 * k, 8], [x, y - 86 * k, 8]], 2.6 * k, M.trim), foil(x, y - 46 * k, 6 * k, 9, M.trim, 3, -Math.PI / 2), rod([x, y - 84 * k, 6], [x, y - 108 * k, 6], 1.6, M.lead, 0.8), ball(x, y - 95 * k, 3 * k, M.lead, 6), box(x - 21 * k, y + 5 * k, 42 * k, 5 * k, 34, M.trim, -10));
    // ivy climbs the left buttress and the sill of the head
    for (const [sx, sy, n0, lean] of [[112, 1330, 78, 0.06], [150, 1330, 66, 0.16], [506, 1330, 40, -0.05], [130, 1000, 22, 0.4]]) {
      let [x, y, a] = [sx, sy, -Math.PI / 2 + lean];
      const stem = [];
      for (let i = 0; i < n0; i++) {
        stem.push([x, y, 58]);
        a += r.gauss() * 0.3 + (-Math.PI / 2 + lean - a) * 0.12;
        x += Math.cos(a) * 6.500;
        y += Math.sin(a) * 6.500;
        const fade = 1 - i / n0;
        for (let k = 0; k < 1 + fade * 4; k++) { const b = r() * T; const [lx, ly] = [x + r.gauss() * (5 + 22 * fade), y + r.gauss() * 12]; const q = r.range(9, 17); out.push(acanthus([lx, ly], [lx + Math.cos(b) * q, ly + Math.sin(b) * q], q * 0.8, r.pick(M.ivy), { z: 60 + r.range(0, 12), lobes: 3, cup: 0.4, curl: 0.4 })); }
      }
      out.push(line(stem, 1.6, M.ivy[3]));
    }
    const raw = expose(bake(group(out)), w, h, { res, warm: 0xe6ecff, cold: 0x7d92ee, key: 1.05, dome: 0.8, rim: 1.2, env: 0.8, keyDir: [-0.72, 0.62, 0.42], passes: 96 });
    // moonlight comes from the upper left and drains out of the shaft
    const img = weather(raw, 6, { gain: 1.06, fall: (x, y) => 1.16 - 0.34 * (x / res / w) - 0.26 * sm(780, 1290, y / res) });
    // the recess holds nothing but dark
    const n = noise2(3);
    const [W, H] = [img.width, img.height];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x / res - cx, y / res - cy); if (d > R - 14) continue; const a = Math.atan2(y / res - cy, x / res - cx); const v = Math.max(0, n.fbm(d / 26 + Math.cos(a) * 1.4, Math.sin(a) * 1.4 + 5, 3)) * 0.34 + sm(R - 70, R - 14, d) * 0.1 * (Math.sin(a) > 0 ? 1.5 : 0.4); const c = blend("#04061a", "#1b2a74", v); img.data.set([...c, 255], (y * W + x) * 4); }
    const p = paint(img, {
      layers: [{ w: 25, len: [2, 6], tol: 0, gap: 1.02, jitter: 10, bristles: 3 }, { w: 9, len: [2, 8], tol: 48, gap: 1.2, jitter: 11, bristles: 1 }, { w: 4.4, len: [2, 8], tol: 100, gap: 1.6, jitter: 10 }], edge: 0.34,
      accents: ACCENT.stone, accentRate: 0.24, accentMix: 0.42, sigma: 3.4, seed: 9, specks: 700, speckTones: [P.midnight, P.navy, P.slate],
      detail: (x, y) => (Math.hypot(x / res - cx, y / res - cy) < R - 16 ? 4 : 1),
    });
    const warm = isWarm(img, 24);
    const o = { R: 8, soft: 0.7, lo: 21, mid: 24, hi: 45, min: 17, eps: 1 };
    return { svg: plate(w, h, res, `<path fill="#0f1a4c" d="${trace(alpha(img), W, H, 120)}"/>`, p.body, cuts(img, ["#060920", "#6f86d6", "#d5dcf0"], { ...o, only: (i) => !warm(i) }), cuts(img, ["#2a1a14", "#c8922e", "#f2dc8f"], { ...o, lo: 27, mid: 34, hi: 62, only: warm })), study: img, count: p.count };
  },

  dial() {
    const [w, h, res] = [600, 600, 1.7];
    const r = rng(12);
    const c = 300;
    const silver = material("silver");
    const gold = material("gold");
    const enamel = material("paper", { color: 0xcfc9bc, roughness: 0.55, bumpMap: material("gold").bumpMap, bumpScale: 1.4 });
    const at = (a, k) => [c + Math.cos(a) * k, c + Math.sin(a) * k];
    const model = group(
      lathe3z(c, c, [[204, 0], [208, 5], [222, 8], [250, 9], [268, 7], [276, 2]], enamel, 0, true),
      lathe3z(c, c, [[272, 0], [274, 12], [278, 15], [281, 11], [284, 11], [287, 17], [291, 17], [294, 8], [294, 0]], silver), lathe3z(c, c, [[184, 0], [184, 10], [187, 16], [191, 16], [194, 10], [197, 10], [199, 14], [203, 14], [206, 3]], silver),
      Array.from({ length: 120 }, (_, i) => bead(...at((i / 120) * T, 282.500), 2, silver, 12)), Array.from({ length: 84 }, (_, i) => bead(...at((i / 84) * T, 195.500), 1.900, silver, 11)),
      Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * T; const [x, y] = at(a, 264); const s = i % 3 === 0 ? 1.4 : 1; const b = a + T / 24; return [ball(x, y, 3.8 * s, gold, 10), ring(x, y, 5.4 * s, 1, gold, 9), i % 3 === 0 && [-1, 1].map((k) => ball(...at(a + k * 0.036, 264), 1.7, gold, 10)), ball(...at(b, 213), 3, gold, 11), ring(...at(b, 213), 4.6, 0.8, gold, 10), [-1, 1].map((k) => ball(...at(b + k * 0.045, 212), 1.5, gold, 11))]; }),
    );
    const img = grade(expose(model, w, h, { res, env: 1 }), { gold: 0.9 });
    const [W, H] = [img.width, img.height];
    const n = noise2(17);
    const ageing = (x, y) => n.fbm(x / 95, y / 95, 5);
    recolour(img, (l, x, y, p) => {
      const d = Math.hypot(x / res - c, y / res - c);
      if (d < 207 || d > 271 || p[0] - p[2] > 62) return p;
      let k = ramp([[0, "#5b6596"], [0.4, "#b9b3b4"], [0.62, "#dfd7c6"], [0.8, "#efe9da"], [1, "#faf7ee"]])(Math.min(1, l * 1.12 + 0.06));
      const g = ageing(x, y);
      k = blend(k, "#c9a56a", Math.max(0, g + 0.05) * 0.85);
      k = blend(k, P.periwinkle, Math.max(0, -g - 0.05) * 0.8);
      k = blend(k, "#7d5a34", (sm(262, 272, d) + 1 - sm(207, 216, d)) * 0.42);
      return [...k, p[3]];
    });
    // hairlines wander in from the rims; one long craze crosses the sector by VIII
    const cracks = sketch(W, H, (g) => {
      g.scale(res, res);
      g.strokeStyle = "#4a3f52";
      for (let i = 0; i < 26; i++) {
        let a = r() * T;
        let k = r() < 0.5 ? 208 : 270;
        const dir = k < 240 ? 1 : -1;
        const go = i < 5 ? 62 : r.range(10, 34);
        g.lineWidth = r.range(0.5, 1.1);
        g.beginPath();
        g.moveTo(...at(a, k));
        for (let s = 0; s < go; s += 4) {
          k += dir * r.range(2, 4.500);
          a += r.gauss() * 0.024;
          if (k < 207 || k > 271) break;
          g.lineTo(...at(a, k));
          if (r() < 0.16) { g.lineTo(...at(a + r.gauss() * 0.05, k + dir * 6)); g.moveTo(...at(a, k)); }
        }
        g.stroke();
      }
    });
    const inks = sketch(W, H, (g) => {
      g.scale(res, res);
      g.translate(c, c);
      g.fillStyle = "#10163f";
      const names = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
      names.forEach((t, i) => {
        g.save();
        g.rotate((i / 12) * T);
        g.translate(0, -237);
        const k = t.length > 3 ? 0.8 : 1;
        g.scale(k * 0.94, 1);
        numeral(g, t, 41, r);
        g.restore();
      });
      g.strokeStyle = "#10163f";
      for (const k of [260.500, 267.500]) { g.lineWidth = 1; g.beginPath(); g.arc(0, 0, k, 0, T); g.stroke(); }
      for (let i = 0; i < 60; i++) { if (i % 5 === 0) continue; g.save(); g.rotate((i / 60) * T + r.gauss() * 0.0016); g.fillRect(-0.9, -267.500, 1.8, 7); g.restore(); }
    });
    // chips where the ink has let go
    const ink = alpha(inks);
    for (let i = 0; i < ink.length; i++) if (n.fbm((i % W) / 9, ((i / W) | 0) / 9, 3) > 0.47) ink[i] *= 0.2;
    const study = over(img, inks, cracks);
    const p = paint(img, { layers: [{ w: 22, len: [2, 6], tol: 0, gap: 0.8, jitter: 8, bristles: 5 }, { w: 9, len: [3, 9], tol: 44, gap: 1.2, jitter: 9, bristles: 2 }, { w: 3.6, len: [3, 9], tol: 110, gap: 1.7, jitter: 8 }], accents: [P.periwinkle, P.blush, P.ochre, P.violet, P.chalk], accentRate: 0.22, accentMix: 0.32, sigma: 5, seed: 6, flow: (x, y) => Math.atan2(y - H / 2, x - W / 2) + Math.PI / 2, flowWeight: 0.7, specks: 700, speckTones: [P.umber, P.chalk, P.slate] });
    const warm = isWarm(img, 60);
    const metal = (i) => { const d = Math.hypot((i % W) / res - c, ((i / W) | 0) / res - c); return d < 207 || d > 271 || warm(i); };
    const stroke = paint(inks, { layers: [{ w: 5, len: [2, 6], tol: 0, gap: 1.6, jitter: 14 }], accents: [P.cobalt, P.violet, P.umber], accentRate: 0.4, accentMix: 0.5, seed: 2 });
    return {
      svg: plate(w, h, res, p.body, cuts(img, ["#0a0f30", "#c5cbe0", "#fbf8ee"], { R: 6, lo: 24, mid: 26, hi: 54, min: 12, eps: 0.9, only: metal }), `<path fill="#10163f" d="${trace(ink, W, H, 110, { min: 3, eps: 0.45 })}"/><g opacity=".55">${stroke.body}</g><path fill="#4a3f52" opacity=".8" d="${trace(alpha(cracks), W, H, 90, { min: 3, eps: 0.5 })}"/>`),
      study, count: p.count + stroke.count,
    };
  },

  "hand-minute"() {
    return finishHand(80, 470, hand(80, 470, [40, 400], 25, 460, 66), 5);
  },
  "hand-hour"() {
    return finishHand(100, 340, hand(100, 340, [50, 270], 25, 330, 86), 8);
  },

  viaduct() {
    const [w, h, res, pad] = [800, 540, 1.5, 100];
    const r = rng(27);
    const M = masonry();
    const out = [];
    const wall = (x, y, bw, bh) => ![200, 600].some((c) => {
      const inArch = y + bh > 272 ? x + bw > c - 166 && x < c + 166 : false;
      return inArch || Math.hypot(Math.max(x - c, 0, c - x - bw), Math.max(272 - y - bh, 0)) < 166;
    });
    for (const x0 of [0, 400]) {
      const g = [lay(r, M, x0, 104, x0 + 400, 560, 0, { course: 20, keep: wall }), plate3((q) => q.m(x0, 100).l(x0 + 400, 100).l(x0 + 400, 570).l(x0 + 356, 570).l(x0 + 356, 272).arc(x0 + 200, 272, 156, 0, -Math.PI, true).l(x0 + 44, 570).l(x0, 570).l(x0, 100), 6, M.deep, { bevel: 0, z: -16 })];
      const c = x0 + 200;
      // voussoirs, keystone proud
      const nv = 31;
      for (let i = 0; i < nv; i++) {
        const [a, b] = [Math.PI + (i / nv) * Math.PI + 0.005, Math.PI + ((i + 1) / nv) * Math.PI - 0.006];
        const [k0, k1] = [154 + r.range(0, 1.2), 178 + (i % 2) * 7 + r.range(-1.5, 1.5)];
        const e = (t, k) => [c + Math.cos(t) * k, 272 + Math.sin(t) * k];
        if (i === 15) continue;
        g.push(plate3((q) => q.m(...e(a, k0)).l(...e(a, k1)).l(...e(b, k1)).l(...e(b, k0)).l(...e(a, k0)), 16 + r.range(0, 5), r.pick(M.blocks), { bevel: 1.8, z: -4 }));
      }
      g.push(line(Array.from({ length: 25 }, (_, i) => [c + Math.cos(Math.PI + (i / 24) * Math.PI) * 189, 272 + Math.sin(Math.PI + (i / 24) * Math.PI) * 189, 9]), 2.800, M.trim), line(Array.from({ length: 25 }, (_, i) => [c + Math.cos(Math.PI + (i / 24) * Math.PI) * 157, 272 + Math.sin(Math.PI + (i / 24) * Math.PI) * 157, 16]), 2.200, M.trim));
      g.push(plate3((q) => q.m(c - 11, 118).l(c - 17, 78).l(c + 17, 78).l(c + 11, 118).l(c - 11, 118), 30, M.trim, { bevel: 2, z: 4 }), acanthus([c, 82], [c, 116], 22, M.blocks[3], { z: 38, lobes: 4 }), ball(c, 88, 5, M.gold, 40));
      out.push(group(g));
    }
    for (const px of [0, 400]) {
      const g = [];
      // pier: impost, sunk panel, spandrel roundel and a lamp
      for (const [y, e, k] of [[258, 5, 6], [265, 1, 5], [271, 7, 7]]) g.push(box(px - 46 - e, y, 92 + e * 2, k, 34 + e, e === 1 ? M.blocks[2] : M.trim, 6));
      for (let i = 0; i < 6; i++) g.push(ball(px - 38 + i * 15.200, 268, 3, M.trim, 25));
      g.push(lay(r, M, px - 47, 280, px + 47, 570, 6, { course: 24, d: 30, rough: 4 }));
      g.push(plate3(arch(px, 524, 42, 216), 2, M.deep, { bevel: 0, z: 22 }), line(archLine(px, 526, 48, 222, 25), 3, M.trim), line(archLine(px, 524, 38, 212, 24), 1.6, M.blocks[1]), box(px - 28, 524, 56, 6, 20, M.trim, 22), box(px - 52, 532, 104, 9, 46, M.trim, 6));
      g.push(mesh(new THREE.CylinderGeometry(33, 33, 3, 48).rotateX(Math.PI / 2), M.deep, px, 178, 5), ring(px, 178, 36, 4.500, M.trim, 9), ring(px, 178, 29, 1.6, M.gold, 9), foil(px, 178, 26, 9, M.trim, 6, 0), ball(px, 178, 7, M.gold, 12), Array.from({ length: 6 }, (_, i) => acanthus([px, 178], [px + Math.cos((i / 6) * T + 0.52) * 21, 178 + Math.sin((i / 6) * T + 0.52) * 21], 9, M.lead, { z: 10, lobes: 3 })), Array.from({ length: 20 }, (_, i) => bead(px + Math.cos((i / 20) * T) * 36, 178 + Math.sin((i / 20) * T) * 36, 2, M.gold, 14)));
      // console bracket carrying a gas lamp in front of the panel
      g.push(tube([[px, 356, 26], [px, 340, 44], [px, 322, 50]], 2.400, M.iron), volute(px - 8, 348, 9, 0, 1, M.iron, { z: 34, w: 2 }), volute(px + 8, 348, 9, Math.PI, -1, M.iron, { z: 34, w: 2 }), box(px - 11, 317, 22, 4, 16, M.iron, 50), plate3((q) => q.m(px - 8, 317).l(px - 12, 290).l(px + 12, 290).l(px + 8, 317).l(px - 8, 317), 4, material("glow", { emissive: 0xf4b850, emissiveIntensity: 0.85 }), { bevel: 0, z: 50 }), rod([px, 317, 56], [px, 290, 56], 1, M.iron), rod([px - 8, 317, 56], [px - 12, 290, 56], 1.200, M.iron), rod([px + 8, 317, 56], [px + 12, 290, 56], 1.200, M.iron), flat(lathe(px, [[16, 291], [13, 286], [4, 276], [3, 271], [5, 268], [0.5, 260]], M.iron, { smooth: false, seg: 6, z: 52 })));
      g.push(box(px - 30, 104, 60, 26, 24, M.trim, 6), acanthus([px, 106], [px, 144], 30, M.blocks[3], { z: 22 }), [-1, 1].map((s) => volute(px + s * 19, 118, 9, s > 0 ? 0 : Math.PI, s, M.trim, { z: 22, w: 2.600 })));
      out.push(group(g));
    }
    // cornice, corbels, ironwork, rail
    for (let k = 0; k < 4; k++) {
      const x0 = k * 200;
      const g = [box(x0, 66, 200, 6, 52, M.trim, 8, 1.5), box(x0, 73, 200, 5, 42, M.blocks[1], 8, 1.5), box(x0, 79, 200, 7, 46, M.trim, 8, 1.5), box(x0, 97, 200, 6, 30, M.trim, 6, 1.5), slab(x0, 86, 200, 12, 20, M.deep, 0)];
      for (let i = 0; i < 12; i++) { const x = x0 + i * 16.667; g.push(box(x + 3, 86, 8.500 + r(), 10, 34, r.pick(M.blocks), 6), bead(x + 7.300, 98, 2.600, M.trim, 22)); }
      g.push(box(x0, 39, 200, 3, 10, M.lead, 14, 1), box(x0, 61, 200, 4, 12, M.lead, 14, 1));
      for (let i = 0; i < 10; i++) { const x = x0 + 10 + i * 20; g.push(ring(x, 51.500, 8.200, 1.500, M.trim, 14), foil(x, 51.500, 5.500, 14, M.blocks[3], 4), box(x - 11.500, 40, 3, 22, 6, M.iron, 14, 1), ball(x - 10, 51.500, 1.900, M.gold, 18)); }
      g.push(box(x0, 28, 200, 3.200, 9, material("steel", { color: 0xc4cdf0, metalness: 0.3 }), 10, 1), box(x0, 31, 200, 3.500, 3, M.iron, 10, 1), box(x0, 34.500, 200, 2.500, 10, M.iron, 10, 1));
      for (let i = 0; i < 8; i++) g.push(box(x0 + 5 + i * 25, 35.500, 13, 5, 26, M.slates[i % 5], 6), box(x0 + 9 + i * 25, 31.500, 5, 5, 14, M.iron, 12, 1));
      out.push(group(g));
    }
    for (let i = 0; i < 46; i++) { const [x, y] = r() < 0.5 ? [r.range(0, w), r.range(103, 112)] : [r.pick([0, 400]) + r.gauss() * 40, r.pick([284, 540, 524])]; const g = []; for (let k = 0; k < 12; k++) { const a = r.range(0.3, 2.800); const [lx, ly, q] = [x + r.gauss() * 13, y + r.range(0, 12) + k * r.range(0, 1.6), r.range(4, 9)]; g.push(acanthus([lx, ly], [lx + Math.cos(a) * q, ly + Math.sin(a) * q], q * 0.8, r.pick(M.ivy), { z: 34 + r.range(0, 8), lobes: 3 })); } out.push(group(g)); }
    const img = weather(exposeRow(out, w, h, { pad, res, bays: 2, warm: 0xe6ecff, cold: 0x7d92ee, key: 1.05, dome: 0.8, rim: 1.1, env: 0.8, keyDir: [-0.7, 0.62, 0.45], passes: 80 }), 14, { gain: 1.04 });
    const [W, H, PP, PW] = [img.width, img.height, pad * res, w * res];
    const n = noise2(8);
    // lamplight pools on the pier; soot hangs under the cornice. Both are functions of the wrapped x
    recolour(img, (l, x, y, c) => {
      const X = (((x - PP) / res) % 400 + 400) % 400;
      const dx = Math.min(X, 400 - X);
      const d = Math.hypot(dx * 1.1, y / res - 306);
      let k = blend(c.slice(0, 3), [c[0] * 1.9 + 34, c[1] * 1.25 + 14, c[2] * 0.62], Math.exp(-((d / 62) ** 2)) * 0.8);
      const s = Math.max(0, Math.sin((x - PP) / PW * T * 9 + 2 * Math.sin((x - PP) / PW * T * 4))) * (1 - sm(104, 220, y / res)) * (y / res > 100 ? 1 : 0);
      k = blend(k, P.void, s * 0.5);
      return [...k, c[3]];
    });
    // both sides of the seam must carry the same weathering
    const src = img.data.slice();
    const blendW = 70;
    for (let y = 0; y < H; y++) for (let i = -PP; i < blendW; i++) { const t = i < 0 ? 0 : i / blendW; const [a, b] = [(y * W + PP + i) * 4, (y * W + PP + PW + i) * 4]; for (let c = 0; c < 4; c++) { const v = PP + PW + i < W ? src[b + c] * (1 - t) + src[a + c] * t : src[a + c]; img.data[a + c] = v; if (PP + PW + i < W) img.data[b + c] = v; } }
    const p = paintTile(img, PP, { layers: [{ w: 26, len: [2, 6], tol: 0, gap: 0.95, jitter: 10, bristles: 3 }, { w: 9, len: [2, 8], tol: 48, gap: 1.2, jitter: 11, bristles: 1 }, { w: 4.4, len: [2, 8], tol: 84, gap: 1.5, jitter: 10 }], edge: 0.34, accents: ACCENT.stone, accentRate: 0.24, accentMix: 0.42, sigma: 3.4, seed: 4 });
    const warm = isWarm(img, 24);
    const o = { R: 8, soft: 0.7, lo: 18, mid: 22, hi: 42, min: 14, eps: 0.9, dx: -PP };
    return { svg: plate(w, h, res, `<path fill="#0f1a4c" d="${trace(alpha(img), W, H, 120, { dx: -PP })}"/>`, p.body, cuts(img, ["#060920", "#6f86d6", "#d5dcf0"], { ...o, only: (i) => !warm(i) }), cuts(img, ["#2a1a14", "#c8922e", "#f2dc8f"], { ...o, lo: 27, mid: 34, hi: 62, only: warm })), study: img, count: p.count };
  },
};
