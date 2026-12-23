import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { ball, expose, grade, group, lathe3z, material, plate3, ring, rod } from "../studio.js";
import { easel, fits, outline, pulls, silhouette } from "./helpers/pulls.js";

const css = (c, s = 6) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v / s) * s)).toString(16).padStart(2, "0")).join("")}`;
const loop = (pts) => `${pts.map((q, i) => (i ? "L" : "M") + q.map((v) => Math.round(v * 2) / 2).join(" ")).join("")}Z`;
const arc = (c, k, from, span, step = 0.16) => Array.from({ length: Math.max(3, Math.ceil(Math.abs(span) / step) + 1) }, (_, i, l = Math.max(2, Math.ceil(Math.abs(span) / step))) => [c[0] + Math.cos(from + (span * i) / l) * k, c[1] + Math.sin(from + (span * i) / l) * k]);

/**
 * Two drags of a flat loaded brush, one over the other: set down blunt at the
 * left, run dry at the right, where the hairs part. The three swatches fade into
 * one another, so they share the hand and differ only in paint.
 */
function swatch(tone, tints, wild = 1) {
  const [w, h] = [420, 100];
  const [n, r, dip] = [noise2(4), rng(21), rng(5)];
  const ground = ramp(tone);
  const paint = (v) => css(dip() < 0.14 ? blend(ground(v), dip.pick(tints), 0.4) : ground(Math.max(0, Math.min(1, v))));
  const work = pulls();
  const ok = (x, y) => x > 2 && x < 418 && y > 3 && y < 97;
  /** A pull along lane y; the hand rises and sinks a little on the way. */
  const drag = (x0, x1, y, width, v) => {
    for (let i = 0; i < 40; i++) {
      const [a, b] = [x0 + r() * i * 0.5, x1 - r() * i];
      if (b - a < width) return;
      const steps = Math.max(2, Math.round((b - a) / 40));
      const pts = Array.from({ length: steps + 1 }, (_, k) => {
        const x = a + ((b - a) * k) / steps;
        return [x, Math.max(4 + width * 0.56, Math.min(96 - width * 0.56, y + 4 * n(x / 130, y / 60) + r.gauss() * 0.4))];
      });
      if (fits(pts, width, ok)) return work.lay(pts, paint(v), width);
    }
  };
  // where the paint covers for certain: even at the top and bottom, torn at both ends
  const [left, right, top, low] = [[], [], [], []];
  for (let y = 11; y <= 89; y += r.range(3, 7)) left.unshift([14 + 9 * n(y / 9, 2) + r() * 4, y]);
  for (let y = 11; y <= 86; ) {
    const [x, gape] = [328 + 50 * n(y / 19, 7) + r() * 10, r.range(3.5, 10)];
    right.push([x, y], [x + 8 + 46 * r() ** 2, y + gape * r.range(0.25, 0.6)], [x + r.range(-14, 2), y + gape * 0.8]);
    y += gape;
  }
  for (let x = 24; x < 340; x += 24) {
    top.push([x, 9 + 2.2 * n(x / 50, 1)]);
    low.unshift([x, 91 + 2.2 * n(x / 50, 9)]);
  }
  const wash = `<path fill="${css(ground(0.44))}" d="${loop([...top, ...right, ...low, ...left])}"/>`;
  // the body: broad lanes that thin as the brush empties, then a second load over the first
  const lanes = [20, 80, 34, 66, 50];
  for (const [i, y] of lanes.entries()) drag(r.range(6, 13), r.range(330, 408), y, r.range(24, 31), 0.46 + dip.gauss() * 0.2 * wild + (i % 2) * 0.04);
  for (const y of [28, 74, 51, 16, 85]) drag(r.range(110, 210), r.range(376, 416), y + r.gauss() * 3, r.range(15, 23), 0.5 + dip.gauss() * 0.24 * wild);
  // the hairs, each with its own load, letting go one after another
  for (let i = 0; i < 74; i++) {
    const y = 8 + 84 * ((i * 0.618) % 1);
    const x = r() < 0.36 ? r.range(4, 16) : r.range(20, 330);
    drag(x, Math.min(417, x + r.range(60, 250)), y, r.range(1.5, 7.5), 0.5 + (dip() < 0.5 ? 1 : -1) * dip.range(0.1, 0.42) * wild);
  }
  // the last of the paint, off the ends of the longest hairs
  for (let i = 0; i < 15; i++) drag(r.range(250, 345), r.range(352, 418), r.range(9, 91), r.range(2.5, 9), 0.5 + dip.gauss() * 0.3 * wild);
  // thick paint where the brush was pressed on
  for (let i = 0; i < 7; i++) drag(r.range(5, 40), r.range(80, 190), r.range(14, 86), r.range(5, 10), 0.8 + dip.gauss() * 0.1);
  return { svg: plate(w, h, 1, wash, work.svg()).replace("<svg ", '<svg preserveAspectRatio="none" '), count: work.count };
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
  // Star glint, small enough to be nothing but its rays: each one pulled outward and lifted.
  spark() {
    const [r, work] = [rng(2), pulls()];
    /** Of many tries, the ray whose own taper comes closest to a straight-sided point. */
    const ray = (a, long, width, tone) => {
      let best = null;
      for (let i = 0; i < 600; i++) {
        const [q, k] = [a + r.gauss() * 0.02, r.range(4, 9)];
        const at = (d, o = 0) => [60 + Math.sin(q) * d + Math.cos(q) * o, 60 - Math.cos(q) * d + Math.sin(q) * o];
        const pts = [at(-k), at(long * 0.45, r.gauss() * 0.7), at(long - r() * 2)];
        const off = [0.2, 0.4, 0.7, 2.6].flatMap((px) => outline(pts, width, px)).reduce((sum, [x, y]) => {
          const [dx, dy] = [x - 60, y - 60];
          const [along, side] = [dx * Math.sin(a) - dy * Math.cos(a), Math.abs(dx * Math.cos(a) + dy * Math.sin(a))];
          return sum + Math.abs(side - Math.max(0, 1 - along / long) ** 1.5 * width * 0.5) * (along > long * 0.7 ? 3 : 1) + Math.max(0, along - long) * 9;
        }, 0);
        if (!best || off < best[0]) best = [off, pts];
      }
      work.lay(best[1], tone, width);
    };
    for (let i = 0; i < 4; i++) ray(Math.PI * (i / 2 + 0.25), 20, 9, r.pick(["#dfe6ff", "#fff0c8"]));
    for (const [i, tone] of [[1, "#fbf0cc"], [3, "#fff6d6"], [0, "#dfe6ff"], [2, "#e6ebff"]]) {
      ray((i * Math.PI) / 2, 57, 15, tone);
      ray((i * Math.PI) / 2, 46, 6, i % 2 ? "#fffbea" : "#faf7ee");
    }
    work.lay([[55, 62], [60, 59], [66, 58]], "#fffdf4", 10);
    return { svg: plate(120, 120, 1, work.svg()), count: work.count };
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
    const e = easel(img, { seed: 5, accents: ACCENT.metal, accentRate: 0.16, punch: 0.12 });
    const { r } = e;
    // the bar is drawn from end to end, the eyes are turned
    for (const [count, width, long, how] of [
      [22, 9, [90, 260], { streaks: 1.4, jitter: 9 }],
      [70, 4.5, [40, 150], { tol: 34, streaks: 0.4, jitter: 9 }],
      [110, 2.4, [30, 120], { tol: 44, jitter: 9 }],
    ])
      for (let i = 0; i < count; i++) {
        const y = 21 + 28.5 * ((i * 0.618 + r() * 0.04) % 1);
        const x = r.range(44, 350);
        const size = Math.min(r.range(...long), 372 - x);
        const bow = (q) => (y - 35.2) * 0.22 * (1 - ((q - 208) / 170) ** 2);
        const pts = Array.from({ length: Math.max(3, Math.round(size / 14)) }, (_, k, l = Math.max(3, Math.round(size / 14)) - 1) => [x + (size * k) / l, y + bow(x + (size * k) / l)]);
        e.stroke(r() < 0.2 ? pts.reverse() : pts, width, how);
      }
    for (const x of [32, 384])
      for (const [turns, width, span, how] of [
        [[25, 19, 12, 5], 8, [1.4, 2.6], { streaks: 0.8 }],
        [[26, 24, 21, 18, 14, 10, 6, 3], 3.8, [0.7, 1.7], { tol: 24, streaks: 0.2 }],
        [[26.3, 22, 20.5, 15, 11, 7], 2.2, [0.5, 1.4], { tol: 34 }],
      ])
        for (const k of turns)
          for (let a = r() * 6.28, end = a + 6.28; a < end; ) {
            const s = r.range(...span);
            e.stroke(arc([x, 35.2], k, a, s, Math.max(0.2, 5 / k)), width, { turn: 70, least: 2, ...how });
            a += s * 0.66;
          }
    // what makes it read as a machined thing: the lit top edge, the sunk panel, the gold bushes
    const { work } = e;
    const run = (y0, y1, x0, x1, width, tone) => {
      const at = (x) => [x, y0 + (y1 - y0) * (1 - ((x - 208) / 170) ** 2)];
      work.lay(Array.from({ length: 5 }, (_, i) => at(x0 + ((x1 - x0) * i) / 4)), tone, width);
    };
    for (const [x0, x1, tone] of [[60, 200, "#b9c3e6"], [142, 280, "#dfe6ff"], [230, 362, "#a3aeda"], [84, 176, "#faf7ee"], [206, 262, "#faf7ee"], [290, 340, "#f3efe2"]]) run(25, 21.4, x0, x1, 3.4, tone);
    for (const [x0, x1, tone] of [[356, 214, "#0e1436"], [250, 120, "#141a3c"], [150, 62, "#0e1436"], [300, 226, "#8a6238"]]) run(46.4, 49.6, x0, x1, 3, tone);
    for (const [y, x0, x1, tone] of [[30.4, 70, 236, "#0c1230"], [30.2, 190, 348, "#0e1436"], [41, 348, 196, "#7080b8"], [41.2, 240, 72, "#5f6fae"], [36, 96, 200, "#46548f"], [34.4, 214, 330, "#3a4783"]]) run(y, y, x0, x1, 2.6, tone);
    for (const x of [32, 384]) {
      const o = [x, 35.2];
      for (let i = 0; i < 4; i++) work.lay(arc(o, 24.6, r() * 0.6 + i * 1.57, 2, 0.3), i % 2 ? "#0c1230" : "#1a2350", 4.5);
      for (let i = 0; i < 5; i++) work.lay(arc(o, 20.6, i * 1.257 + r() * 0.5, r.range(1.7, 2.3), 0.3), r.pick(["#a8752a", "#c08a34", "#b47e30"]), 5);
      for (const [a, span, tone] of [[3.3, 1.7, "#f4dc8c"], [4.4, 1.3, "#fbeec0"], [0.5, 1.2, "#e6bd4c"]]) work.lay(arc(o, 20.6, a, span, 0.3), tone, 2.6);
      // the dome: dark below, a cold turn, one bright touch
      work.lay(arc(o, 11, 0.1, 2.9, 0.3), "#111842", 10);
      work.lay(arc(o, 11.5, 2.9, 2.6, 0.3), "#5f6fae", 8);
      work.lay(arc(o, 5, 0.6, 3.4, 0.5), "#2b3870", 8);
      work.lay(arc(o, 8.5, 3.3, 2, 0.4), "#c9d2ee", 5.5);
      work.lay([[x - 6, 29], [x + 1, 26.5], [x + 6, 28]], "#faf7ee", 4.5);
      work.lay(arc(o, 12.5, 1, 1.4, 0.3), "#b07c40", 2.5);
    }
    const bed = `<path fill="#141a3c" d="${silhouette(img, 1.1).map(loop).join("")}"/>`;
    return { svg: plate(w, h, 1.6, bed, work.svg()), study: img, count: work.count };
  },

  "swatch-ink": () => swatch([[0, "#070a20"], [0.5, "#0f1742"], [1, "#24358c"]], [P.violet, P.cobalt]),
  "swatch-bone": () => swatch([[0, "#cfc9c6"], [0.5, "#efe9da"], [1, "#fffaf0"]], [P.blush, P.ash]),
  "swatch-gold": () => swatch([[0, "#a8752a"], [0.5, "#dcae44"], [1, "#f4dc8c"]], [P.sienna, P.straw]),

  compass() {
    const [w, c] = [160, 80];
    const silver = material("silver");
    const gold = material("gold");
    const model = group(
      lathe3z(c, c, [[76, 0], [77, 8], [72, 13], [68, 9], [65, 13], [61, 6], [60, 2], [0.1, 2]], silver),
      ring(c, c, 70, 1.8, gold, 12),
      Array.from({ length: 24 }, (_, i) => ball(c + Math.cos((i / 24) * 6.283) * 70, c + Math.sin((i / 24) * 6.283) * 70, 2.2, gold, 13)),
    );
    const img = grade(expose(model, w, w, { res: 2, keyDir: [-0.4, 0.6, 1] }));
    const e = easel(img, { seed: 3, accents: ACCENT.metal, accentRate: 0.14, punch: 0.1 });
    const { r, work } = e;
    const o = [2 * c, 2 * c];
    const turn = (radii, width, span, how) => {
      for (const k of radii)
        for (let a = r() * 6.28, end = a + 6.28; a < end; ) {
          const s = r.range(...span);
          e.stroke(arc(o, k, a, s, Math.max(0.09, 7 / k)), width, how);
          a += s * 0.68;
        }
    };
    // the card, washed round in broad turns
    turn([22, 46, 70, 92, 110], 27, [0.7, 1.6], { streaks: 2, jitter: 6, turn: 130, gain: 30 });
    turn([60, 82, 101, 113], 10, [0.4, 1], { tol: 40, streaks: 0.5, jitter: 8, gain: 30 });
    // the rim, moulding by moulding
    turn([122, 132, 143, 150], 11, [0.8, 1.9], { streaks: 1, jitter: 8 });
    turn([121, 126, 130, 135, 140, 145, 149, 152], 5.5, [0.5, 1.5], { tol: 30, streaks: 0.2, jitter: 8, turn: 75 });
    turn([123, 128, 133, 140, 147, 151], 3, [0.4, 1.2], { tol: 46, jitter: 8, turn: 70 });
    // one gold thread all the way round, and the light along it
    for (let i = 0; i < 6; i++) work.lay(arc(o, 140.5, i * 1.047 + r() * 0.4, r.range(1.4, 1.9), 0.12), r.pick(["#b07a2c", "#c8923a", "#9c6c2a"]), 7);
    for (const [a, span, tone] of [[2.9, 1.1, "#f0d27e"], [3.7, 1.2, "#fbf1cd"], [4.7, 1, "#f0d27e"], [0.3, 1, "#e2b550"], [1.5, 0.8, "#e2b550"]]) work.lay(arc(o, 141, a, span, 0.12), tone, 3.6);
    // the marks of the card, flicked in from the rim
    const spoke = (a, from, to, width, tone, side = 0) => {
      const at = (k) => [o[0] + Math.sin(a) * k + Math.cos(a) * side, o[1] - Math.cos(a) * k + Math.sin(a) * side];
      work.lay([at(from), at((from + to) / 2), at(to)], tone, width);
    };
    for (let i = 0; i < 32; i++) spoke((i / 32) * 6.283, 115, i % 8 === 0 ? 80 : i % 4 === 0 ? 93 : 102, i % 8 === 0 ? 8.5 : i % 4 ? 4 : 6, P.midnight);
    // the star: every point two facets, one to the light and one from it, lifted at the tip
    for (const [step, long, width] of [[2, 54, 17], [4, 74, 22]])
      for (let i = step === 2 ? 2 : 0; i < 16; i += 4) {
        const a = (i / 16) * 6.283;
        spoke(a, 0, long, width, "#1c2450");
        const lit = Math.cos(a + 0.9) > 0 ? 1 : -1;
        spoke(a, 8, long * 0.86, width * 0.42, "#6f7fb8", lit * width * 0.2);
        spoke(a, 5, long * 0.8, width * 0.34, "#0e1436", -lit * width * 0.22);
      }
    work.lay([[156, 163], [160, 159], [165, 157]], "#a9b4dc", 9);
    const bed = `<circle cx="${o[0]}" cy="${o[1]}" r="153" fill="#1a2146"/><circle cx="${o[0]}" cy="${o[1]}" r="119" fill="#a9a9b8"/>`;
    return { svg: plate(w, w, 2, bed, work.svg()), study: img, count: work.count };
  },

  needle() {
    const [w, c] = [160, 80];
    const half = (s, dir, mat) => plate3((k) => k.m(c, c + dir * 52).l(c + s * 10, c).l(c, c + dir * -4), 5, mat, { bevel: 1.5 });
    const model = group(half(1, -1, material("gold")), half(-1, -1, material("gold", { color: 0xf0d69a })), half(1, 1, material("steel", { color: 0x3a4a9c })), half(-1, 1, material("steel")), ball(c, c, 6.5, material("silver"), 6), rod([c, c, 6], [c, c, 14], 2.4, material("gold")));
    const img = grade(expose(model, w, w, { res: 3, keyDir: [-0.5, 0.5, 1] }));
    const e = easel(img, { seed: 4, accents: ACCENT.metal, accentRate: 0.14, punch: 0.12 });
    const { r } = e;
    const o = 3 * c;
    // each facet is drawn from the pivot and lifted at the point
    for (const [count, width, from, how] of [[4, 15, [4, 30], { streaks: 1, jitter: 7 }], [12, 6, [6, 90], { tol: 20, jitter: 10 }], [14, 3.5, [10, 110], { tol: 26, jitter: 10 }]])
      for (const dir of [-1, 1]) for (const side of [-1, 1])
        for (let i = 0; i < count; i++) {
          const [y0, k] = [r.range(...from), 0.12 + 0.76 * ((i * 0.618 + r() * 0.2) % 1)];
          const y1 = y0 + (152 - y0) * r.range(0.55, 1);
          const pts = Array.from({ length: 9 }, (_, j) => { const y = y0 + ((y1 - y0) * j) / 8; return [o + side * k * 29 * (1 - y / 157), o + dir * y]; });
          e.stroke(pts, width, { turn: 120, spill: 0.5, ...how });
        }
    for (const k of [-1, 1]) e.work.lay([[o + k * 14, o + 1.5], [o + k * 21, o], [o + k * 29, o + 0.5]], "#101640", 4);
    // the pivot: a dark seat, a silver collar, a gold pin
    for (const [k, a, span, tone, width] of [[17, 0.2, 3.6, "#0c1230", 9], [17, 2.4, 4.4, "#151c46", 9], [11, 0.4, 3, "#5f6fae", 9], [11, 2.5, 4, "#9aa6d4", 9], [12, 3.5, 2, "#f3efe2", 5], [3, 0.5, 4, "#a8752a", 9], [3, 3.2, 2, "#f4dc8c", 5]]) e.work.lay(arc([o, o], k, a, span, 0.34), tone, width);
    const bed = [[1, "#a8752a"], [-1, "#1a2350"]].map(([k, tone]) => `<path fill="${tone}" d="${loop([[o, o - k * 156], [o + 30, o], [o - 30, o]])}"/>`).join("");
    return { svg: plate(w, w, 3, bed, e.work.svg()), study: img, count: e.work.count };
  },
};
