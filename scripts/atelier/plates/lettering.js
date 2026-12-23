import * as opentype from "/node_modules/opentype.js/dist/opentype.mjs";
import { blend, P, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { field, sketch } from "../studio.js";
import { pulls } from "./helpers/pulls.js";

const font = opentype.parse(await (await fetch("/scripts/atelier/fonts/ShaDisplay-Regular.ttf")).arrayBuffer());

/** Outline of each letter of `text`, with the left edge at x and the baseline at y. */
function outline(text, x, y, size, tracking) {
  const letters = [];
  const glyphs = font.stringToGlyphs(text);
  glyphs.forEach((g, i) => {
    letters.push(g.getPath(x, y, size).toPathData(1));
    x += (g.advanceWidth / font.unitsPerEm) * size + tracking;
    if (glyphs[i + 1]) x += (font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm) * size;
  });
  return { letters: letters.filter(Boolean), end: x - tracking };
}

const INK = ramp([[0, "#080b22"], [0.42, "#111a4e"], [0.7, "#22379c"], [1, "#5468cf"]]);
const BONE = ramp([[0, "#b9b4c4"], [0.35, "#ddd6cd"], [0.7, "#f3eddd"], [1, "#fffaf0"]]);

const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const hex = (c, s = 9) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v / s) * s)).toString(16).padStart(2, "0")).join("")}`;

/** What the hand needs to know of the letters: how deep inside one a point lies, and which way its stem runs. */
function anatomy(d, w, h) {
  const { data } = sketch(w, h, (g) => g.fill(new Path2D(d)));
  const deep = new Float32Array(w * h);
  for (let i = 0; i < deep.length; i++) deep[i] = data[i * 4 + 3] > 127 ? 1e4 : 0;
  const pass = (from, to, s) => {
    for (let i = from; i !== to; i += s) {
      if (!deep[i]) continue;
      deep[i] = Math.min(deep[i], (deep[i - s] ?? 0) + 1, (deep[i - w * s] ?? 0) + 1, (deep[i - w * s - 1] ?? 0) + 1.41, (deep[i - w * s + 1] ?? 0) + 1.41);
    }
  };
  pass(0, w * h, 1);
  pass(w * h - 1, -1, -1);
  return deep;
}

/** Runs of the brush along the letters, by the doubled angle of the edges nearby. */
function grain(deep, w, h, reach) {
  const smooth = (src, r) => {
    let a = src;
    for (let k = 0; k < 2; k++)
      for (const [n, m, sn, sm] of [[w, h, 1, w], [h, w, w, 1]]) {
        const out = new Float32Array(w * h);
        for (let j = 0; j < m; j++) {
          let acc = 0;
          for (let i = -r; i <= r; i++) acc += a[j * sm + Math.min(n - 1, Math.max(0, i)) * sn];
          for (let i = 0; i < n; i++) {
            out[j * sm + i * sn] = acc / (2 * r + 1);
            acc += a[j * sm + Math.min(n - 1, i + r + 1) * sn] - a[j * sm + Math.max(0, i - r) * sn];
          }
        }
        a = out;
      }
    return a;
  };
  const m = smooth(deep.map((v) => (v ? 1 : 0)), 3);
  const [e, f] = [new Float32Array(w * h), new Float32Array(w * h)];
  for (let i = w; i < w * (h - 1); i++) {
    const [gx, gy] = [m[i + 1] - m[i - 1], m[i + w] - m[i - w]];
    e[i] = gy * gy - gx * gx;
    f[i] = -2 * gx * gy;
  }
  const [E, F] = [smooth(e, reach), smooth(f, reach)];
  return (x, y) => {
    const i = (y | 0) * w + (x | 0);
    return 0.5 * Math.atan2(F[i], E[i]);
  };
}

/**
 * A title is written the way a sign-writer does it: a loaded brush drawn down
 * each stem and round each bowl, as wide as the stem, then narrower pulls that
 * lean on one edge, then the hairs. The colours come from a strip of painting
 * lying under the letters; the glyph edges stay crisp.
 */
function title(text, { size = 340, tone = INK, tints, accents = tints.map((t) => t[0]), seed = 1, load = 0, keep = 0.6, chill = 1.25, mix = [0.25, 0.6] }) {
  const pad = size * 0.06;
  const base = size * 0.88;
  const { letters, end } = outline(text, pad, base, size, 2);
  const d = letters.join("");
  const [w, h] = [Math.round(end + pad), Math.round(size * 1.2)];
  const n = noise2(seed);
  const img = field(w, h, (px, py) => {
    const [x, y] = [px / size, py / size];
    const wx = x + 0.3 * n.fbm(x * 1.6, y * 1.6, 3);
    let c = tone(0.5 + n.fbm(wx * 1.8, y * 3.4 + wx, 5) * 0.95 - (y - 0.5) * 0.24);
    tints.forEach(([hex, k], i) => {
      c = blend(c, hex, Math.max(0, n.fbm(wx * 1.6 + i * 9, y * 4 - i * 5, 4) - 0.1) * k);
    });
    return c;
  });
  const u = size / 340;
  const r = rng(seed);
  const deep = anatomy(d, w, h);
  const run = grain(deep, w, h, Math.round(15 * u));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : deep[(y | 0) * w + (x | 0)]);
  // each letter is masked by itself: a page draws strokes through a small mask much faster
  const work = letters.map(() => pulls());
  const whose = sketch(w, h, (g) => letters.forEach((l, i) => { g.fillStyle = `rgb(${i},0,0)`; g.fill(new Path2D(l)); })).data;
  const darkest = tone(0.08);
  const hues = accents.map((t) => [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)));

  /** Follows the stem from a point until the letter ends, and a little over. */
  const follow = (x, y, long, back) => {
    const pts = [[x, y]];
    const step = 7 * u;
    let [dx, dy] = [0, 0];
    for (let s = 0; s < long; s += step) {
      const a = run(x, y);
      let [nx, ny] = [Math.cos(a), Math.sin(a)];
      // downward and to the right, unless the hand comes back
      const sign = dx || dy ? Math.sign(nx * dx + ny * dy) || 1 : (Math.abs(ny) > 0.35 ? Math.sign(ny) : Math.sign(nx)) * (back ? -1 : 1);
      [nx, ny] = [nx * sign, ny * sign];
      if (dx || dy) [nx, ny] = [nx * 0.7 + dx * 0.3, ny * 0.7 + dy * 0.3];
      const m = Math.hypot(nx, ny) || 1;
      [dx, dy] = [nx / m, ny / m];
      [x, y] = [x + dx * step, y + dy * step];
      pts.push([x, y]);
      if (!at(x, y)) break;
    }
    return pts;
  };
  const colour = (pts) => {
    const c = [0, 0, 0];
    const some = [0.1, 0.25, 0.4, 0.55].map((t) => pts[Math.floor(t * pts.length)]);
    for (const [x, y] of some) {
      const i = (Math.max(0, Math.min(h - 1, y | 0)) * w + Math.max(0, Math.min(w - 1, x | 0))) * 4;
      for (let k = 0; k < 3; k++) c[k] += img.data[i + k] / 4;
    }
    return c;
  };
  const beside = (pts, o, from, to) => {
    const last = pts.length - 1;
    const a = Math.floor(from * last);
    return pts.slice(a, Math.max(a + 2, Math.ceil(to * last) + 1)).map(([x, y], i, l) => {
      const [p, q] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]];
      const m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      return [x - ((q[1] - p[1]) / m) * o, y + ((q[0] - p[0]) / m) * o];
    });
  };
  const spots = [];
  for (let y = 1; y < h; y += 3) for (let x = 1; x < w; x += 3) if (at(x, y)) spots.push([x, y]);
  /** One coat: strokes set down wherever the coat has not been yet. */
  const coat = ({ wide, long, seat, room, jitter, streaks, tint, lift = 0 }) => {
    const taken = new Uint8Array(w * h);
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    for (const [x, y] of spots) {
      if (taken[y * w + x]) continue;
      const depth = at(x, y);
      if (!seat(depth, x, y)) continue;
      const width = wide(depth);
      const pts = follow(x, y, r.range(long[0], long[1]) * u, r() < 0.2);
      if (pts.length < 3) continue;
      const reach = Math.round(width * room);
      for (const [px, py] of pts.slice(0, Math.ceil(pts.length * 0.66)))
        for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
          const [qx, qy] = [(px + i) | 0, (py + j) | 0];
          if (qx >= 0 && qy >= 0 && qx < w && qy < h && i * i + j * j <= reach * reach) taken[qy * w + qx] = 1;
        }
      const c = colour(pts);
      const near = hues.filter((q) => Math.abs(lum(q) - lum(c)) < 88);
      if (near.length && r() < tint) {
        const t = r.pick(near);
        const [k, dl] = [r.range(...mix), (lum(c) - lum(t)) * keep];
        for (let i = 0; i < 3; i++) c[i] += (t[i] + dl - c[i]) * k;
      }
      const v = (r.gauss() + lift) * jitter + load;
      const mine = work[whose[(y * w + x) * 4]];
      const lay = (line, by, girth) => mine.lay(line, hex(c.map((q, i) => Math.max(darkest[i], q + by * (i === 2 ? chill : 0.9)))), girth);
      lay(pts, v, width);
      for (let b = Math.floor(streaks + r()); b > 0; b--) {
        const o = r.range(-0.4, 0.4) * width;
        lay(beside(pts, o, r() * 0.4, r.range(0.65, 1)), v + (o < 0 ? 1 : -1) * r.range(0.5, 2) * 13, Math.max(1.5, width * r.range(0.08, 0.2)));
      }
    }
  };
  const stem = (x, y, k) => [[4, 0], [-4, 0], [0, 4], [0, -4]].every(([i, j]) => at(x + i * u, y + j * u) <= k + 0.8);
  coat({ wide: (k) => k * 2.3 + 4 * u, long: [130, 260], seat: (k, x, y) => k > 5 * u && stem(x, y, k), room: 0.4, jitter: 7, streaks: 3, tint: 0.1 });
  coat({ wide: () => r.range(13, 23) * u, long: [60, 170], seat: (k) => k > 5 * u, room: 0.6, jitter: 17, streaks: 1.5, tint: 0.3 });
  coat({ wide: () => r.range(6, 11) * u, long: [40, 130], seat: (k) => k > 3 * u, room: 1, jitter: 24, streaks: 0.3, tint: 0.45, lift: 0.15 });
  coat({ wide: () => r.range(2.5, 5) * u, long: [40, 150], seat: (k) => k > 2 * u, room: 2.6, jitter: 30, streaks: 0, tint: 0.5, lift: 0.5 });
  // thick paint left standing where the brush was fullest
  coat({ wide: () => r.range(7, 13) * u, long: [30, 80], seat: (k) => k > 9 * u && r() < 0.012, room: 3, jitter: 16, streaks: 0.6, tint: 0.3, lift: 1.4 });
  const mid = tone(0.4).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${letters.map((l, i) => `<clipPath id="t${i}"><path d="${l}"/></clipPath>`).join("")}</defs><path d="${d}" fill="#${mid}"/>${work.map((l, i) => `<g clip-path="url(#t${i})">${l.svg()}</g>`).join("")}</svg>`,
    study: img,
    count: work.reduce((sum, l) => sum + l.count, 0),
  };
}

const onPaper = { tone: INK, tints: [[P.cobalt, 1.5], [P.violet, 1.3], [P.periwinkle, 1.2], [P.ochre, 0.9]] };
const onNight = { tone: BONE, load: -5, keep: 0.12, chill: 0.8, mix: [0.3, 0.8], accents: ["#e9cc74", "#e9cc74", P.periwinkle, "#e9cc74", P.chalk], tints: [[P.periwinkle, 0.9], [P.blush, 0.6], ["#e9cc74", 2.2], [P.chalk, 1.4]] };

export default {
  "name-a": () => title("Qianhe", { ...onPaper, seed: 3 }),
  "name-b": () => title("(Ted) Sha", { ...onPaper, seed: 8 }),
  "t-pluribus": () => title("Pluribus", { ...onNight, size: 260, seed: 5 }),
  "t-gemma": () => title("Gemma SWE Agent", { ...onNight, size: 220, seed: 6 }),
  "t-grpo": () => title("Async GRPO", { ...onNight, size: 240, seed: 7 }),
  "t-unlearning-a": () => title("Auditing", { ...onPaper, size: 230, seed: 9 }),
  "t-unlearning-b": () => title("LLM Unlearning", { ...onPaper, size: 230, seed: 10 }),
  "t-markey": () => title("Markey", { ...onNight, size: 260, seed: 11 }),
};
