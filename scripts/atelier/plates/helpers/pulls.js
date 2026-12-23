import { pull } from "../../../../lib/ink/brush.js";
import { rng } from "../../painter.js";

// Hand-laid pulls of the brush, for forms too narrow to leave to the painter.
// Every stroke is tried out before it is laid: the engine lifts off along a
// straight line, so on a tight curve a long tail can leave the form.

const half = (v) => Math.round(v * 2) / 2;

/** Points along the outline the engine draws for a stroke. */
export function outline(pts, width, px) {
  const flat = pts.flatMap(([x, y]) => [half(x), half(y)]);
  const out = [];
  let [cx, cy] = [0, 0];
  const put = (x, y) => out.push(([cx, cy] = [x, y]));
  const to = {
    moveTo: put,
    lineTo: put,
    quadraticCurveTo(a, b, x, y) {
      out.push([(cx + 2 * a + x) / 4, (cy + 2 * b + y) / 4]);
      put(x, y);
    },
    closePath() {},
  };
  pull(to, flat, pts.length, width, px);
  return out;
}
const SCALES = [0.6, 1, 1.5, 2.2, 3.2, 4.5, 6.5];
/** Whether a stroke stays where `ok(x, y)` allows it at every size it is drawn. */
export const fits = (pts, width, ok) => SCALES.every((px) => outline(pts, width, px).every(([x, y]) => ok(x, y)));

/** Collects brushed strokes in the order they are laid. */
export function pulls() {
  const out = [];
  return {
    lay(pts, tone, width) {
      let [px, py] = pts[0].map(half);
      let d = `M${px} ${py}${pts.length > 1 ? "l" : "h0"}`;
      pts.slice(1).forEach(([x, y], i) => {
        const [ax, ay] = [half(x) - px, half(y) - py];
        d += `${i && ax >= 0 ? " " : ""}${ax}${ay < 0 ? "" : " "}${ay}`;
        [px, py] = [half(x), half(y)];
      });
      out.push(`<path stroke="${tone}" stroke-width="${half(width)}" d="${d}"/>`);
    },
    get count() { return out.length; },
    svg: () => `<g data-brush="1" fill="none" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g>`,
  };
}

/**
 * Repaints a study with strokes whose paths are given, not found: for turned and
 * cut things the hand already knows the way round. `stroke` lays one only where
 * the picture still differs from the study by `tol`, takes its colour from what
 * it covers, ends it where the study turns another colour, and shortens or slims
 * it until it stays on the form.
 */
export function easel(img, { seed = 1, quant = 12, accents = [], accentRate = 0.12, accentMix = 0.4, slack = 1.5, punch = 0 } = {}) {
  const { width: w, height: h, data } = img;
  const r = rng(seed);
  const work = pulls();
  const g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[((y | 0) * w + (x | 0)) * 4 + 3] > 128;
  const within = (s) => (x, y) => on(x, y) || on(x - s, y) || on(x + s, y) || on(x, y - s) || on(x, y + s);
  const hues = accents.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v / quant) * quant)).toString(16).padStart(2, "0")).join("")}`;
  const gap = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  /** Mean colour across the brush at each point, of the study and of the picture so far. */
  const probe = (pts, width) => {
    const box = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    const [bx, by] = [Math.floor(box[0] - width), Math.floor(box[1] - width)];
    const now = g.getImageData(bx, by, Math.ceil(box[2] + width) - bx + 1, Math.ceil(box[3] + width) - by + 1);
    return pts.map(([x, y], i) => {
      const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
      const [want, have, k] = [[0, 0, 0], [0, 0, 0], [0, 0]];
      for (const o of [-0.32, -0.16, 0, 0.16, 0.32]) {
        const [u, v] = [Math.round(x - ((n[1] - m[1]) / l) * o * width), Math.round(y + ((n[0] - m[0]) / l) * o * width)];
        if (!on(u, v)) continue;
        const [i0, j0] = [(v * w + u) * 4, ((v - by) * now.width + u - bx) * 4];
        for (let c = 0; c < 3; c++) want[c] += data[i0 + c];
        k[0]++;
        if (now.data[j0 + 3] < 128) have[0] -= 400;
        else for (let c = 0; c < 3; c++) have[c] += now.data[j0 + c];
      }
      return k[0] ? [want.map((v) => v / k[0]), have.map((v) => v / k[0])] : null;
    });
  };
  const put = (pts, tone, width) => {
    work.lay(pts, tone, width);
    g.fillStyle = tone;
    g.beginPath();
    pull(g, pts.flatMap(([x, y]) => [half(x), half(y)]), pts.length, half(width), 2);
    g.fill();
  };
  return {
    r, on, work,
    stroke(path, width, { tol = 0, turn = 90, least = 3, streaks = 0, jitter = 10, gain = 0, over = 0, spill = slack, short = 2 } = {}) {
      const near = within(spill);
      let pts = path;
      const seen = probe(pts, width);
      const gone = seen.indexOf(null);
      if (gone >= 0) pts = pts.slice(0, gone);
      if (pts.length < short) return false;
      const col = [...seen[0][0]];
      for (let i = 1; i < pts.length; i++) {
        if (i >= least && gap(seen[i][0], col) > turn) {
          pts = pts.slice(0, i);
          break;
        }
        for (let c = 0; c < 3; c++) col[c] += (seen[i][0][c] - col[c]) / (i + 1);
      }
      if (lum(col) < over) return false;
      if (tol && pts.reduce((sum, _, i) => sum + gap(seen[i][1], seen[i][0]) - gap(col, seen[i][0]) * 0.5, 0) / pts.length < tol) return false;
      let lw = width * r.range(0.86, 1.25);
      while (!fits(pts, half(lw), near)) {
        if (pts.length > least) pts = pts.slice(0, -1);
        else if (lw > width * 0.55) lw *= 0.82;
        else if (pts.length > 2) pts = pts.slice(0, -1);
        else return false;
      }
      if (hues.length && r() < accentRate) {
        const like = hues.filter((t) => Math.abs(lum(t) - lum(col)) < 74);
        if (like.length) {
          const t = r.pick(like);
          const [m, d] = [accentMix * r.range(0.5, 1.2), (lum(col) - lum(t)) * 0.7];
          for (let c = 0; c < 3; c++) col[c] += (t[c] + d - col[c]) * m;
        }
      }
      // averaging over a whole pull greys the paint: push it back away from the middle
      const [v, cool] = [r.gauss() * jitter + gain + (lum(col) - 118) * punch, r.gauss() * jitter * 0.45];
      const tone = (o) => hex([col[0] + v - cool + o, col[1] + v + o, col[2] + v + cool + o]);
      const line = ease(pts, 0.45);
      put(line, tone(0), lw);
      // hairs left standing in the wet paint, light on one side and dark on the other
      const hairs = Math.floor(streaks + r());
      for (let b = 0; b < hairs && pts.length > 2; b++) {
        const o = r.range(-0.36, 0.36) * lw;
        const last = pts.length - 1;
        const from = Math.floor(r() * 0.4 * last);
        const run = pts.slice(from, Math.max(from + 2, Math.ceil(last * r.range(0.65, 1)) + 1)).map(([x, y], i, l) => {
          const [m, n] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]];
          const d = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
          return [x - ((n[1] - m[1]) / d) * o, y + ((n[0] - m[0]) / d) * o];
        });
        const hair = Math.max(1, lw * r.range(0.08, 0.24));
        if (run.length > 1 && fits(run, half(hair), near)) put(ease(run, 0.45), tone((r() < 0.5 ? 1 : -0.85) * jitter * r.range(0.8, 2.6)), hair);
      }
      return true;
    },
  };
}

/** Closed outlines of everything solid in a study, one loop per edge, holes included. */
export function silhouette(img, tol = 0.7) {
  const { width: w, height: h, data } = img;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 128;
  const next = new Map();
  const key = (x, y) => y * (w + 1) + x;
  const add = (x, y, a, b) => { const k = key(x, y); next.set(k, [...(next.get(k) ?? []), [a, b]]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y)) continue;
    if (!on(x, y - 1)) add(x, y, x + 1, y);
    if (!on(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) add(x, y + 1, x, y);
  }
  const loops = [];
  for (const start of next.keys()) {
    const loop = [];
    let k = start;
    while (next.get(k)?.length) {
      const [x, y] = next.get(k).pop();
      loop.push([x, y]);
      k = key(x, y);
    }
    if (loop.length > 40) loops.push([...ease(loop.slice(0, loop.length >> 1), tol), ...ease(loop.slice(loop.length >> 1), tol)]);
  }
  return loops;
}
/** The straight and curved runs of a loop between its corners, `inset` px inside the form, ready to be cut in. */
export function edges(loop, inset, corner = 0.6) {
  const n = loop.length;
  const way = (i) => Math.atan2(loop[(i + 1) % n][1] - loop[i % n][1], loop[(i + 1) % n][0] - loop[i % n][0]);
  const bend = (i) => Math.abs(Math.atan2(Math.sin(way(i) - way(i + n - 1)), Math.cos(way(i) - way(i + n - 1))));
  const first = Math.max(0, loop.findIndex((_, i) => bend(i) > corner));
  const runs = [];
  let run = [];
  for (let k = 0; k < n; k++) {
    const i = first + k;
    const [[ax, ay], [bx, by]] = [loop[i % n], loop[(i + 1) % n]];
    const l = Math.hypot(bx - ax, by - ay);
    const [ox, oy] = [(-(by - ay) / l) * inset, ((bx - ax) / l) * inset];
    if (run.length && bend(i) > corner) {
      runs.push(run);
      run = [];
    }
    const steps = Math.max(1, Math.round(l / 7));
    for (let j = run.length ? 1 : 0; j <= steps; j++) run.push([ax + ((bx - ax) * j) / steps + ox, ay + ((by - ay) * j) / steps + oy]);
  }
  return [...runs, run];
}
function ease(pts, tol) {
  if (pts.length < 3) return pts;
  const [[ax, ay], [bx, by]] = [pts[0], pts.at(-1)];
  const l = Math.hypot(bx - ax, by - ay) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs((pts[i][0] - ax) * (by - ay) - (pts[i][1] - ay) * (bx - ax)) / l;
    if (d > far) [far, at] = [d, i];
  }
  return far < tol ? [pts[0], pts.at(-1)] : [...ease(pts.slice(0, at + 1), tol), ...ease(pts.slice(at), tol).slice(1)];
}
