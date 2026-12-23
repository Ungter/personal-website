// The hand for the first-screen metalwork. Every bar, scroll, leaf and bead notes
// how a brush would travel over it, and the study is painted along those notes.
import { noise2, rng } from "../painter.js";
import { P } from "../palette.js";
import { ball, ring, spiral, THREE, tube, volute } from "../studio.js";
import { easel, edges, silhouette } from "./helpers/pulls.js";
import { arcOf, clamp, TAU, tells } from "./window-kit.js";

const fn = (r) => (typeof r === "function" ? r : () => r);
export function pipe(pts, r, mat, o = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2] ?? 0)), o.closed);
  const line = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2));
  return tells(tube(pts, r, mat, o), { pts: line.map((p) => [p.x, p.y]), r: fn(r), z: line.reduce((s, p) => s + p.z, 0) / line.length + fn(r)(0.3), long: o.long });
}
export const bead = (x, y, r, mat, z = 0) => tells(ball(x, y, r, mat, z), { dot: true, pts: [[x, y]], r: () => r, z: z + r });
export const circlet = (x, y, R, r, mat, z = 0) => tells(ring(x, y, R, r, mat, z), { pts: arcOf(x, y, R, 2.4, 2.4 + TAU * 1.04, 24), r: () => r, z: z + r });
export function curl(cx, cy, r, a0, dir, mat, o = {}) {
  const [w, z] = [o.w ?? r * 0.2, o.z ?? 0];
  return tells(volute(cx, cy, r, a0, dir, mat, o), { pts: spiral(cx, cy, r, r * 0.16, a0, o.turns ?? 1.4, dir), r: (t) => w * (1 - 0.4 * t), z: z + w });
}
/** A straight pull from a to b, `r` either side, for turned and squared work. */
export const course = (a, b, r, z = 0, o = {}) => ({ pts: [0, 1, 2, 3, 4].map((i) => [a[0] + ((b[0] - a[0]) * i) / 4, a[1] + ((b[1] - a[1]) * i) / 4]), r: fn(r), z, ...o });

const STEP = 5;
/**
 * Paints a study form by form, back to front: bars and scrolls in long pulls from
 * the joint outward, leaves flicked out of the rib, beads in a turn and a touch.
 * `coats` are loose coats that follow the nearest form and go only where the
 * picture is still wrong; the word "forms" says when the forms themselves are laid,
 * and "cuts" when the leaves are cut in, if that should wait for a later coat.
 */
export function forge(img, model, res, { ways = [], seed = 1, base = "#1a2456", lie = () => 0, coats = [], specks = 0, stride = 5, ...how } = {}) {
  const { width: W, height: H, data } = img;
  const hand = easel(img, { seed, quant: 12, accentRate: 0.14, accentMix: 0.4, punch: 0.22, ...how });
  const { r } = hand;
  const all = [...ways];
  model.traverse((o) => o.userData.way && all.push(o.userData.way));
  all.sort((a, b) => a.z - b.z);
  const angle = new Float32Array(W * H).fill(NaN);
  const owner = new Int32Array(W * H);
  const at = (x, y) => (y | 0) * W + (x | 0);
  const luma = (x, y) => { const i = at(x, y) * 4; return hand.on(x, y) ? 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2] : null; };
  const stamp = (x, y, q, a, id) => {
    for (let v = Math.max(0, Math.ceil(y - q)); v <= Math.min(H - 1, y + q); v++)
      for (let u = Math.max(0, Math.ceil(x - q)); u <= Math.min(W - 1, x + q); u++)
        if ((u - x) ** 2 + (v - y) ** 2 <= q * q) [angle[v * W + u], owner[v * W + u]] = [a, id];
  };
  const palm = (w) => [2.1, -2.1, 0.98, -0.98, 0].map((a) => {
    const l = w.size * res * (a === 0 ? 1 : Math.abs(a) < 1 ? 0.9 : 0.74);
    const [c, s] = [Math.cos(a + w.rot), Math.sin(a + w.rot)];
    return [0, 1, 2, 3, 4].map((i) => [w.pts[0][0] * res + c * l * (i / 4 - 0.06), w.pts[0][1] * res + s * l * (i / 4 - 0.06)]);
  });
  all.forEach((w, k) => {
    const id = k + 1;
    if (w.palm) return palm(w).forEach((p) => p.forEach(([x, y], i) => stamp(x, y, w.size * res * (0.34 - 0.05 * i), Math.atan2(p[4][1] - p[0][1], p[4][0] - p[0][0]), id)));
    if (w.dot) return stamp(w.pts[0][0] * res, w.pts[0][1] * res, w.r(0) * res, -0.6, id);
    // even steps along the way, with the way across and the half width at each
    const line = [];
    let left = 0;
    for (let i = 1; i < w.pts.length; i++) {
      const [[x0, y0], [x1, y1]] = [w.pts[i - 1], w.pts[i]].map((p) => [p[0] * res, p[1] * res]);
      const l = Math.hypot(x1 - x0, y1 - y0);
      for (; left < l; left += STEP) line.push([x0 + ((x1 - x0) * left) / l, y0 + ((y1 - y0) * left) / l]);
      left -= l;
    }
    const end = w.pts.at(-1).map((v) => v * res);
    if (line.length < 3 || Math.hypot(line.at(-1)[0] - end[0], line.at(-1)[1] - end[1]) > 1.5) line.push(end);
    const side = line.map((_, i) => {
      const [m, n] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
      return [-(n[1] - m[1]) / l, (n[0] - m[0]) / l];
    });
    const half = line.map((_, i) => w.r(i / (line.length - 1)) * res);
    line.forEach(([x, y], i) => stamp(x, y, Math.max(1.5, half[i]), Math.atan2(-side[i][0], side[i][1]), id));
    all[k] = { ...w, line, side, half };
  });

  const lane = (w, from, to, off) => {
    const f = fn(off);
    const pts = [];
    for (let i = from; i <= to; i++) {
      const q = f((i - from) / (to - from || 1)) * w.half[i];
      pts.push([w.line[i][0] + w.side[i][0] * q, w.line[i][1] + w.side[i][1] * q]);
    }
    return pts;
  };
  /** Pull along a form, unless something nearer hides most of the way. */
  const lay = (id, pts, width, { seen = 0.45, ...o }) => pts.length > 1 && pts.filter(([x, y]) => hand.on(x, y) && owner[at(x, y)] === id).length >= pts.length * seen && hand.stroke(pts, Math.max(1.5, width), o);
  /** Overlapping pulls down a way; each stops before the wrist would have to turn too far. */
  const walk = (w, long, bite, f, start = 0) => {
    const last = w.line.length - 1;
    for (let s = start; s < last; ) {
      const most = Math.max(2, Math.round(r.range(...long) / STEP));
      let [e, turned] = [s + 1, 0];
      while (e < last && e - s < most && turned < 1.7) {
        turned += Math.abs(Math.asin(clamp(w.side[e][0] * w.side[e + 1][1] - w.side[e][1] * w.side[e + 1][0], -1, 1)));
        e++;
      }
      if (last - e < most * 0.3 && turned < 1.7) e = last;
      f(s, e);
      if (e >= last) break;
      s = Math.max(s + 1, Math.round(e - (e - s) * bite));
    }
  };
  const bright = (pts) => { const l = pts.map((p) => luma(...p)).filter((v) => v !== null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
  /** The lane of a form that is lightest, or darkest with a negative sign. */
  const pick = (w, s, e, sign, lanes = [-0.62, -0.32, 0, 0.32, 0.62]) => lanes.map((o) => [o, bright(lane(w, s, e, o))]).filter((l) => l[1] !== null).sort((a, b) => sign * (b[1] - a[1]))[0]?.[0] ?? 0;

  /** One pull along part of a leaf, from `a` to `b` of its length. */
  const part = (w, id) => (a, b, o, width, how) => {
    const last = w.line.length - 1;
    const s = Math.round(clamp(a) * last);
    return lay(id, lane(w, s, Math.min(last, Math.max(s + 1, Math.round(clamp(b) * last))), o), width, { turn: 999, spill: 2.2, ...how });
  };
  /** What makes a leaf a leaf: dark cuts between the lobes and down one side of the rib, then the rib in one light pull. */
  const cuts = (w, id) => {
    const [B, L] = [Math.max(...w.half), (w.line.length - 1) * STEP];
    if (L < 26) return;
    const go = part(w, id);
    const n = Math.round(clamp(L / 26, 2, 5));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (r() < 0.85) {
      const t0 = (0.76 * (i + r.range(0.3, 0.6))) / n;
      go(t0, t0 + r.range(0.2, 0.32), (t) => s * (0.95 - 0.8 * t), B * r.range(0.15, 0.27), { gain: -56, seen: 0.8 });
    }
    go(0, r.range(0.75, 0.95), 0.16, B * r.range(0.2, 0.32), { gain: -62, seen: 0.8 });
    go(0.02, r.range(0.8, 1), (t) => 0.1 * Math.sin(t * 5) - 0.08, B * r.range(0.16, 0.26), { gain: 30, seen: 0.8 });
  };
  const pull = {
    bar(w, id) {
      const [R, L] = [w.half[w.half.length >> 2], w.line.length * STEP];
      const long = w.long?.map((v) => v * res) ?? [Math.max(60, R * 16), Math.max(110, R * 34)];
      const free = { turn: 999, spill: 2 };
      if (R > 7.5) for (const o of [0.42, -0.42]) walk(w, long, 0.3, (s, e) => lay(id, lane(w, s, e, (t) => o * (1 - 0.35 * t)), w.half[s] * r.range(1.25, 1.6), { ...free, streaks: 0.7 }));
      else walk(w, long, 0.34, (s, e) => lay(id, lane(w, s, e, 0), w.half[s] * r.range(2, 2.5), { ...free, gain: w.gain ?? 0 }));
      if (R < 2.6 || L < 24) return;
      const brief = long.map((v) => v * 0.7);
      const least = Math.max(3, Math.min(w.line.length >> 1, Math.round(R)));
      walk(w, brief, r.range(-0.3, 0), (s, e) => { const o = pick(w, s, e, -1); lay(id, lane(w, s, e, (t) => o + 0.2 * (t - 0.4) * Math.sign(-o || 1)), w.half[s] * r.range(0.5, 0.9), { turn: 170, least, gain: -10, tol: 24 }); }, Math.floor(r() * 4));
      walk(w, brief, r.range(-0.5, -0.1), (s, e) => { const o = pick(w, s, e, 1); lay(id, lane(w, s, e, (t) => o * (1 - 0.3 * t)), w.half[s] * r.range(0.4, 0.85), { turn: w.long ? 260 : 130, least, gain: 16, tol: 30 }); }, Math.floor(r() * 5));
    },
    leaf(w, id) {
      const last = w.line.length - 1;
      const [B, L] = [Math.max(...w.half), last * STEP];
      const go = part(w, id);
      if (L < 26) {
        go(0, 1, 0, B * 2, {});
        go(0.1, 0.9, pick(w, 0, last, 1, [-0.4, 0, 0.4]), B * 0.7, { gain: 18 });
        return;
      }
      for (const s of r() < 0.5 ? [-1, 1] : [1, -1]) go(r.range(0, 0.06), r.range(0.9, 1), (t) => s * (0.46 - 0.4 * t), B * 1.15, { streaks: 0.4 });
      const n = Math.round(clamp(L / 26, 2, 5));
      for (let i = n - 1; i >= 0; i--) for (const s of [-1, 1]) {
        const t0 = 0.02 + (0.7 * (i + r.range(-0.15, 0.25))) / n;
        const wide = r.range(0.8, 1);
        go(t0, t0 + r.range(0.28, 0.4), (t) => s * wide * (0.14 + 0.86 * t ** 0.8), B * r.range(0.42, 0.66), { gain: r.gauss() * 7, tol: 26, turn: 190 });
      }
      if (!coats.includes("cuts")) cuts(w, id);
    },
    dot(w, id) {
      const [[x, y], R] = [w.pts[0].map((v) => v * res), w.r(0) * res];
      const arc = (a0, a1, q) => [0, 1, 2, 3].map((i) => [x + Math.cos(a0 + ((a1 - a0) * i) / 3) * R * q, y + Math.sin(a0 + ((a1 - a0) * i) / 3) * R * q]);
      const t = r.range(-0.3, 0.3);
      lay(id, [[x - R * 0.6, y - R * 0.15], [x, y + R * 0.05], [x + R * 0.62, y + R * 0.1]], R * 1.8, { turn: 999, spill: 2 });
      if (R > 5) lay(id, arc(2.6 + t, -0.3 + t, 0.66), R * r.range(0.4, 0.6), { turn: 999, gain: -14 });
      if (R > 11) for (let i = 0; i < 3; i++) lay(id, arc(2.4 + i * 1.7, 4 + i * 1.7, 0.5), R * r.range(0.35, 0.55), { turn: 999 });
      if (R > 3) lay(id, [[x - R * 0.5, y - R * 0.12], [x - R * 0.28, y - R * 0.4], [x + R * 0.12, y - R * 0.5]], R * r.range(0.4, 0.62), { turn: 999, gain: 34 });
    },
    palm(w, id) {
      const size = w.size * res;
      const lobes = palm(w);
      // each lobe is two presses that meet at its point, one for the side in the light and one for the other
      for (const p of lobes) {
        const [nx, ny] = [-(p[4][1] - p[0][1]), p[4][0] - p[0][0]].map((v) => v / Math.hypot(p[4][0] - p[0][0], p[4][1] - p[0][1]));
        for (const s of r() < 0.5 ? [-1, 1] : [1, -1]) lay(id, p.map(([x, y], i) => [x + nx * s * size * 0.17 * (1 - (i / 4) ** 1.5), y + ny * s * size * 0.17 * (1 - (i / 4) ** 1.5)]), size * r.range(0.34, 0.46), { turn: 999, spill: 2.2, gain: r.gauss() * 8 });
      }
      for (const p of lobes.slice(2)) lay(id, p, size * r.range(0.07, 0.13), { turn: 999, gain: 26 });
    },
  };
  const flow = (x, y) => { const a = angle[at(x, y)]; return Number.isNaN(a) ? lie(x / res, y / res) : a; };
  const trail = (x, y, w, most, within) => {
    const step = Math.max(4, w * 0.8);
    const pts = [[x, y]];
    let last = flow(x, y);
    const sign = r() < 0.15 ? -1 : 1;
    while (pts.length <= most) {
      let a = flow(x, y);
      if (Math.cos(a - last) < 0) a += Math.PI;
      if (Math.cos(a - last) < 0.7) break;
      last = a;
      const from = owner[at(x, y)];
      x += Math.cos(a) * step * sign;
      y += Math.sin(a) * step * sign;
      if (!hand.on(x, y) || (within && owner[at(x, y)] !== from)) break;
      pts.push([x, y]);
    }
    return pts;
  };
  const loops = silhouette(img, 1.2);
  for (const c of coats) {
    if (c === "forms") all.forEach((w, k) => pull[w.palm ? "palm" : w.leaf ? "leaf" : w.dot ? "dot" : "bar"](w, k + 1));
    else if (c === "cuts") all.forEach((w, k) => w.leaf && cuts(w, k + 1));
    else if (c.cut) {
      for (const loop of loops) for (const run of edges(loop, c.w * 0.36)) for (let i = 0; i < run.length - 2; ) {
        const n = Math.round(r.range(...c.len));
        const part = run.slice(i, run.length - i < n * 1.4 ? undefined : i + n);
        if (!hand.stroke(r() < 0.3 ? part.reverse() : part, c.w, c)) hand.stroke(part, c.w * 0.7, c);
        i += Math.max(2, Math.round(part.length * 0.85));
      }
    } else {
      const starts = [];
      const cell = c.w * c.gap;
      for (let y = cell / 2; y < H; y += cell) for (let x = cell / 2; x < W; x += cell) {
        const [u, v] = [x + r.range(-0.5, 0.5) * cell, y + r.range(-0.5, 0.5) * cell];
        if (hand.on(u, v) && (!c.where || c.where(u / res, v / res))) starts.push([r(), u, v]);
      }
      for (const [, x, y] of starts.sort((a, b) => a[0] - b[0])) {
        const pts = trail(x, y, c.w, Math.round(r.range(...c.len)), c.within);
        if (pts.length > 1) hand.stroke(pts, c.w, c);
      }
    }
  }
  // spatter: a few drops of very different weight
  for (let i = 0; i < specks; ) {
    const [x, y] = [r() * W, r() * H];
    if (!hand.on(x, y)) continue;
    hand.work.lay([[x, y]], r.pick([P.bone, P.ochre, P.void, P.periwinkle]), 1.5 + 4 * r() ** 3);
    i++;
  }
  const bed = `<path fill="${base}" d="${loops.map((l) => `${l.map((p, i) => (i ? "L" : "M") + p.join(" ")).join("")}Z`).join("")}"/>`;
  return { bed: bed + (stride ? hem(img, loops, stride) : ""), svg: hand.work.svg(), count: hand.work.count };
}

/** The outline underpainted in the colours that meet it, so that where a stroke lifts short of it no dark rim shows. */
function hem(img, loops, stride, deep = 9) {
  const { width: W, height: H, data } = img;
  const at = ([x, y]) => (Math.round(y) * W + Math.round(x)) * 4;
  const on = (p) => p[0] >= 0 && p[1] >= 0 && p[0] < W - 0.5 && p[1] < H - 0.5 && data[at(p) + 3] > 128;
  let out = "";
  for (const loop of loops) {
    const [rim, ...within] = [0, 3, 6, deep].map((d) => edges(loop, d));
    rim.forEach((run, k) => {
      for (let i = 0; i < run.length - 1; i += stride) {
        const [outer, inner, sum] = [[], [], [0, 0, 0, 0]];
        for (let j = i; j <= Math.min(run.length - 1, i + stride); j++) {
          let last = run[j];
          for (const w of within) {
            const p = w[k][j];
            if (!on(p)) break;
            last = p;
            for (let c = 0; c < 3; c++) sum[c] += data[at(p) + c];
            sum[3]++;
          }
          outer.push(run[j]);
          inner.unshift(last);
        }
        if (!sum[3]) continue;
        const tone = sum.slice(0, 3).map((v) => Math.min(240, Math.round(v / sum[3] / 16) * 16).toString(16).padStart(2, "0")).join("");
        out += `<path fill="#${tone}" d="M${[...outer, ...inner].map((p) => p.map(Math.round).join(" ")).join("L")}Z"/>`;
      }
    });
  }
  return out;
}

/** A turned ring in long pulls: dark all round, then its body, then light that swells where the lamp finds it. */
export function drawn(work, cx, cy, q, w, tones, seed, res = 1) {
  const r = rng(seed);
  const n = noise2(seed);
  const [dark, mid, lit, peak, under] = tones;
  const lay = (off, lw, tone, [from, to], bite, gate) => {
    const first = r() * TAU;
    for (let a = 0; a < TAU; ) {
      // the tail of a wide pull flies on nearly straight, so the bend decides how long one may be
      const da = Math.min(1.9, r.range(from, to) / q, 4.2 * Math.sqrt((lw * w) / q));
      const face = Math.cos(first + a + da / 2 + 2.25) ** 2 * 0.8 + 0.3 * n((a + first) * 3, off);
      if (!gate || face > gate) {
        const R = (q + (off + r.gauss() * 0.06) * w) * res;
        const [a0, a1] = r() < 0.2 ? [a + da, a] : [a, a + da];
        work.lay(arcOf(cx * res, cy * res, R, first + a0, first + a1, Math.max(3, Math.ceil((da * R) / (3.9 * Math.sqrt(R))))), r.pick(tone), Math.max(1, lw * w * res * r.range(0.85, 1.25)));
      }
      a += da * (1 - bite);
    }
  };
  lay(0, 1.25, dark, [260, 560], 0.42);
  lay(0.05, 0.86, mid, [180, 460], 0.3);
  lay(-0.24, 0.42, under, [120, 320], -0.3);
  lay(0.16, 0.46, lit, [120, 340], -0.12, 0.2);
  lay(0.2, 0.36, peak, [80, 240], -0.2, 0.5);
}
