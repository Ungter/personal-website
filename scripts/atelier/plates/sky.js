import { ACCENT, blend, P, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, over, sketch } from "../studio.js";

/** What the brush needs to know about the clouds: which lobe owns a pixel, and which way it turns. */
const shapes = (w, h) => ({ lobes: [null], owner: new Uint16Array(w * h), e: new Float32Array(w * h), f: new Float32Array(w * h) });

/** Owner of the haze under a bank, which belongs to no lobe. */
const FLOOR = 65535;

/**
 * Cumulus from clusters of spheres: every pixel keeps the nearest sphere, so
 * the lobes have real normals to light from behind and below. Each cloud is
 * broad lobes at the heart and small ones along the crown.
 */
function bank(img, form, r, n, { y, clouds, size, body, crest, glow, mist, mistAt, mistBy = 0.22 }) {
  const { width: w, height: h, data } = img;
  const z = new Float32Array(w * h).fill(-1e9);
  const [nx, ny] = [new Float32Array(w * h), new Float32Array(w * h)];
  const mine = new Uint16Array(w * h);
  const balls = [];
  for (let c = 0; c < clouds; c++) {
    const cx = ((c + r.range(0.1, 0.9)) / clouds) * w * 1.1 - w * 0.05;
    const wide = size * r.range(1.6, 3.4);
    const tall = size * r.range(0.9, 2.3);
    const near = r() * 60;
    for (let i = 0; i < 34; i++) {
      const u = r.range(-1, 1);
      const v = r() ** 0.8;
      const hill = Math.sqrt(1 - u * u);
      const rad = size * r.range(0.24, 0.8) * (0.35 + 0.75 * hill) * (1.1 - v * 0.62);
      balls.push([cx + u * wide, y - v * tall * hill + rad * 0.4, rad, near + r() * 26 - v * 20]);
    }
  }
  for (const [cx, cy, rad, dz] of balls) {
    form.lobes.push([cx, cy, rad]);
    for (let py = Math.max(0, Math.floor(cy - rad)); py < Math.min(h, cy + rad); py++)
      for (let px = Math.max(0, Math.floor(cx - rad)); px < Math.min(w, cx + rad); px++) {
        const wob = 1 + 0.16 * n(px / 46, py / 46);
        const [dx, dy] = [((px - cx) / rad) * wob, ((py - cy) / rad) * wob];
        const d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const zz = Math.sqrt(1 - d) * rad + dz;
        const i = py * w + px;
        if (zz > z[i]) {
          z[i] = zz;
          nx[i] = dx;
          ny[i] = dy;
          mine[i] = form.lobes.length - 1;
        }
      }
  }
  for (let px = 0; px < w; px++) {
    const floor = y + 26 * n.fbm(px / 300, y / 60, 3);
    for (let py = 0; py < h; py++) {
      const i = py * w + px;
      const solid = z[i] > -1e8;
      if (!solid && py < floor) continue;
      const tex = n.fbm(px / 150, py / 100, 4);
      const [a, b] = [solid ? nx[i] : 0, solid ? ny[i] : 0.2];
      const rim = (a * a + b * b) ** 2;
      const up = Math.max(0, -b);
      const dim = Math.max(0, Math.min(1, (py - mistAt) / (h * mistBy)));
      // strokes turn over the crown of a lobe, square to its normal, and are free of it lower down
      const round = (1 - dim * 0.5) * (a * a + b * b) ** 0.6 * (up > 0 ? 1.1 : 0.4);
      form.owner[i] = solid ? mine[i] : FLOOR;
      form.e[i] = solid ? (b * b - a * a) * round : 0;
      form.f[i] = solid ? -2 * a * b * round : 0;
      let c = blend(body[0], body[1], 0.4 + 0.55 * up - 0.4 * Math.max(0, a) + tex * 0.6);
      c = blend(c, body[2], Math.max(0, b) * 0.8 + Math.max(0, a) * 0.3);
      c = blend(c, crest, rim * Math.max(0, -a * 0.7 - b * 0.7) * (0.8 + tex));
      c = blend(c, glow, rim * up * Math.max(0, 0.32 + n.fbm(px / 260 + 7, py / 180, 3) * 2.6) * 1.25);
      c = blend(c, mist, dim * 0.94);
      const j = i * 4;
      for (let k = 0; k < 3; k++) data[j + k] = c[k];
    }
  }
}

const air = (stops, seed, w, h) => {
  const n = noise2(seed);
  const tone = ramp(stops);
  return field(w, h, (px, py) => {
    const [x, y] = [px / h, py / h];
    const wx = x + 0.4 * n.fbm(x * 1.4, y * 1.4, 4);
    const wy = y + 0.4 * n.fbm(x * 1.4 + 9, y * 1.4 - 4, 4);
    let c = tone(Math.max(0, Math.min(1, y + n.fbm(wx * 1.5 + 3, wy * 3.6, 5) * 0.17)));
    c = blend(c, P.violet, Math.max(0, n.fbm(wx * 1.2 - 5, wy * 2.6 + 2, 4)) * 0.62 * (1 - y * 0.7));
    c = blend(c, P.teal, Math.max(0, n.fbm(wx * 1.4 + 12, wy * 3 - 7, 4)) * 0.36);
    return blend(c, P.void, Math.max(0, n.fbm(wx * 0.9 + 30, wy * 1.6 + 5, 3)) * 0.55 * (1 - y));
  });
};

/** How far a skein spreads at `t` along it. */
const girth = ({ wide, twist }, t) => wide * (0.16 + 0.84 * Math.abs(Math.sin(t * 5.2 + twist))) * (0.4 + t);

/** Skeins of light: many thin hairs that gather, twist and part. Leaves each run's `spine` and `twist` on it for the brush. */
const skeins = (w, h, seed, runs) =>
  sketch(w, h, (g) => {
    const r = rng(seed);
    const n = noise2(seed + 4);
    for (const run of runs) {
      const { from, angle, long, tones, bend = 0.5, hairs = 90 } = run;
      const twist = r() * 9;
      const spine = [];
      let [x, y, a] = [from[0] * w, from[1] * h, angle];
      for (let s = 0; s < long; s++) {
        a = angle + bend * n.fbm(x / 620 + twist, y / 620, 3) * 2.6;
        x += Math.cos(a) * 9;
        y += Math.sin(a) * 9;
        spine.push([x, y, a]);
      }
      Object.assign(run, { spine, twist });
      for (let k = 0; k < hairs; k++) {
        const lane = r.gauss();
        const phase = r() * 6.28;
        const start = Math.floor(r() ** 2 * long * 0.6);
        const stop = Math.floor(long * r.range(0.35, 1));
        g.strokeStyle = r.pick(tones);
        g.globalAlpha = r.range(0.15, 0.75);
        g.lineWidth = r.range(0.8, 4.4);
        g.beginPath();
        for (let s = start; s < stop; s++) {
          const t = s / long;
          const body = girth(run, t);
          const off = lane * body + Math.sin(t * 12 + phase) * body * 0.24;
          const [px, py, pa] = spine[s];
          g[s === start ? "moveTo" : "lineTo"](px - Math.sin(pa) * off, py + Math.cos(pa) * off);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  });

/** Faint whorls in the air. */
const motifs = (w, h, seed, spirals) =>
  sketch(w, h, (g) => {
    const r = rng(seed);
    for (let i = 0; i < spirals; i++) {
      const [cx, cy, R] = [r() * w, r.range(0.05, 0.85) * h, r.range(28, 92)];
      g.strokeStyle = r.pick([P.violet, P.periwinkle, P.cobalt]);
      g.globalAlpha = r.range(0.14, 0.34);
      g.lineWidth = r.range(3, 6);
      g.beginPath();
      for (let k = 0; k < 90; k++) g.lineTo(cx + Math.cos(k / 6) * R * (1 - k / 96), cy + Math.sin(k / 6) * R * (1 - k / 96));
      g.stroke();
    }
    g.globalAlpha = 1;
  });

const COATS = [
  { w: 140, len: [3, 6], tol: 0, gap: 0.46, jitter: 5, bristles: 1 },
  { w: 88, len: [4, 8], tol: 0, gap: 0.58, jitter: 8, bristles: 5 },
  { w: 46, len: [4, 12], tol: 22, gap: 0.86, jitter: 10, bristles: 5 },
  { w: 25, len: [4, 15], tol: 44, gap: 1.05, jitter: 11, bristles: 3 },
  { w: 13, len: [4, 17], tol: 64, gap: 1.35, jitter: 11, bristles: 2 },
];

/**
 * The strokes laid by hand once the coats are down: the skeins, the lit crown of
 * each lobe, the stars. The coats know where the light is; these say so once.
 */
function hand(img, seed) {
  const { width: w, height: h, data } = img;
  const r = rng(seed);
  const out = [];
  const lay = (c, width, pts) => {
    let d = "";
    let [px, py] = [0, 0];
    for (const [k, p] of pts.entries()) {
      const [x, y] = p.map((v) => Math.round(v * 2) / 2);
      d += `${k ? "l" : "M"}${x - px} ${y - py}`;
      [px, py] = [x, y];
    }
    const tone = c.map((v) => Math.max(0, Math.min(255, Math.round(v / 9) * 9)).toString(16).padStart(2, "0")).join("");
    out.push(`<path stroke="#${tone}" stroke-width="${Math.max(1, Math.round(width * 2) / 2)}" d="${d}"/>`);
  };
  /** The study's colour around a point. */
  const see = (x, y, s = 3) => {
    const c = [0, 0, 0];
    for (let j = -1; j < 2; j++)
      for (let i = -1; i < 2; i++) {
        const k = (Math.max(0, Math.min(h - 1, Math.round(y + j * s))) * w + Math.max(0, Math.min(w - 1, Math.round(x + i * s)))) * 4;
        for (let m = 0; m < 3; m++) c[m] += data[k + m] / 9;
      }
    return c;
  };
  /** A line beside `pts`, `o` to its left, closing on it toward the end. */
  const beside = (pts, o, from = 0, to = 1) => {
    const last = pts.length - 1;
    const a = Math.min(last - 1, Math.round(from * last));
    return pts.slice(a, Math.max(a + 2, Math.round(to * last) + 1)).map(([x, y], k, l) => {
      const [[ax, ay], [bx, by]] = [l[Math.max(0, k - 1)], l[Math.min(l.length - 1, k + 1)]];
      const m = Math.hypot(bx - ax, by - ay) || 1;
      const near = o * (1 - 0.4 * (k / l.length));
      return [x - ((by - ay) / m) * near, y + ((bx - ax) / m) * near];
    });
  };
  return { r, see, lay, beside, body: () => `<g data-brush="1" fill="none" stroke-linecap="round" stroke-linejoin="round">${out.join("")}</g>`, count: () => out.length };
}

/** A first wash in broad overlapping bands, so nothing bare looks out between the coats. */
function wash({ r, see, lay }, w, h) {
  for (let y = 0; y < h + 60; y += 64)
    for (let x = -160 + r() * 80; x < w + 60; x += 170) {
      const [dy, tilt] = [r.gauss() * 10, r.gauss() * 16];
      lay(see(x + 130, y, 20), 190, [[x - 60, y + dy], [x + 160, y + dy + tilt], [x + 420, y + dy]]);
    }
}

/** Skeins again, as long pulls that gather and part: broad and quiet beneath, narrow and bright on top. */
function strands({ r, see, lay, beside }, form, w, runs) {
  const coat = (run, count, [lo, hi], reach, spread, mix, streaks) => {
    const { spine, long, tones, twist, faint = 1 } = run;
    for (let k = 0; k < count * (long / 150); k++) {
      const size = r.range(reach[0], reach[1]);
      const s0 = r.range(-0.05, 1) * long - size * 0.4;
      const heart = Math.max(0, Math.min(1, (s0 + size / 2) / long));
      // thin where the skein begins and where it gives out
      const full = Math.min(1, heart * 5 + 0.35, (1 - heart) * 3.4 + 0.12);
      if (r() > full + 0.2) continue;
      const lane = Math.max(-1.3, Math.min(1.3, r.gauss() * spread * (1.5 - full * 0.5)));
      const [drift, phase] = [r.gauss() * 0.6, r() * 6.28];
      const pts = [];
      // no two begin or give out at the same place
      const [first, last] = [Math.round(Math.max(s0, r() * size * 0.5)), Math.min(long - r() * size * 0.5, s0 + size)];
      for (let s = first; s < last; s += 4) {
        const t = s / long;
        const b = girth(run, t) + 5;
        const off = lane * b + drift * b * ((s - s0) / size - 0.5) + Math.sin(t * 9 + phase + twist) * b * 0.26;
        const [x, y, a] = spine[s];
        const p = [x - Math.sin(a) * off, y + Math.cos(a) * off];
        if (form.owner[Math.round(p[1]) * w + Math.round(p[0])]) {
          if (pts.length) break;
          continue;
        }
        pts.push(p);
      }
      if (pts.length < 4) continue;
      const c = blend(see(...pts[pts.length >> 1], 5), r.pick(tones), mix * faint * r.range(0.5, 1.15) * (0.45 + 0.55 * full));
      const width = r.range(lo, hi) * (0.4 + 0.6 * full);
      if (r() < 0.4) pts.reverse();
      lay(c, width, pts);
      for (let b = 0; b < streaks; b++) {
        const v = r.range(-30, 34);
        lay(c.map((q) => q + v), width * r.range(0.12, 0.26), beside(pts, r.range(-0.32, 0.32) * width, r() * 0.3, r.range(0.6, 0.95)));
      }
    }
  };
  for (const run of runs) {
    coat(run, 26, [12, 26], [26, 56], 1.5, 0.2, 1);
    coat(run, 44, [7, 15], [18, 50], 0.85, 0.55, 1);
    coat(run, 40, [3, 7], [14, 46], 0.95, 0.9, 0);
  }
}

/** One loaded pull over the lit crown of every lobe that shows, following its curve. */
function crowns({ r, see, lay, beside }, form, n, w, h, tones) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : form.owner[(y | 0) * w + (x | 0)]);
  const edge = (lobe, a, k) => {
    let [x, y, q] = [0, 0, lobe[2]];
    for (let i = 0; i < 3; i++) {
      [x, y] = [lobe[0] + Math.cos(a) * q, lobe[1] + Math.sin(a) * q];
      q = lobe[2] / (1 + 0.16 * n(x / 46, y / 46));
    }
    return [lobe[0] + Math.cos(a) * q * k, lobe[1] + Math.sin(a) * q * k];
  };
  const lum = (v) => 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
  const crown = (pts, size) => {
    const long = pts.length * 14;
    if (long < 56) return;
    const [c, mid] = [0.25, 0.45, 0.65].map((t) => pts[Math.floor(pts.length * t)]).map((p) => [see(...p, 4), p]).sort((a, b) => lum(b[0]) - lum(a[0]))[0];
    const back = see(mid[0], mid[1] + size * 0.4, 6);
    const lift = Math.max(lum(c) - lum(back), (lum(c) - lum(see(mid[0], mid[1] - size * 0.1 - 12, 6))) * 0.7);
    if (lift < 14) return;
    const width = Math.min(22, 4 + size * 0.07 + lift * 0.08) * r.range(0.7, 1.3);
    const lit = blend(c.map((v) => v * 1.06 + 8), c[0] > c[2] - 26 ? tones[0] : tones[1], r.range(0.05, 0.36));
    // the turn of the lobe under its light, two or three quieter pulls that follow it down
    for (let k = 3; k > 0; k--) {
      if (r() < 0.25) continue;
      const under = beside(pts, width * (0.5 + k * 0.85), r.range(0, 0.35), r.range(0.7, 1));
      if (r() < 0.4) under.reverse();
      lay(blend(see(...under[under.length >> 1], 5), lit, 0.5 - k * 0.11).map((v) => v + r.gauss() * 9), width * r.range(1, 1.7), under);
    }
    const line = beside(pts, width * 0.2);
    if (r() < 0.35) line.reverse();
    lay(lit, width, line);
    if (long > 90 && r() < 0.6) lay(blend(lit, P.chalk, 0.34), width * r.range(0.16, 0.3), beside(line, r.range(-0.25, 0.2) * width, r.range(0.05, 0.3), r.range(0.6, 0.9)));
    lay(blend(lit, c, 0.6), width * r.range(0.2, 0.34), beside(line, r.range(-0.4, 0.4) * width, r.range(0.1, 0.4), 1));
  };
  for (const [id, lobe] of form.lobes.entries()) {
    if (!id) continue;
    let run = [];
    // from the left flank, over the top, and off before the right side falls away
    for (let a = -Math.PI * 0.98; a < -0.7; a += 14 / lobe[2]) {
      const p = edge(lobe, a, 0.965);
      const shows = at(...p) === id && at(...edge(lobe, a, 1.05)) !== id;
      if (shows) run.push(p);
      if (!shows || run.length > 23) {
        crown(run, lobe[2]);
        run = [];
      }
    }
    crown(run, lobe[2]);
  }
}

/** Stars as a hand sets them down: a dab or two that do not quite agree, more of them high up. */
function dabs({ r, see, lay }, form, w, h, { stars, grit, top, tones }) {
  for (let i = 0; i < stars + grit; i++) {
    const star = i < stars;
    const [x, y] = [r() * w, star ? r() ** 1.4 * h * top : r() * h];
    if (star && form.owner[(y | 0) * w + (x | 0)]) continue;
    const size = star ? 2.5 + r() ** 4 * 6.5 : r.range(1, 2.6);
    const a = r() * 6.28;
    const c = blend(see(x, y), r.pick(star ? [P.chalk, P.bone, P.straw, P.periwinkle] : tones), star ? r.range(0.7, 1) : r.range(0.3, 0.8));
    const touch = (ox, oy, turn, k, long) => {
      const [dx, dy] = [Math.cos(a + turn) * size * long, Math.sin(a + turn) * size * long];
      lay(c, size * k, [[x + ox - dx * 0.4, y + oy - dy * 0.4], [x + ox + dx * 0.6, y + oy + dy * 0.6]]);
    };
    touch(0, 0, 0, 1, star ? r.range(0.9, 2.2) : r.range(0.8, 5));
    if (size > 4 && r() < 0.4) touch(r.gauss() * size, r.gauss() * size, r.range(-0.5, 0.5), 0.55, r.range(1.2, 2.6));
  }
}

/**
 * Which way the air moves: long eddies on a steady wind, drawn along a skein
 * where one passes, and wrapped round the clouds.
 */
function current(form, n, w, h, runs, [sx, sy], wind) {
  const cell = 20;
  const cols = Math.ceil(w / cell);
  const grid = new Float32Array(cols * Math.ceil(h / cell) * 2);
  for (let i = 0; i < grid.length / 2; i++) {
    const [x, y] = [((i % cols) + 0.5) * cell, (Math.floor(i / cols) + 0.5) * cell];
    for (const { spine } of runs) {
      let [best, a] = [1e9, 0];
      for (const p of spine) {
        const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
        if (d < best) [best, a] = [d, p[2]];
      }
      const k = 2.4 * Math.exp(-best / 24000);
      grid[i * 2] += Math.cos(2 * a) * k;
      grid[i * 2 + 1] += Math.sin(2 * a) * k;
    }
  }
  return (x, y) => {
    const i = y * w + x;
    const e = 0.01;
    const dx = (n.fbm(x / sx + e, y / sy, 3) - n.fbm(x / sx - e, y / sy, 3)) / (2 * e * sx);
    const dy = (n.fbm(x / sx, y / sy + e, 3) - n.fbm(x / sx, y / sy - e, 3)) / (2 * e * sy);
    const a = Math.atan2(-dx, dy + wind / sy);
    const g = (Math.floor(y / cell) * cols + Math.floor(x / cell)) * 2;
    const [air, cloud] = form.owner[i] ? [0.5, 1.8] : [1, 0];
    return 0.5 * Math.atan2((Math.sin(2 * a) + grid[g + 1]) * air + form.f[i] * cloud, (Math.cos(2 * a) + grid[g]) * air + form.e[i] * cloud);
  };
}

/** Trim the ragged edge of a full-bleed painting and lay a ground beneath it. */
export const bleed = (w, h, trim, ground, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${trim} ${trim} ${w - trim * 2} ${h - trim * 2}" width="${w - trim * 2}" height="${h - trim * 2}" preserveAspectRatio="xMidYMid slice"><rect width="${w}" height="${h}" fill="${ground}"/>${body}</svg>`;

export default {
  "sky-night"() {
    const [w, h] = [2400, 1500];
    const r = rng(41);
    const n = noise2(6);
    const form = shapes(w, h);
    const runs = [
      { from: [-0.03, 0.2], angle: 0.24, long: 150, wide: 34, tones: [P.bone, P.periwinkle, P.violet, P.ochre, P.chalk, P.teal] },
      { from: [1.03, 0.04], angle: 2.62, long: 170, wide: 40, tones: [P.straw, P.ochre, P.bone, P.violet, P.periwinkle], bend: 0.7 },
      { from: [0.3, 0.34], angle: -0.2, long: 120, wide: 22, tones: [P.cobalt, P.teal, P.periwinkle, P.violet], bend: 0.8, hairs: 60, faint: 0.55 },
    ];
    const base = over(
      air([[0, "#060818"], [0.26, "#0b1242"], [0.52, "#172a86"], [0.74, "#2c47bb"], [0.9, "#6f7bd0"], [1, "#c3aecb"]], 5, w, h),
      skeins(w, h, 19, runs),
      motifs(w, h, 23, 12),
    );
    bank(base, form, r, n, { y: h * 0.72, clouds: 5, size: 190, body: ["#101a56", "#24399e", "#0a1036"], crest: "#7f90e4", glow: P.ochre, mist: "#3f54bd", mistAt: h * 0.74 });
    bank(base, form, r, n, { y: h * 0.86, clouds: 7, size: 150, body: ["#1d2f8c", "#4a63d2", "#131d62"], crest: P.ash, glow: P.gold, mist: "#8a8ad0", mistAt: h * 0.87 });
    bank(base, form, r, n, { y: h * 0.98, clouds: 9, size: 120, body: ["#5560b4", "#a9afe2", "#3c469c"], crest: P.bone, glow: P.blush, mist: "#d3bccb", mistAt: h * 0.97 });
    const p = paint(base, { brush: true, layers: COATS, accents: ACCENT.night, accentRate: 0.2, accentMix: 0.4, sigma: 11, seed: 3, quant: 10, flow: current(form, n, w, h, runs, [1000, 640], 0.35), flowWeight: 1.6, detail: (x, y) => (form.owner[(y | 0) * w + (x | 0)] ? 0.78 : 1.2) });
    const [under, top] = [hand(base, 70), hand(base, 71)];
    wash(under, w, h);
    strands(top, form, w, runs);
    crowns(top, form, n, w, h, [P.gold, P.bone]);
    dabs(top, form, w, h, { stars: 130, grit: 420, top: 0.62, tones: [P.bone, P.periwinkle, P.midnight, P.ochre] });
    return { svg: bleed(w, h, 44, "#0d1648", under.body() + p.body + top.body()), study: base, count: under.count() + p.count + top.count() };
  },

  "sky-dusk"() {
    const [w, h] = [2400, 1500];
    const r = rng(7);
    const n = noise2(16);
    const form = shapes(w, h);
    const runs = [
      { from: [-0.02, 0.62], angle: -0.5, long: 190, wide: 46, tones: [P.periwinkle, P.violet, P.bone, P.cobalt, P.ochre], bend: 0.9, hairs: 120 },
      { from: [1.02, 0.4], angle: 3.5, long: 150, wide: 36, tones: [P.teal, P.cobalt, P.bone, P.periwinkle], bend: 0.8 },
    ];
    const base = over(
      air([[0, "#05071a"], [0.3, "#0c1340"], [0.55, "#1a2a80"], [0.74, "#3a49ab"], [0.88, "#8f7fb4"], [1, "#d9a98a"]], 9, w, h),
      skeins(w, h, 31, runs),
      motifs(w, h, 5, 20),
    );
    bank(base, form, r, n, { y: h * 0.82, clouds: 6, size: 180, body: ["#141d5c", "#2f419f", "#0d1444"], crest: P.periwinkle, glow: P.ochre, mist: "#5b5aa6", mistAt: h * 0.84 });
    bank(base, form, r, n, { y: h * 0.97, clouds: 8, size: 140, body: ["#3a3f8c", "#8481c4", "#282d70"], crest: P.blush, glow: P.gold, mist: "#c79aa0", mistAt: h * 0.95 });
    const p = paint(base, { brush: true, layers: COATS, accents: ACCENT.night, accentRate: 0.22, accentMix: 0.42, sigma: 11, seed: 13, quant: 10, flow: current(form, n, w, h, runs, [900, 600], 0.2), flowWeight: 1.6, detail: (x, y) => (form.owner[(y | 0) * w + (x | 0)] ? 0.78 : 1.2) });
    const [under, top] = [hand(base, 73), hand(base, 72)];
    wash(under, w, h);
    strands(top, form, w, runs);
    crowns(top, form, n, w, h, [P.gold, P.blush]);
    dabs(top, form, w, h, { stars: 160, grit: 420, top: 0.7, tones: [P.bone, P.straw, P.midnight, P.ochre] });
    return { svg: bleed(w, h, 44, "#0d1648", under.body() + p.body + top.body()), study: base, count: under.count() + p.count + top.count() };
  },
};
