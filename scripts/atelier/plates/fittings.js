import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { coats, noise2, paint, rng } from "../painter.js";
import { ball, expose, field, grade, group, lathe3z, material, over, plate3, ring, rod, sketch } from "../studio.js";
import { fits, pulls } from "./helpers/pulls.js";

/** One loaded drag of a flat brush, ragged where it lands and where it runs dry. */
function swatch(tone, tints, seed) {
  const [w, h] = [420, 100];
  const n = noise2(seed);
  const r = rng(seed);
  const hairs = Array.from({ length: h }, () => [r.range(4, 22) + 14 * r() ** 4, r.range(6, 40) + 60 * r() ** 5]);
  const ground = ramp(tone);
  const img = field(w, h, (x, y) => {
    const v = (y - h / 2) / (h / 2 - 7 - 5 * n.fbm(x / 90, 3, 2));
    const [a, b] = hairs[Math.max(0, Math.min(h - 1, Math.round(y + n(x / 60, y / 30) * 4)))];
    const on = Math.abs(v) < 1 && x > a && x < w - b;
    const c = blend(ground(0.5 + n.fbm(x / 160, y / 13, 4) * 1.1), tints[0], Math.max(0, n.fbm(x / 120 + 5, y / 16, 3) - 0.1));
    return [...c, on ? 255 : 0];
  });
  const p = paint(img, {
    layers: [
      { w: 15, len: [5, 16], tol: 0, gap: 0.55, jitter: 7, bristles: 4 },
      { w: 6, len: [4, 16], tol: 30, gap: 1, jitter: 8, bristles: 1 },
      { w: 2.5, len: [5, 18], tol: 46, gap: 1.6, jitter: 8 },
    ],
    accents: tints, accentRate: 0.12, seed, sigma: 4, flow: (x, y) => n.fbm(x / 200, y / 80, 2) * 0.2, flowWeight: 9, edge: 0.3, specks: 60, speckTones: tints,
  });
  return { svg: plate(w, h, 1, p.body).replace("<svg ", '<svg preserveAspectRatio="none" '), study: img, count: p.count };
}

/**
 * A loaded brush dragged round a circle, radius 164 on the 600 px dial, in as
 * many pulls as it takes: each is set down on the dry tail of the one before.
 * `loads` are [from, to] in degrees from twelve o'clock.
 */
function sweep(loads, tone, tints, seed, thick) {
  const [w, c, R] = [600, 300, 164];
  const [n, r] = [noise2(seed), rng(seed)];
  const ramped = ramp(tone);
  const hex = (v) => `#${v.map((k) => Math.round(k / 6) * 6).map((k) => Math.min(255, k).toString(16).padStart(2, "0")).join("")}`;
  const paint = (v) => hex(r() < 0.12 ? blend(ramped(v), r.pick(tints), 0.55) : ramped(Math.max(0, Math.min(1, v))));
  const at = (deg, lane) => {
    const q = (deg * Math.PI) / 180;
    return [c + Math.sin(q) * (R + lane), c - Math.cos(q) * (R + lane)];
  };
  const [first, end] = [Math.min(...loads.map((l) => l[0])), Math.max(...loads.map((l) => l[1]))];
  const whole = end - first >= 360;
  const ok = (x, y) => {
    const lane = Math.hypot(x - c, y - c) - R;
    const deg = ((((Math.atan2(x - c, c - y) * 180) / Math.PI) % 360) + 540) % 360 - 180;
    return Math.abs(lane) < thick + 2.2 && (whole || (deg > first - 0.5 && deg < end + 1));
  };
  const work = pulls();
  /** One drag along a lane, tried again until neither end leaves the ring. */
  const drag = (from, to, lane, width, v) => {
    const room = thick + 0.6 - width * 0.38;
    for (let i = 0; i < 60; i++) {
      const [a, b] = [from + r.range(-0.2, 1) * (1 + i / 12), to - r() * (1 + i / 3)];
      if (b - a < 4) return;
      const steps = Math.max(2, Math.round((b - a) / 6));
      const drift = r.gauss() * 0.9;
      const pts = Array.from({ length: steps + 1 }, (_, k) => {
        const u = k / steps;
        return at(a + (b - a) * u, Math.max(-room, Math.min(room, lane + drift * u + 0.7 * n((a + (b - a) * u) / 26, lane / 3))));
      });
      if (fits(pts, width, ok)) return work.lay(pts, paint(v), width);
    }
  };
  // an open end is laid thick first, so that the next length of ring can be set down on it
  if (!whole) for (const k of [-0.75, 0.7, -0.4, 0.4, 0]) drag(end - r.range(24, 40), end - r.range(0, 2.5), k * thick, thick * r.range(0.42, 0.6), 0.5 + k * 0.16 + r.gauss() * 0.2);
  for (const [i0, [from, to]] of loads.entries()) {
    // the first pull starts clean; the rest feather in over the one before
    const soft = i0 || whole ? 16 : 6;
    const long = to - from;
    const load = 0.49 + r.gauss() * 0.13;
    // the body of the paint, thinning as the brush empties
    for (const k of [-0.5, 0.5, 0]) drag(from + (k ? r() * soft : 0), from + long * r.range(0.72, 0.96), k * thick, thick * r.range(0.95, 1.25), load + k * 0.16 + r.gauss() * 0.06);
    for (let i = 0; i < 12; i++) {
      const k = r.range(-0.85, 0.85);
      const s = from + long * (r() ** 1.6 * 0.5);
      drag(s, Math.min(to, s + long * r.range(0.35, 0.8)), k * thick, thick * r.range(0.28, 0.5), load + k * 0.16 + r.gauss() * 0.26);
    }
    // the hairs, each with its own load, letting go one after another
    for (let i = 0; i < 56; i++) {
      const k = r.range(-0.96, 0.96);
      const s = from + long * (r() < 0.35 ? (r() * soft) / long : r() * 0.75);
      drag(s, Math.min(to - 7 * r() ** 2, s + long * r.range(0.16, 0.7)), k * thick, r.range(1, 2.8), load + k * 0.14 + (r() < 0.55 ? 1 : -1) * r.range(0.14, 0.46));
    }
    // butter: thick paint left standing where the brush was fullest
    for (let i = 0; i < 3; i++) {
      const s = from + long * r.range(0.04, 0.5);
      drag(s, s + r.range(12, 30), r.range(-0.2, 0.7) * thick, thick * r.range(0.22, 0.36), 0.96);
    }
  }
  // a thin wash under it all, so no gap shows the dial through
  const side = (s, l, from, to) => Array.from({ length: Math.round((to - from) / 4) + 1 }, (_, i) => at(Math.min(to, from + i * 4), s * (thick - 1.8 * Math.abs(n(i / 3, l)))));
  const line = (pts) => pts.map((q, i) => (i ? "L" : "M") + q.map((v) => Math.round(v * 2) / 2).join(" ")).join("") + "Z";
  const torn = (deg, spread) => [-0.7, -0.45, -0.2, 0.05, 0.3, 0.55, 0.8].map((k, i) => at(deg + (i % 2 ? spread : 0) * r.range(0.4, 1), k * thick));
  const wash = whole ? line(side(1, 3, 0, 360)) + line(side(-1, 8, 0, 360).reverse()) : line([...torn(first + 0.8, 4), ...side(1, 3, first + 3, 92), ...torn(92, 3.4).reverse(), ...side(-1, 8, first + 3, 92).reverse()]);
  return { svg: plate(w, w, 1, `<path fill="${hex(ramped(0.34))}" d="${wash}"/>`, work.svg()), count: work.count };
}

export default {
  // Star glint, small enough to be nothing but its rays.
  spark() {
    const r = rng(2);
    const img = sketch(120, 120, (g) => {
      g.translate(60, 60);
      for (let i = 0; i < 8; i++) {
        const long = i % 2 ? 18 : 58;
        g.save();
        g.rotate((i * Math.PI) / 4);
        g.fillStyle = r.pick(["#fff6d6", "#faf7ee", "#dfe6ff"]);
        g.beginPath();
        g.moveTo(0, -long);
        g.quadraticCurveTo(3, -7, 7, 0);
        g.lineTo(-7, 0);
        g.quadraticCurveTo(-3, -7, 0, -long);
        g.fill();
        g.restore();
      }
    });
    const p = paint(img, { layers: [{ w: 6, len: [2, 7], tol: 0, gap: 0.6, jitter: 10, bristles: 2 }, { w: 2, len: [2, 9], tol: 20, gap: 1, jitter: 10 }], edge: 0, seed: 4, sigma: 2 });
    return { svg: plate(120, 120, 1, p.body), study: img, count: p.count };
  },

  // Time taken, drawn on the clock: the whole hour before, a quarter of it after.
  "dial-track": () => sweep([[8, 104], [80, 178], [152, 246], [222, 322], [296, 392]], [[0, "#3c4684"], [0.5, "#7683bd"], [1, "#b9c1e4"]], [P.violet, P.slate], 6, 9.4),
  "dial-share": () => sweep([[-1.5, 74], [37, 96.5]], [[0, "#a8702a"], [0.5, "#e0b045"], [1, "#fbe6a0"]], [P.sienna, P.straw], 11, 13.2),

  // Coupling rod between the driving wheels; pin centres at 20 and 240.
  rod() {
    const [w, h] = [260, 44];
    const steel = material("steel");
    const eye = (x) => lathe3z(x, 22, [[17, 0], [17, 9], [12, 11], [9, 9], [9, 14], [0.1, 15]], steel);
    const model = group(plate3((s) => s.m(20, 14).q(130, 9, 240, 14).l(240, 30).q(130, 35, 20, 30), 6, steel, { bevel: 2 }), plate3((s) => s.m(44, 19).l(216, 19).l(216, 25).l(44, 25), 1, material("iron"), { z: 8, bevel: 1 }), eye(20), eye(240), ring(20, 22, 13, 1.6, material("gold"), 10), ring(240, 22, 13, 1.6, material("gold"), 10));
    const img = grade(expose(model, w, h, { res: 1.6, keyDir: [-0.2, 0.7, 1] }));
    const p = paint(img, { layers: coats(0.6), accents: ACCENT.metal, accentRate: 0.14, seed: 5 });
    return { svg: plate(w, h, 1.6, p.body), study: img, count: p.count };
  },

  "swatch-ink": () => swatch([[0, "#070a20"], [0.5, "#0f1742"], [1, "#24358c"]], [P.violet, P.cobalt], 4),
  "swatch-bone": () => swatch([[0, "#cfc9c6"], [0.5, "#efe9da"], [1, "#fffaf0"]], [P.blush, P.ash], 9),
  "swatch-gold": () => swatch([[0, "#a8752a"], [0.5, "#dcae44"], [1, "#f4dc8c"]], [P.sienna, P.straw], 14),

  compass() {
    const [w, c] = [160, 80];
    const silver = material("silver");
    const gold = material("gold");
    const model = group(
      lathe3z(c, c, [[76, 0], [77, 8], [72, 13], [68, 9], [65, 13], [61, 6], [60, 2], [0.1, 2]], silver),
      ring(c, c, 70, 1.8, gold, 12),
      Array.from({ length: 24 }, (_, i) => ball(c + Math.cos((i / 24) * 6.283) * 70, c + Math.sin((i / 24) * 6.283) * 70, 2.2, gold, 13)),
      plate3((s) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; const k = i % 2 ? 9 : i % 4 ? 26 : 36; s[i ? "l" : "m"](c + Math.sin(a) * k, c - Math.cos(a) * k); } }, 2, material("steel"), { z: 5, bevel: 1 }),
    );
    const img = grade(expose(model, w, w, { res: 2, keyDir: [-0.4, 0.6, 1] }));
    const card = sketch(img.width, img.height, (g) => {
      g.scale(2, 2);
      g.strokeStyle = P.midnight;
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * 6.283;
        const k = i % 8 === 0 ? 44 : i % 4 === 0 ? 48 : 52;
        g.lineWidth = i % 8 === 0 ? 3 : 1.6;
        g.beginPath();
        g.moveTo(c + Math.cos(a) * k, c + Math.sin(a) * k);
        g.lineTo(c + Math.cos(a) * 57, c + Math.sin(a) * 57);
        g.stroke();
      }
    });
    const full = over(img, card);
    const p = paint(full, { layers: coats(0.8).slice(1), accents: ACCENT.metal, accentRate: 0.14, seed: 3 });
    return { svg: plate(w, w, 2, p.body), study: full, count: p.count };
  },

  needle() {
    const [w, c] = [160, 80];
    const half = (s, dir, mat) => plate3((k) => k.m(c, c + dir * 52).l(c + s * 10, c).l(c, c + dir * -4), 5, mat, { bevel: 1.5 });
    const model = group(half(1, -1, material("gold")), half(-1, -1, material("gold", { color: 0xf0d69a })), half(1, 1, material("steel", { color: 0x3a4a9c })), half(-1, 1, material("steel")), ball(c, c, 6.5, material("silver"), 6), rod([c, c, 6], [c, c, 14], 2.4, material("gold")));
    const img = grade(expose(model, w, w, { res: 3, keyDir: [-0.5, 0.5, 1] }));
    const p = paint(img, { layers: coats(0.6), accents: ACCENT.metal, accentRate: 0.14, seed: 4 });
    return { svg: plate(w, w, 3, p.body), study: img, count: p.count };
  },
};
