import { rng } from "../../painter.js";
import { outline } from "./pulls.js";

// Lines laid in one breath. The page's brush smooths a stroke through fourteen
// samples, too few for a spiral: long turning lines are drawn here instead, as
// the outline a pressed and lifted brush leaves. `sheaf` collects both kinds.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Pressure along a stroke: set down, leaned on, lifted. */
export const swell = (w, { from = 0.4, to = 0.05, press = 0.16, lift = 0.6, ease = 0.85 } = {}) => (t) =>
  w * (t < press ? from + (1 - from) * Math.sin((1.5708 * t) / press) : 1) * (t > 1 - lift ? to + (1 - to) * ((1 - t) / lift) ** ease : 1);

/** Closed outline of a line whose width is a function of 0..1. Points are eased by arc length. */
export function ribbon(pts, width, r, { rough = 0.05, step = 0 } = {}) {
  const w = typeof width === "function" ? width : swell(width);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const long = at[at.length - 1] || 1;
  const n = step ? Math.max(3, Math.round(long / step)) : pts.length - 1;
  const [wave, phase, tilt] = [r.range(7, 15), r() * 6.28, r.range(-0.5, 0.5)];
  let k = 0;
  const mid = Array.from({ length: n + 1 }, (_, i) => {
    const l = step ? (long * i) / n : at[i];
    while (k < pts.length - 2 && at[k + 1] < l) k++;
    const t = clamp((l - at[k]) / (at[k + 1] - at[k] || 1));
    return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t, l / long];
  });
  const [left, right] = [[], []];
  mid.forEach(([x, y, t], i) => {
    const [a, b] = [mid[Math.max(0, i - 1)], mid[Math.min(n, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const half = (w(t) / 2) * (1 + rough * 1.6 * Math.sin(phase + t * wave));
    const heel = i ? 0 : half * tilt;
    const [p, q] = [half * (1 + r.gauss() * rough), half * (1 + r.gauss() * rough)];
    left.push([x - uy * p + ux * heel, y + ux * p + uy * heel]);
    right.push([x + uy * q - ux * heel, y - ux * q - uy * heel]);
  });
  // the brush touches down round-shouldered
  const [a, b] = [left[0], right[0]];
  const h = Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.28;
  const l = Math.hypot(mid[1][0] - mid[0][0], mid[1][1] - mid[0][1]) || 1;
  const heel = [(a[0] + b[0]) / 2 - ((mid[1][0] - mid[0][0]) / l) * h, (a[1] + b[1]) / 2 - ((mid[1][1] - mid[0][1]) / l) * h];
  return [...left, ...right.reverse(), heel];
}

/**
 * A flat brush set down square and dragged along `along`: a straight heel, edges
 * that give a little, and one far corner that leaves the canvas last.
 * `on(u, v)` places a point, u along the stroke and v across it, both 0..1.
 */
export function dab(on, r, { drag = 0.3, wear = 0.05 } = {}) {
  const k = () => r.gauss() * wear;
  const side = r() < 0.5 ? 0 : 1;
  const [far, near] = [1 + drag * r.range(0.2, 1), 1 - drag * r.range(0.1, 0.8)];
  const v = (t) => (side ? t : 1 - t);
  return [
    on(k(), v(k())),
    on(k() - 0.03, v(0.5 + k())),
    on(k(), v(1 + k())),
    on(0.55 + k(), v(1 + wear * r.range(-0.4, 1.6))),
    on(near, v(0.98 - drag * 0.2)),
    on(near + (far - near) * r.range(0.1, 0.4), v(0.42 + k())),
    on(far, v(r.range(0.02, 0.16))),
    on(0.5 + k(), v(-wear * r.range(-0.6, 1.2))),
  ];
}

const half = (v) => Math.round(v * 2) / 2;
const path = (pts, close) => {
  let [px, py] = pts[0].map(half);
  let d = `M${px} ${py}`;
  let run = false;
  for (const p of pts.slice(1)) {
    const [x, y] = p.map(half);
    if (x === px && y === py) continue;
    const [ax, ay] = [x - px, y - py];
    d += `${run ? (ax < 0 ? "" : " ") : "l"}${ax}${ay < 0 ? "" : " "}${ay}`;
    [px, py, run] = [x, y, true];
  }
  return d + (run ? "" : "h0") + (close ? "z" : "");
};

/**
 * One layer of hand work. Shapes and pulls of one colour are gathered, so inside a
 * layer nothing may count on lying over its neighbour; put that in the next layer.
 */
export function sheaf() {
  const [shapes, lines] = [new Map(), new Map()];
  let count = 0;
  const put = (map, key, d) => { map.set(key, (map.get(key) ?? "") + d); count++; };
  const dim = (o) => (o < 1 ? ` opacity="${o.toFixed(2)}"` : "");
  return {
    fill: (pts, c, o = 1) => put(shapes, `${c}|${o}`, path(pts, true)),
    pull: (pts, c, w, o = 1) => put(lines, `${c}|${o}|${Math.max(0.5, half(w))}`, path(pts, false)),
    get count() { return count; },
    svg: () =>
      [...shapes].map(([k, d]) => { const [c, o] = k.split("|"); return `<path fill="${c}"${dim(Number(o))} d="${d}"/>`; }).join("") +
      (lines.size ? `<g data-brush="1" fill="none">${[...lines].map(([k, d]) => { const [c, o, w] = k.split("|"); return `<path stroke="${c}" stroke-width="${w}"${dim(Number(o))} d="${d}"/>`; }).join("")}</g>` : ""),
  };
}

/**
 * A long line in overlapping pulls, each set down, dragged and lifted where the arm
 * gives out; none runs round a corner. `tone` is a list, or a function of the
 * pull's middle point that may return null to leave the place bare.
 */
export function along(m, pts, width, tone, r, { long = [40, 130], keep = 1, bite = [0.08, 0.3], wobble = 0.6, back = 0.25, fade = [1] } = {}) {
  const runs = [[pts[0]]];
  for (let i = 1; i < pts.length; i++) {
    const [p, a, b] = [pts[i - 2], pts[i - 1], pts[i]];
    const turn = p ? Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(a[1] - p[1], a[0] - p[0]) : 0;
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 0.55) runs.push([a]);
    runs[runs.length - 1].push(b);
  }
  for (const run of runs) {
    const at = [0];
    for (let i = 1; i < run.length; i++) at.push(at[i - 1] + Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]));
    const total = at[at.length - 1];
    const on = (l) => {
      let i = 1;
      while (i < run.length - 1 && at[i] < l) i++;
      const t = clamp((l - at[i - 1]) / (at[i] - at[i - 1] || 1));
      return [0, 1].map((d) => run[i - 1][d] + (run[i][d] - run[i - 1][d]) * t);
    };
    for (let l = 0; l < total - 1; ) {
      let to = Math.min(total, l + r.range(...long));
      if (total - to < long[0] / 2) to = total;
      if (r() < keep) {
        const n = Math.max(2, Math.ceil((to - l) / 11));
        const [ox, oy, dx, dy] = Array.from({ length: 4 }, () => r.gauss() * wobble);
        const line = Array.from({ length: n + 1 }, (_, i) => { const [x, y] = on(l + ((to - l) * i) / n); return [x + ox + (dx * i) / n, y + oy + (dy * i) / n]; });
        const c = typeof tone === "function" ? tone(...line[n >> 1]) : r.pick(tone);
        if (c) m.pull(r() < back ? line.reverse() : line, c, width * r.range(0.75, 1.4), r.pick(fade));
      }
      if (to === total) break;
      l = to - (to - l) * r.range(...bite);
    }
  }
}

/** Shapes and pulls kept in the order they are laid. */
export function sequence() {
  const out = [];
  let [open, count] = [false, 0];
  const put = (brushed, el) => {
    if (brushed !== open) out.push(brushed ? '<g data-brush="1" fill="none">' : "</g>");
    open = brushed;
    out.push(el);
    count++;
  };
  return {
    lay: (pts, tone, width) => put(true, `<path stroke="${tone}" stroke-width="${Math.max(0.5, half(width))}" d="${path(pts, false)}"/>`),
    shape: (pts, tone) => put(false, `<path fill="${tone}" d="${path(pts, true)}"/>`),
    get count() { return count; },
    svg: () => out.join("") + (open ? "</g>" : ""),
  };
}

/** Reads the colour of a study round a point. */
export const dipper = ({ width: w, height: h, data }) => (x, y, s = 3) => {
  const c = [0, 0, 0, 0];
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const k = (clamp(Math.round(y + j * s), 0, h - 1) * w + clamp(Math.round(x + i * s), 0, w - 1)) * 4;
    if (data[k + 3] < 100) continue;
    for (let m = 0; m < 3; m++) c[m] += data[k + m];
    c[3]++;
  }
  return c[3] ? c.slice(0, 3).map((v) => v / c[3]) : null;
};
export const tint = (c, step = 12) => `#${c.map((v) => clamp(Math.round(v / step) * step, 0, 255).toString(16).padStart(2, "0")).join("")}`;

const inside = (poly, x, y) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[ax, ay], [bx, by]] = [poly[i], poly[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
/**
 * The brush's temper comes from where a stroke starts and ends. Shifts the ends by
 * a hair until the stroke fills `shape` best without leaving it.
 */
export function audition(pts, width, shape, seed, tries = 40) {
  const r = rng(seed);
  let best = null;
  for (let i = 0; i < tries; i++) {
    const last = pts.length - 1;
    const line = pts.map(([x, y], k) => (i && (k === 0 || k === last) ? [x + r.gauss() * width * 0.12, y + r.gauss() * width * 0.12] : [x, y]));
    const w = width * (i ? r.range(0.85, 1.15) : 1);
    const edge = outline(line, w, 1.4);
    let area = 0;
    let out = 0;
    edge.forEach(([x, y], k) => {
      const [a, b] = edge[(k + 1) % edge.length];
      area += (x * b - a * y) / 2;
      if (!inside(shape, x, y)) out++;
    });
    const score = Math.abs(area) * (1 - (1.6 * out) / edge.length);
    if (!best || score > best[0]) best = [score, line, w];
  }
  return best.slice(1);
}
