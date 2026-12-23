import { blend, chan, P, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { field } from "../studio.js";
import { bleed } from "./sky.js";

const css = (c, step = 3) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v / step) * step)).toString(16).padStart(2, "0")).join("")}`;

const light = ([r, g, b]) => 0.3 * r + 0.59 * g + 0.11 * b;
/** One pull of the brush along `pts`. */
const mark = (pts, width, color, alpha = 1) => {
  let [px, py] = pts[0].map(Math.round);
  let d = `M${px} ${py}l`;
  for (const p of pts.slice(1)) {
    const [x, y] = p.map(Math.round);
    d += `${x - px} ${y - py} `;
    [px, py] = [x, y];
  }
  return `<path stroke="${color}"${alpha < 1 ? ` stroke-opacity="${alpha.toFixed(2)}"` : ""} stroke-width="${width < 5 ? Math.round(width * 2) / 2 : Math.round(width)}" d="${d.trim()}"/>`;
};
const brushed = (paths) => `<g data-brush="1" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.join("")}</g>`;

/**
 * Long pulls of a wide flat brush, laid one over the other. Each is a body of
 * paint, then what the hairs do in it: staggered starts that ragged the heel,
 * furrows in light and shadow, a lip of paint pushed up along one edge.
 */
function drag(img, { w: W, gap, seed, flow, long, hairs, relief = 6, jitter = 3, stray = 0.14, cross = 0.1, tints = [], tint = 0.3, hold = 0, quant = 3 }) {
  const { width: w, height: h, data } = img;
  const r = rng(seed);
  const dip = (x, y) => {
    const c = [0, 0, 0];
    for (let k = 0; k < 9; k++) {
      const px = Math.max(0, Math.min(w - 1, Math.round(x + ((k % 3) - 1) * W * 0.3)));
      const py = Math.max(0, Math.min(h - 1, Math.round(y + (Math.floor(k / 3) - 1) * W * 0.3)));
      for (let i = 0; i < 3; i++) c[i] += data[(py * w + px) * 4 + i] / 9;
    }
    return c;
  };
  const cell = W * gap;
  const starts = [];
  for (let y = -cell; y < h + cell; y += cell) for (let x = -cell; x < w + cell; x += cell) starts.push([x + r() * cell, y + r() * cell]);
  for (let i = starts.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [starts[i], starts[j]] = [starts[j], starts[i]];
  }
  const out = [];
  const lay = (pts, width, color) => out.push(mark(pts, width, css(color, quant)));
  for (const [cx, cy] of starts) {
    const wide = W * r.range(0.62, 1.3);
    const length = W * r.range(long[0], long[1]);
    const lean = r.gauss() * stray + (r() < cross ? r.pick([-1, 1]) * r.range(0.3, 0.7) : 0);
    const way = r() < 0.24 ? -1 : 1;
    const n = Math.max(3, Math.round(length / (W * 0.8)));
    // walk back half the stroke, so the place that asked for paint gets its middle
    const walk = (sign) => {
      let [x, y] = [cx, cy];
      const line = [];
      for (let k = 0; k < n; k++) {
        const a = flow(x, y) + lean;
        x += Math.cos(a) * sign * (length / n / 2);
        y += Math.sin(a) * sign * (length / n / 2);
        if (k % 2 || k === n - 1) line.push([x, y]);
      }
      return line;
    };
    const spine = [...walk(-way).reverse(), [cx, cy], ...walk(way)];
    const last = spine.length - 1;
    /** A point on the stroke: t along it (a little past the ends is fine), o across it in widths. */
    const on = (t, o) => {
      const i = Math.max(0, Math.min(last - 1, Math.floor(t * last)));
      const [a, b] = [spine[i], spine[i + 1]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dy) || 1;
      const k = t * last - i;
      return [a[0] + dx * k - (dy / l) * o * wide, a[1] + dy * k + (dx / l) * o * wide];
    };
    let col = dip(...spine[Math.floor(last / 2)]);
    if (tints.length) {
      // `hold` keeps a broken colour near the value of the paint it goes into
      const mix = chan(r.pick(tints));
      const lift = (light(col) - light(mix)) * hold;
      col = blend(col, mix.map((v) => v + lift), r() ** 2 * tint);
    }
    const value = r.gauss() * jitter;
    const cool = r.gauss() * jitter * 0.25;
    const tone = (v, warm = 0) => [col[0] + value - cool + v + warm, col[1] + value + v, col[2] + value + cool + v - warm];
    lay(spine, wide, tone(0));
    // light falls from the upper left: which edge of this stroke stands up into it
    const [a, b] = [spine[0], spine[last]];
    const sun = ((b[1] - a[1]) * 0.5 - (b[0] - a[0]) * 0.86) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
    const furrow = (o, from, to, width, v, warm = 0) => {
      const steps = Math.max(1, Math.round((to - from) * last * 0.75));
      lay(Array.from({ length: steps + 1 }, (_, k) => {
        const t = from + ((to - from) * k) / steps;
        return on(t, o * (1 - 0.3 * Math.max(0, t) ** 2));
      }), Math.max(1, width), tone(v, warm));
    };
    const load = r.range(0.5, 1.2);
    // the heel: tufts of the same paint that land a little before or after each other
    const inch = wide / length;
    if (hairs) for (const o of [-0.4, -0.22, -0.02, 0.2, 0.4]) furrow(o + r.gauss() * 0.08, r.range(-0.42, 0.04) * inch, r.range(0.8, 2.2) * inch, Math.min(22, wide * r.range(0.06, 0.21)), r.gauss() * relief * 0.4);
    const many = Math.round(hairs * r.range(0.6, 1.3));
    for (let k = 0; k < many; k++) {
      const o = ((k + r()) / many - 0.5) * 0.92;
      const from = r() < 0.55 ? r.range(-0.5, 0.3) * inch : r.range(0.05, 0.5);
      furrow(o, from, r.range(Math.max(0.55, from + 0.25), 1.03), Math.min(17, wide * (0.03 + 0.11 * r() ** 1.5)), (r.gauss() * 1.5 + 0.1) * relief * load, r.gauss() * jitter * 0.25);
    }
    if (r() < 0.6) {
      const side = r.pick([-1, 1]);
      const from = r.range(0, 0.2);
      furrow(side * r.range(0.34, 0.44), from, from + r.range(0.4, 0.72), wide * r.range(0.05, 0.09), Math.sign(side * sun || 1) * relief * 2.1 * load);
    }
  }
  return { body: brushed(out), count: out.length };
}

/** Setting-out lines in chalk: a dusty pull along the rule, then the grains that catch on the weave where the hand pressed. */
function setting(r, n, w, h) {
  const out = [];
  const tones = ["#b9c6ff", "#a3b2f2", "#cfd8ff"];
  const rule = (at, length, weight, wide) => {
    const drift = r() * 90;
    const press = (s) => 0.6 + n.fbm(s / 380 + drift, drift, 2) * 1.7;
    for (let s = -r() * 60; s < length; ) {
      const run = r.range(60, 230);
      const push = press(s + run / 2);
      if (push > 0.1) out.push(mark([0, 0.5, 1].map((t) => at(s + run * t, r.gauss() * 1.6)), wide * (0.7 + push * 0.7), r.pick(tones), Math.min(0.42, weight * (0.25 + push * 0.4))));
      s += run * r.range(0.72, 1.1);
    }
    for (let s = r() * 20; s < length; s += r.range(9, 30) / weight) {
      const push = press(s);
      if (r() > push * 0.95) continue;
      const long = r() ** 2 * 26 + 5;
      const off = r.gauss() * wide * 0.7;
      out.push(mark([at(s, off), at(s + long, off + r.gauss() * 1.2)], wide * r.range(0.35, 0.95), r.pick(tones), Math.min(0.8, r.range(0.25, 0.75) * (0.5 + push * 0.6))));
    }
  };
  const line = (x0, y0, x1, y1, weight, wide) => {
    const l = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / l, (y1 - y0) / l];
    rule((s, off) => [x0 + ux * s - uy * off, y0 + uy * s + ux * off], l, weight, wide);
  };
  for (let i = 1; i < 16; i++) line(i * 150 + r.gauss() * 3, 0, i * 150 + r.gauss() * 4, h, i % 4 ? 0.34 : 0.8, i % 4 ? 2.4 : 4);
  for (let i = 1; i < 10; i++) line(0, i * 150 + r.gauss() * 3, w, i * 150 + r.gauss() * 4, i % 4 ? 0.34 : 0.8, i % 4 ? 2.4 : 4);
  line(-20, h * 0.96, w * 0.8, -20, 0.45, 2.8);
  line(w * 0.1, -20, w, h * 0.86, 0.4, 2.8);
  for (const [cx, cy, R] of [[0.36, 0.48, 640], [0.36, 0.48, 720], [0.86, 0.8, 260]]) {
    const turn = r() * 6.28;
    rule((s, off) => [cx * w + Math.cos(turn + s / R) * (R + off), cy * h + Math.sin(turn + s / R) * (R + off)], 6.4 * R, 0.6, 3.2);
  }
  return brushed(out);
}

export default {
  // Off-white oil worked over a canvas with a wide flat brush: bone, warm white, grey-lilac, a breath of blush.
  "ground-paper"() {
    const [w, h] = [2400, 1500];
    const n = noise2(3);
    const wash = ramp([[0, "#d3d4de"], [0.4, "#e8e6e4"], [0.7, "#efede8"], [1, "#f6f3ec"]]);
    const img = field(w, h, (px, py) => {
      const [x, y] = [px / 900, py / 900];
      const wx = x + 0.5 * n.fbm(x, y, 4);
      let c = wash(0.6 + n.fbm(wx * 1.3, y * 1.6, 3) * 0.8);
      c = blend(c, "#c9cede", Math.max(0, n.fbm(wx * 1.1 + 8, y * 1.3 - 3, 3) - 0.06) * 0.9);
      return blend(c, "#e6d5cf", Math.max(0, n.fbm(wx * 0.9 - 7, y * 1.1 + 6, 3) - 0.04) * 0.85);
    });
    /** Slow passages: the arm swings one way for a while, then turns. */
    const sweep = (x, y) => -0.3 + n.fbm(x / 1500 + 2, y / 1150 - 4, 2) * 2.5;
    const tints = ["#f7f3ea", "#dcdce8", "#eedfd9", "#efe9dc"];
    const coats = [
      drag(img, { w: 170, gap: 0.52, seed: 10, flow: sweep, long: [3, 5], hairs: 0, cross: 0 }),
      drag(img, { w: 150, gap: 0.56, seed: 15, flow: sweep, long: [3, 6.4], hairs: 8, tints, cross: 0 }),
      drag(img, { w: 78, gap: 1.35, seed: 17, flow: sweep, long: [3.4, 8], hairs: 5, tints, stray: 0.24, cross: 0 }),
      drag(img, { w: 27, gap: 6.2, seed: 13, flow: sweep, long: [5, 11], hairs: 2, tints, tint: 0.45, cross: 0 }),
    ];
    return { svg: bleed(w, h, 60, "#eae8e5", coats.map((c) => c.body).join("")), study: img, count: coats.reduce((t, c) => t + c.count, 0) };
  },

  // Prussian blue canvas for the drafting scene, scrubbed on, with chalk setting-out lines.
  "ground-prussian"() {
    const [w, h] = [2400, 1500];
    const n = noise2(22);
    const tone = ramp([[0, "#0a1246"], [0.4, "#142a86"], [0.7, "#1f3fae"], [1, "#4a68d6"]]);
    const img = field(w, h, (px, py) => {
      const [x, y] = [px / 900, py / 900];
      const wx = x + 0.6 * n.fbm(x * 1.2, y * 1.2, 4);
      const vig = Math.hypot((px - w * 0.36) / w, (py - h * 0.48) / h);
      let c = tone(0.735 - vig * 0.95 + n.fbm(wx * 1.7, y * 1.7, 5) * 0.62);
      c = blend(c, P.violet, Math.max(0, n.fbm(wx * 1.1 + 4, y - 8, 4)) * 0.4);
      return blend(c, P.teal, Math.max(0, n.fbm(wx * 1.3 - 9, y * 1.4 + 2, 4)) * 0.4);
    });
    const scrub = (x, y) => Math.PI / 4 + n.fbm(x / 1050, y / 860, 2) * 2.1;
    const tints = [P.violet, P.teal, P.cobalt, P.periwinkle];
    const coats = [
      drag(img, { w: 150, gap: 0.5, seed: 20, flow: scrub, long: [2.6, 4.6], hairs: 0, jitter: 5, quant: 5, cross: 0 }),
      drag(img, { w: 118, gap: 0.62, seed: 21, flow: scrub, long: [2.2, 5.4], hairs: 9, relief: 7, jitter: 5, stray: 0.26, cross: 0.12, tints, tint: 0.32, hold: 0.8, quant: 5 }),
      drag(img, { w: 62, gap: 1.3, seed: 22, flow: scrub, long: [2.8, 7], hairs: 6, relief: 8, jitter: 6, stray: 0.3, cross: 0.08, tints, tint: 0.36, hold: 0.8, quant: 5 }),
      drag(img, { w: 22, gap: 5, seed: 23, flow: scrub, long: [4, 11], hairs: 2, relief: 9, jitter: 7, stray: 0.24, tints, tint: 0.45, hold: 0.8, quant: 5 }),
    ];
    const chalk = setting(rng(8), n, w, h);
    return { svg: bleed(w, h, 50, "#15298a", coats.map((c) => c.body).join("") + chalk), study: img, count: coats.reduce((t, c) => t + c.count, 0) };
  },
};
