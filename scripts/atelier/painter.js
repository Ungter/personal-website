import { pull } from "../../lib/ink/brush.js";

// Stroke-based painter. Takes a lit study (a 3D render or a 2D sketch) and
// repaints it from broad strokes down to fine ones, each stroke following the
// form, each made of several bristles that disagree slightly about colour.
// The output is vector: every bristle is a path, so a plate is sharp at any size.

const hash = (seed) => {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.pick = (l) => l[Math.floor(r() * l.length)];
  r.gauss = () => (r() + r() + r() + r() - 2) * 0.87;
  return r;
};
export const rng = hash;

// ── noise ─────────────────────────────────────────────────────────────────
export function noise2(seed = 1) {
  const r = hash(seed);
  const p = new Uint8Array(512);
  const g = new Float32Array(512);
  const perm = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
  }
  for (let i = 0; i < 512; i++) {
    p[i] = perm[i & 255];
    g[i] = (p[i] / 256) * Math.PI * 2;
  }
  const dot = (h, x, y) => Math.cos(g[h]) * x + Math.sin(g[h]) * y;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n = (x, y) => {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    const u = x - Math.floor(x);
    const v = y - Math.floor(y);
    const [aa, ab, ba, bb] = [p[p[X] + Y], p[p[X] + Y + 1], p[p[X + 1] + Y], p[p[X + 1] + Y + 1]];
    const [s, t] = [f(u), f(v)];
    const a = dot(aa, u, v) + s * (dot(ba, u - 1, v) - dot(aa, u, v));
    const b = dot(ab, u, v - 1) + s * (dot(bb, u - 1, v - 1) - dot(ab, u, v - 1));
    return (a + t * (b - a)) * 1.5;
  };
  n.fbm = (x, y, oct = 5, gain = 0.5, lac = 2.02) => {
    let [sum, amp, norm] = [0, 1, 0];
    for (let i = 0; i < oct; i++) {
      sum += n(x, y) * amp;
      norm += amp;
      amp *= gain;
      x = x * lac + 17.3;
      y = y * lac - 9.1;
    }
    return sum / norm;
  };
  /** Angle of a divergence-free flow: smoke, sky, water. */
  n.curl = (x, y, oct = 3) => {
    const e = 0.01;
    return Math.atan2(-(n.fbm(x + e, y, oct) - n.fbm(x - e, y, oct)), n.fbm(x, y + e, oct) - n.fbm(x, y - e, oct));
  };
  return n;
}

// ── buffers ───────────────────────────────────────────────────────────────
function blur1(src, dst, w, h, r) {
  // two box passes each way, close enough to a gaussian here
  const pass = (a, b, n, m, sn, sm) => {
    const k = 1 / (2 * r + 1);
    for (let j = 0; j < m; j++) {
      let acc = 0;
      const o = j * sm;
      for (let i = -r; i <= r; i++) acc += a[o + Math.min(n - 1, Math.max(0, i)) * sn];
      for (let i = 0; i < n; i++) {
        b[o + i * sn] = acc * k;
        acc += a[o + Math.min(n - 1, i + r + 1) * sn] - a[o + Math.max(0, i - r) * sn];
      }
    }
  };
  const t = new Float32Array(src.length);
  pass(src, t, w, h, 1, w);
  pass(t, dst, h, w, w, 1);
  pass(dst, t, w, h, 1, w);
  pass(t, dst, h, w, w, 1);
}
const blur = (src, w, h, r) => {
  const d = new Float32Array(src.length);
  if (r < 1) d.set(src);
  else blur1(src, d, w, h, Math.round(r));
  return d;
};

function planes(img) {
  const n = img.width * img.height;
  const [R, G, B, A] = [0, 1, 2, 3].map(() => new Float32Array(n));
  for (let i = 0; i < n; i++) {
    const a = img.data[i * 4 + 3] / 255;
    R[i] = img.data[i * 4] * a;
    G[i] = img.data[i * 4 + 1] * a;
    B[i] = img.data[i * 4 + 2] * a;
    A[i] = a;
  }
  return { R, G, B, A };
}
/** Blurred reference that ignores what lies outside the mask. */
function soften(p, w, h, r) {
  const a = blur(p.A, w, h, r);
  const out = [p.R, p.G, p.B].map((c) => {
    const b = blur(c, w, h, r);
    for (let i = 0; i < b.length; i++) b[i] = a[i] > 0.004 ? b[i] / a[i] : 0;
    return b;
  });
  return { R: out[0], G: out[1], B: out[2], a };
}

/** Doubled-angle orientation field along edges, smoothed so strokes agree with their neighbours. */
function orientation(p, w, h, sigma, flow, flowWeight) {
  const n = w * h;
  const s = soften(p, w, h, 1.6);
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = 0.3 * s.R[i] + 0.59 * s.G[i] + 0.11 * s.B[i] + p.A[i] * 40;
  const [E, F] = [new Float32Array(n), new Float32Array(n)];
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = L[i + 1 - w] + 2 * L[i + 1] + L[i + 1 + w] - L[i - 1 - w] - 2 * L[i - 1] - L[i - 1 + w];
      const gy = L[i + w - 1] + 2 * L[i + w] + L[i + w + 1] - L[i - w - 1] - 2 * L[i - w] - L[i - w + 1];
      E[i] = -(gx * gx - gy * gy);
      F[i] = -(2 * gx * gy);
    }
  const e = blur(E, w, h, sigma);
  const f = blur(F, w, h, sigma);
  const k = flowWeight * 900;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = Math.hypot(e[i], f[i]) || 1;
      const soft = m / (1 + m / 26000);
      e[i] = (e[i] / m) * soft;
      f[i] = (f[i] / m) * soft;
      if (flow) {
        const a = flow(x, y);
        if (a !== null) {
          e[i] += k * Math.cos(2 * a);
          f[i] += k * Math.sin(2 * a);
        }
      }
    }
  return { e, f };
}

const hex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
const q = (v, s) => Math.max(0, Math.min(255, Math.round(v / s) * s));

/**
 * @param img     ImageData of the study; alpha is the mask.
 * @param options layers: [{ w: width px, len: [min, max] segments, tol: error
 *   needed before repainting, gap: grid spacing in widths, bristles, jitter }],
 *   brush: true paints with a real brush: every stroke is pressed on, dragged and
 *   lifted (lib/ink/brush.js), with `bristles` - 1 streaks of paint inside it,
 *   and lies on top of the ones before it. `hand` is how often strokes run
 *   backwards, 0 to 1. Without it strokes are plain round-ended lines.
 *   accents: colours broken into the paint near their own value, flow(x, y):
 *   angle or null, flowWeight, seed, specks, ground.
 */
export function paint(img, options) {
  const { width: w, height: h } = img;
  const {
    layers, accents = [], accentRate = 0.1, accentMix = 0.4, flow = null, flowWeight = 1, sigma = 5, seed = 1,
    ridge = 0.22, specks = 0, speckTones = ["#ffffff"], edge = 0.5, quant = 10, curve = 0.7, detail = null, brush = false, hand = 0.18,
  } = options;
  const r = hash(seed);
  const src = planes(img);
  const field = orientation(src, w, h, sigma, flow, flowWeight);
  const canvas = new OffscreenCanvas(w, h);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.lineCap = "round";
  g.lineJoin = "round";
  const tones = accents.map((c) => {
    const v = parseInt(c.slice(1), 16);
    const rgb = [v >> 16, (v >> 8) & 255, v & 255];
    return { rgb, l: 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2] };
  });
  const out = [];
  let count = 0;

  for (const [index, layer] of layers.entries()) {
    const { w: W, len = [3, 9], tol = 18, gap = 0.9, bristles = W >= 14 ? 5 : W >= 7 ? 3 : 1, jitter = 9, cap = "round" } = layer;
    const ref = soften(src, w, h, W * 0.32);
    const inside = W > 3 ? blur(src.A, w, h, W * edge) : src.A;
    const now = g.getImageData(0, 0, w, h).data;
    const step = Math.max(2, W * 0.95);
    const cell = Math.max(2, W * gap);
    const groups = new Map();
    /** Strokes in the order they were laid, for coats where one must cover the last. */
    const laid = [];
    const starts = [];
    for (let y = cell / 2; y < h; y += cell) for (let x = cell / 2; x < w; x += cell) starts.push([x + r.range(-0.5, 0.5) * cell, y + r.range(-0.5, 0.5) * cell]);
    for (let i = starts.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [starts[i], starts[j]] = [starts[j], starts[i]];
    }
    const limit = W > 3 ? 0.86 : 0.5;
    const at = (x, y) => (y | 0) * w + (x | 0);
    const ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h && inside[at(x, y)] > limit;

    for (const [sx, sy] of starts) {
      if (!ok(sx, sy)) continue;
      const i0 = at(sx, sy);
      const err = Math.abs(ref.R[i0] - now[i0 * 4]) + Math.abs(ref.G[i0] - now[i0 * 4 + 1]) + Math.abs(ref.B[i0] - now[i0 * 4 + 2]);
      const bare = now[i0 * 4 + 3] < 200;
      const need = detail ? tol * detail(sx, sy) : tol;
      if (!bare && err < need) continue;

      const col = [ref.R[i0], ref.G[i0], ref.B[i0]];
      const lum = 0.3 * col[0] + 0.59 * col[1] + 0.11 * col[2];
      const pts = [[sx, sy]];
      let [x, y, dx, dy] = [sx, sy, 0, 0];
      const max = Math.round(r.range(len[0], len[1]));
      const back = r() < (brush ? 1 - hand : 0.5) ? 1 : -1;
      for (let s = 0; s < max; s++) {
        const i = at(x, y);
        const a = 0.5 * Math.atan2(field.f[i], field.e[i]);
        let [nx, ny] = [Math.cos(a), Math.sin(a)];
        const sign = dx || dy ? (nx * dx + ny * dy < 0 ? -1 : 1) : back;
        nx *= sign;
        ny *= sign;
        if (dx || dy) {
          nx = curve * nx + (1 - curve) * dx;
          ny = curve * ny + (1 - curve) * dy;
          const m = Math.hypot(nx, ny) || 1;
          nx /= m;
          ny /= m;
        }
        x += nx * step;
        y += ny * step;
        if (!ok(x, y)) break;
        const j = at(x, y);
        if (s >= len[0]) {
          const off = Math.abs(ref.R[j] - col[0]) + Math.abs(ref.G[j] - col[1]) + Math.abs(ref.B[j] - col[2]);
          const was = Math.abs(ref.R[j] - now[j * 4]) + Math.abs(ref.G[j] - now[j * 4 + 1]) + Math.abs(ref.B[j] - now[j * 4 + 2]);
          if (off > was && off > 24) break;
        }
        dx = nx;
        dy = ny;
        pts.push([x, y]);
      }
      if (pts.length < 2) pts.push([sx + r.range(-1, 1) * W * 0.4 + 0.6, sy + r.range(-1, 1) * W * 0.4]);

      // broken colour: a stroke may lean toward an accent of its own value
      if (tones.length && r() < accentRate) {
        const near = tones.filter((t) => Math.abs(t.l - lum) < 74);
        if (near.length) {
          const t = r.pick(near);
          const m = accentMix * r.range(0.5, 1.2);
          for (let c = 0; c < 3; c++) col[c] += (t.rgb[c] + (lum - t.l) * 0.7 - col[c]) * m;
        }
      }
      const value = r.gauss() * jitter;
      const cool = r.gauss() * jitter * 0.45;
      if (brush) {
        const tone = (v, warm = 0) => `#${hex(q(col[0] + value - cool + v + warm, quant))}${hex(q(col[1] + value + v, quant))}${hex(q(col[2] + value + cool + v - warm, quant))}`;
        const lw = Math.max(1, W * r.range(0.86, 1.36));
        const wide = lw < 4 ? Math.round(lw * 2) / 2 : Math.round(lw);
        if (bristles < 2) {
          const key = `${tone(0)}|${wide}`;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(pts);
        } else laid.push([tone(0), wide, [pts]]);
        count++;
        // what the hairs leave inside the stroke: paint piles up toward the light and thins away from it
        const last = pts.length - 1;
        for (let b = 1; b < bristles; b++) {
          const o = r.range(-0.4, 0.4) * lw;
          const from = r() * 0.42 * last;
          const to = last * r.range(0.62, 1);
          const line = [];
          const steps = Math.max(1, Math.round(to - from));
          for (let k = 0; k <= steps; k++) {
            const t = from + ((to - from) * k) / steps;
            const i = Math.min(last - 1, Math.floor(t));
            const [m, n] = [pts[i], pts[i + 1]];
            const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
            const near = o * (1 - 0.45 * (t / last) ** 2);
            line.push([m[0] + (n[0] - m[0]) * (t - i) - ((n[1] - m[1]) / l) * near, m[1] + (n[1] - m[1]) * (t - i) + ((n[0] - m[0]) / l) * near]);
          }
          const [m, n] = [pts[0], pts[last]];
          const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
          const lit = ((n[1] - m[1]) * 0.5 - (n[0] - m[0]) * 0.8) / l * Math.sign(o);
          const v = (lit > 0 ? 1 : -0.85) * jitter * r.range(0.5, 2.2) + r.gauss() * jitter * 0.6;
          laid.push([tone(v, r.gauss() * jitter * 0.5), Math.max(1, Math.round(lw * r.range(0.08, 0.24))), [line]]);
          count++;
        }
        continue;
      }
      const bw = W / bristles;
      for (let b = 0; b < bristles; b++) {
        const o = (b - (bristles - 1) / 2) * bw * 0.94;
        const grain = bristles > 1 ? r.gauss() * jitter * 0.85 : 0;
        // the lit ridge a loaded brush leaves on one side, and its shadow on the other
        const lip = bristles > 1 && r() < ridge ? (b === 0 ? 15 : b === bristles - 1 ? -13 : 0) : 0;
        const c = [col[0] + value + grain + lip - cool, col[1] + value + grain + lip, col[2] + value + grain + lip + cool];
        const color = `#${hex(q(c[0], quant))}${hex(q(c[1], quant))}${hex(q(c[2], quant))}`;
        const skip = bristles > 1 ? [Math.floor(r() * 1.5), Math.floor(r() * 1.7)] : [0, 0];
        const run = pts.slice(Math.min(skip[0], pts.length - 2), pts.length - Math.min(skip[1], Math.max(0, pts.length - 2 - skip[0])));
        const line = run.map(([px, py], k) => {
          const p = run[Math.max(0, k - 1)];
          const n = run[Math.min(run.length - 1, k + 1)];
          const l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1;
          return [px - ((n[1] - p[1]) / l) * o, py + ((n[0] - p[0]) / l) * o];
        });
        const lw = Math.max(1, bw * r.range(0.92, 1.34));
        const key = `${color}|${lw < 3 ? Math.round(lw * 2) / 2 : Math.round(lw)}|${cap}`;
        let d = groups.get(key);
        if (!d) groups.set(key, (d = []));
        d.push(line);
        count++;
      }
    }

    // lay the coat down in the same order it will be written
    const coat = [...groups.entries()];
    for (let i = coat.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [coat[i], coat[j]] = [coat[j], coat[i]];
    }
    // split big groups so one colour never sits wholly above or below another
    const chunks = coat.flatMap(([key, lines]) => {
      const size = index === 0 ? 40 : 26;
      const parts = [];
      for (let i = 0; i < lines.length; i += size) parts.push([key, lines.slice(i, i + size)]);
      return parts;
    });
    for (let i = chunks.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [chunks[i], chunks[j]] = [chunks[j], chunks[i]];
    }
    for (const [color, lw, lines] of [...laid, ...chunks.map(([key, lines]) => [...key.split("|").slice(0, 2), lines])]) {
      g.strokeStyle = g.fillStyle = color;
      g.lineWidth = Number(lw);
      g.beginPath();
      let d = "";
      for (const line of lines) {
        if (brush) {
          const flat = line.flatMap((p) => p.map(Math.round));
          pull(g, flat, line.length, Number(lw), 2);
        }
        let [px, py] = [Math.round(line[0][0]), Math.round(line[0][1])];
        d += `M${px} ${py}`;
        if (!brush) g.moveTo(px, py);
        let first = true;
        for (const [x, y] of line.slice(1)) {
          const [ix, iy] = [Math.round(x), Math.round(y)];
          if (ix === px && iy === py && !first) continue;
          const [ax, ay] = [ix - px, iy - py];
          d += `${first ? "l" : ax < 0 ? "" : " "}${ax}${ay < 0 ? "" : " "}${ay}`;
          if (!brush) g.lineTo(ix === px && iy === py ? ix + 0.01 : ix, iy);
          [px, py] = [ix, iy];
          first = false;
        }
      }
      if (brush) g.fill();
      else g.stroke();
      out.push(`<path stroke="${color}" stroke-width="${lw}" d="${d}"/>`);
    }
  }

  // spatter: grit that keeps the surface from ever going smooth
  if (specks) {
    const by = new Map();
    for (let i = 0; i < specks; i++) {
      const [x, y] = [r() * w, r() * h];
      if (src.A[at2(x, y, w)] < 0.7) continue;
      const key = `${r.pick(speckTones)}|${r.pick([1, 1, 1.5, 2, 2.5])}`;
      by.set(key, `${by.get(key) ?? ""}M${x | 0} ${y | 0}h0`);
    }
    for (const [key, d] of by) {
      const [c, lw] = key.split("|");
      out.push(`<path stroke="${c}" stroke-width="${lw}" d="${d}"/>`);
    }
  }
  return { body: `<g ${brush ? 'data-brush="1" ' : ""}fill="none" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g>`, count };
}
const at2 = (x, y, w) => (y | 0) * w + (x | 0);

/** Coats for a plate whose smallest side is about `size` px. */
export const coats = (scale = 1, fine = true) => [
  { w: 34 * scale, len: [2, 6], tol: 0, gap: 0.62, jitter: 10 },
  { w: 17 * scale, len: [3, 9], tol: 26, gap: 0.8, jitter: 11 },
  { w: 8 * scale, len: [3, 11], tol: 34, gap: 0.95, jitter: 11 },
  { w: 4 * scale, len: [3, 12], tol: 44, gap: 1.2, jitter: 9 },
  ...(fine ? [{ w: 2 * scale, len: [4, 14], tol: 66, gap: 1.8, jitter: 6 }] : []),
];
