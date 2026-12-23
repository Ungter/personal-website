// Petals, blades and stems for the garden plates. Units are plate units.
import { pull } from "../../../../lib/ink/brush.js";
import { blend, chan, P } from "../../palette.js";
import { noise2, rng } from "../../painter.js";
import { group, lathe3z, material, place, surface, THREE, tube, V } from "../../studio.js";
import { clamp, lin, smooth } from "./pigment.js";
import { fits, pulls } from "./pulls.js";

const grain = material("paper").map;
export const flesh = (over = {}) => material("petal", { color: 0xffffff, roughness: 1, envMapIntensity: 0.22, map: grain, ...over });
const skin = flesh();
const bare = flesh({ map: null });
export const flat = (hex) => flesh({ color: hex, map: null });

const curveOf = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y, z = 0]) => new THREE.Vector3(x, y, z)));

/**
 * A strap of living tissue along a curve: leaves, sepals, leaflets. `shape(t)`
 * is the half width, `twist(t)` turns it about its own midrib.
 */
export function blade(pts, shape, { twist = () => 0, cup = 0.25, wave = 0.12, waves = 5, teeth = 0, seed = 1, tone, nu = 60, nv = 14, mat = skin, pen = null } = {}) {
  const c = curveOf(pts);
  const n = noise2(seed);
  const rows = Array.from({ length: nu + 1 }, (_, i) => {
    const t = i / nu;
    const [p, d] = [c.getPointAt(t), c.getTangentAt(t)];
    const flatLen = Math.hypot(d.x, d.y) || 1;
    const side = new THREE.Vector3(-d.y / flatLen, d.x / flatLen, 0);
    const up = new THREE.Vector3().crossVectors(d, side).normalize();
    const a = twist(t) + 0.25 * n(t * 3, seed);
    return { p, up: up.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, -Math.sin(a)), side: side.multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)) };
  });
  const o = surface((u, v) => {
    const { p, side, up } = rows[Math.round(u * nu)];
    const s = v * 2 - 1;
    const e = Math.abs(s);
    const half = shape(u) * (1 + 0.12 * n(u * 5, s > 0 ? 3 : 9) + teeth * e * (n(u * 26, s > 0 ? 21 : 33) - 0.2));
    const lift = half * (cup * e ** 1.6 + wave * e * e * Math.sin(u * waves * 6.28 + s * 1.3 + seed) - 0.12 * Math.exp(-((s * 7) ** 2)));
    return [0, 1, 2].map((k) => p.getComponent(k) + side.getComponent(k) * s * half + up.getComponent(k) * lift);
  }, nu, nv, mat, tone && ((u, v) => lin(tone(u, v * 2 - 1, n))));
  o.userData.pen = { kind: "leaf", nu, nv, ...pen };
  return o;
}

/** Papery petal opening along +y of its own frame, root at the origin. */
export function petal({ R, half = 0.95, cup = 0.4, curl = 0.3, ruffle = 0.13, seed = 1, colours, notch = 0.1, nu = 58, nv = 96 }) {
  const n = noise2(seed);
  const tone = (u, v) => {
    const s = v * 2 - 1;
    const rim = u + 0.05 * n.fbm(s * 5, 2, 2);
    let c = blend(colours.heart, colours.mid, smooth(0.1, 0.4, rim + 0.09 * n(s * 9, 4)));
    c = blend(c, colours.rim, smooth(0.42, 1, rim + 0.22 * n.fbm(s * 4 + 3, u * 1.4, 3)));
    // pigment pools in patches between the veins
    c = blend(c, colours.stain, 0.62 * smooth(0.02, 0.42, n.fbm(s * 2.6 + 11, u * 2.2, 4)));
    c = blend(c, colours.warm, 0.6 * smooth(0.12, 0.45, n.fbm(s * 2 - 7, u * 2 + 5, 3)));
    // a fan of veins, forking twice on the way out
    const fork = u < 0.36 ? 5 : u < 0.68 ? 10 : 20;
    const line = Math.abs(Math.sin(Math.PI * (s * fork + 0.55 * n(u * 4, s * 3))));
    c = blend(c, colours.vein, 0.62 * smooth(0.3, 0.02, line) * smooth(1.02, 0.3, u) * (0.6 + 0.6 * n(s * 8, u * 3)));
    return blend(c, colours.edge, 0.75 * smooth(0.95, 1, u) * smooth(-0.2, 0.2, n(s * 7, 8)));
  };
  const o = surface((u, v) => {
    const s = v * 2 - 1;
    const spread = half * (0.34 + 0.66 * smooth(0, 0.62, u)) * (1 - 0.1 * smooth(0.8, 1, u));
    const a = s * spread + 0.05 * n(u * 3, 5) * u;
    const lip = 1 - 0.13 * Math.abs(s) ** 3.4 + notch * n.fbm(s * 3.1, 4, 3) + 0.05 * n(s * 13, 7) - 0.1 * Math.exp(-(((s - 0.25 * n(seed, 1)) * 6) ** 2));
    const r = R * u ** 0.92 * (1 - u * u + u * u * lip);
    // crepe: fine radial pleats, slow buckles, and a rim that will not lie flat
    const pleat = 0.017 * Math.sin(s * 25 + 3 * n(u * 2.2, s * 4)) * smooth(0.1, 0.5, u) + 0.05 * n.fbm(s * 7, u * 2.4, 3) * u;
    const buckle = ruffle * u ** 2.2 * Math.sin(s * 7.5 + seed * 1.7 + 1.6 * n(s * 2, u * 1.5));
    const roll = -curl * smooth(0.66, 1, u) ** 1.6 * (0.6 + 0.9 * n(s * 2.4 + 5, seed));
    const z = R * (cup * u ** 1.7 + pleat + buckle + roll + 0.1 * s * s * u);
    return [Math.sin(a) * r, -Math.cos(a) * r, z];
  }, nu, nv, skin, (u, v) => lin(tone(u, v)));
  o.userData.pen = { kind: "petal", nu, nv, from: 0.24, to: 0.93, tones: [colours.vein, colours.vein, colours.heart, colours.edge], rim: [colours.edge, colours.heart] };
  return o;
}

/** Bristles, each a flick of the smallest brush: pressed at the stem, gone before the tip. */
export const bristles = (r, fuzz, res, tones, share = 0.7) => {
  const by = new Map();
  const q = (v) => Math.round(v * res * 2) / 2;
  for (const [x, y, a, b, c, d] of fuzz) {
    if (r() > share) continue;
    const key = `${r.pick(tones)}|${r.pick([1.5, 2, 2, 2.5, 3])}`;
    by.set(key, `${by.get(key) ?? ""}M${q(x)} ${q(y)}l${q(a)} ${q(b)} ${q(c) - q(a)} ${q(d) - q(b)}`);
  }
  return `<g data-brush="1" fill="none" stroke-linecap="round">${[...by].map(([k, d]) => `<path stroke="${k.split("|")[0]}" stroke-width="${k.split("|")[1]}" d="${d}"/>`).join("")}</g>`;
};

/** Rows and columns of the grid a mesh was built on; u runs along the form, v across it. */
function grid(o) {
  const { type, parameters: q } = o.geometry;
  if (o.userData.pen) return { ...o.userData.pen, index: (i, j) => i * (o.userData.pen.nv + 1) + j };
  if (type === "TubeGeometry") return { kind: "rib", nu: q.tubularSegments, nv: q.radialSegments, index: (i, j) => i * (q.radialSegments + 1) + j };
  if (type === "LatheGeometry") return { kind: "turned", nu: q.points.length - 1, nv: q.segments, index: (i, j) => j * q.points.length + (q.points.length - 1 - i) };
  return null;
}

/**
 * Where every visible point of a model lies on its own surface: the forms from
 * back to front, and for each pixel of the study the form it belongs to and its
 * u and v there. With it a brush can be pulled along a petal instead of guessed
 * from the picture.
 */
export function chart(model, w, h, res) {
  model.updateMatrixWorld(true);
  const [Z, U, W] = [new Float32Array(w * h).fill(-1e9), new Float32Array(w * h), new Float32Array(w * h)];
  const id = new Int16Array(w * h).fill(-1);
  const forms = [];
  const p = new THREE.Vector3();
  model.traverse((o) => {
    const g = o.isMesh && grid(o);
    if (!g) return;
    const { nu, nv, index } = g;
    const pos = o.geometry.attributes.position;
    const pts = new Float32Array((nu + 1) * (nv + 1) * 3);
    for (let i = 0; i <= nu; i++)
      for (let j = 0; j <= nv; j++) {
        p.fromBufferAttribute(pos, index(i, j)).applyMatrix4(o.matrixWorld);
        pts.set([p.x * res, -p.y * res, p.z], (i * (nv + 1) + j) * 3);
      }
    const n = forms.push({ ...g, pts, px: [], z: 0 }) - 1;
    const corner = (i, j) => [...pts.subarray((i * (nv + 1) + j) * 3, (i * (nv + 1) + j) * 3 + 3), i / nu, j / nv];
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const [a, b, c, d] = [corner(i, j), corner(i, j + 1), corner(i + 1, j), corner(i + 1, j + 1)];
        for (const [e, f, k] of [[a, b, c], [b, d, c]]) {
          const area = (f[0] - e[0]) * (k[1] - e[1]) - (k[0] - e[0]) * (f[1] - e[1]);
          if (Math.abs(area) < 1e-6) continue;
          const [x0, x1] = [Math.max(0, Math.ceil(Math.min(e[0], f[0], k[0]) - 0.5)), Math.min(w - 1, Math.floor(Math.max(e[0], f[0], k[0]) - 0.5))];
          const [y0, y1] = [Math.max(0, Math.ceil(Math.min(e[1], f[1], k[1]) - 0.5)), Math.min(h - 1, Math.floor(Math.max(e[1], f[1], k[1]) - 0.5))];
          for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++) {
              const [px, py] = [x + 0.5, y + 0.5];
              const s = ((px - e[0]) * (k[1] - e[1]) - (k[0] - e[0]) * (py - e[1])) / area;
              const t = ((f[0] - e[0]) * (py - e[1]) - (px - e[0]) * (f[1] - e[1])) / area;
              if (s < -0.001 || t < -0.001 || s + t > 1.001) continue;
              const z = e[2] + (f[2] - e[2]) * s + (k[2] - e[2]) * t;
              const q = y * w + x;
              if (z <= Z[q]) continue;
              [Z[q], id[q], U[q], W[q]] = [z, n, e[3] + (f[3] - e[3]) * s + (k[3] - e[3]) * t, e[4] + (f[4] - e[4]) * s + (k[4] - e[4]) * t];
            }
        }
      }
  });
  for (let q = 0; q < id.length; q++) {
    if (id[q] < 0) continue;
    forms[id[q]].px.push(q);
    forms[id[q]].z += Z[q];
  }
  forms.forEach((f, n) => Object.assign(f, { n, z: f.z / (f.px.length || 1) }));
  const order = forms.filter((f) => f.px.length > 6).sort((a, b) => a.z - b.z);
  forms.forEach((f) => { f.rank = order.indexOf(f); });
  return { forms, order, id, U, W, Z, w, h };
}

/** Point of a form at u, v, in the study's pixels. */
export const on = ({ pts, nu, nv }, u, v) => {
  const [a, b] = [clamp(u) * nu, clamp(v) * nv];
  const [i, j] = [Math.min(nu - 1, a | 0), Math.min(nv - 1, b | 0)];
  const [s, t] = [a - i, b - j];
  const k = (i * (nv + 1) + j) * 3;
  const m = k + (nv + 1) * 3;
  return [0, 1].map((c) => (pts[k + c] * (1 - t) + pts[k + 3 + c] * t) * (1 - s) + (pts[m + c] * (1 - t) + pts[m + 3 + c] * t) * s);
};
const span = (pts) => pts.reduce((sum, p, i) => sum + (i ? Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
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

/**
 * A hand that knows the plant. Every pull runs along the form it belongs to,
 * stays on it, takes its colour from the study beneath and is only laid where
 * the picture still differs from the study.
 */
export function hand(img, map, { seed = 1, quant = 17, accents = [], accentRate = 0.16, accentMix = 0.36, punch = 0.06 } = {}) {
  const { width: w, height: h, data } = img;
  const { id, U, W, forms } = map;
  const r = rng(seed);
  const work = pulls();
  const g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true });
  const hues = accents.map(chan);
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const hex = (c) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v / quant) * quant)).toString(16).padStart(2, "0")).join("")}`;
  const far = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y | 0) * w + (x | 0));
  const mine = (f, x, y) => { const q = at(x, y); return q >= 0 && id[q] === f.n; };
  /** Paint may run under whatever is laid later, but not over what stands behind. */
  const free = (f, x, y, over = false) => {
    const q = at(x, y);
    if (q < 0) return y >= h && x >= 0 && x < w;
    return id[q] === f.n || (id[q] >= 0 && (over || forms[id[q]].rank > f.rank));
  };
  const round = (s) => [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s], [s * 0.7, s * 0.7], [-s * 0.7, s * 0.7], [s * 0.7, -s * 0.7], [-s * 0.7, -s * 0.7]];
  const around = (f, s, over) => {
    const o = round(s);
    return (x, y) => o.some(([a, b]) => free(f, x + a, y + b, over));
  };
  const probe = (f, pts, width) => {
    const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    const [bx, by] = [Math.floor(Math.min(...xs) - width), Math.floor(Math.min(...ys) - width)];
    const now = g.getImageData(bx, by, Math.ceil(Math.max(...xs) + width) - bx + 1, Math.ceil(Math.max(...ys) + width) - by + 1);
    return pts.map(([x, y], i) => {
      const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
      const [want, have] = [[0, 0, 0], [0, 0, 0]];
      let k = 0;
      for (const o of [-0.34, -0.17, 0, 0.17, 0.34]) {
        const [a, b] = [Math.floor(x - ((n[1] - m[1]) / l) * o * width), Math.floor(y + ((n[0] - m[0]) / l) * o * width)];
        if (!mine(f, a, b)) continue;
        const [p, q] = [at(a, b) * 4, ((b - by) * now.width + a - bx) * 4];
        k++;
        for (let c = 0; c < 3; c++) {
          want[c] += data[p + c];
          have[c] += now.data[q + 3] < 128 ? -160 : now.data[q + c];
        }
      }
      return k ? [want.map((v) => v / k), have.map((v) => v / k)] : null;
    });
  };
  const put = (pts, tone, width) => {
    const wide = Math.max(1, Math.round(width * 2) / 2);
    work.lay(pts, tone, wide);
    g.fillStyle = tone;
    g.beginPath();
    pull(g, pts.flatMap((p) => p.map((v) => Math.round(v * 2) / 2)), pts.length, wide, 2);
    g.fill();
  };
  /**
   * One pull. `tint` leans it toward a colour by `mix`, `turn` ends it where the
   * study becomes another colour, `streaks` are hairs left standing in the paint.
   */
  const stroke = (f, path, width, { tol = 0, turn = 100, streaks = 0, jitter = 9, gain = 0, tint = null, mix = 0.6, slack = 1.6, least = 1.3, over = false } = {}) => {
    let pts = path;
    if (pts.length < 2) return false;
    const seen = probe(f, pts, width);
    const known = seen.find(Boolean);
    if (!known) return false;
    // where a form in front hides this one the paint simply carries on beneath it
    seen.forEach((s, i) => { seen[i] = s ?? seen[i - 1] ?? known; });
    const col = [...seen[0][0]];
    for (let i = 1; i < pts.length; i++) {
      if (i > 2 && far(seen[i][0], col) > turn) {
        pts = pts.slice(0, i);
        break;
      }
      for (let c = 0; c < 3; c++) col[c] += (seen[i][0][c] - col[c]) / (i + 1);
    }
    if (tol && pts.reduce((sum, _, i) => sum + far(seen[i][1], seen[i][0]) - far(col, seen[i][0]) * 0.6, 0) / pts.length < tol) return false;
    const near = around(f, slack, over);
    let wide = Math.min(width * r.range(0.86, 1.24), span(pts) / least);
    for (let k = 0; !fits(pts, Math.max(1, Math.round(wide * 2) / 2), near); k++) {
      if (k % 3 < 2 && wide > width * 0.3 && wide > 1.4) wide *= 0.84;
      else if (pts.length > 3) pts = pts.slice(k % 2, k % 2 ? undefined : -1);
      else return false;
      wide = Math.min(wide, span(pts) / least);
    }
    if (tint) blend(col, tint, mix).forEach((v, c) => { col[c] = v; });
    else if (hues.length && r() < accentRate) {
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
    put(ease(pts, 0.5), tone(0), wide);
    const last = pts.length - 1;
    const [ax, ay] = [pts[last][0] - pts[0][0], pts[last][1] - pts[0][1]];
    const lit = Math.sign(ay * 0.5 - ax * 0.8) || 1;
    for (let b = Math.floor(streaks + r()); b > 0 && wide > 3 && last > 1; b--) {
      const o = r.range(-0.36, 0.36);
      const from = Math.floor(r() * 0.4 * last);
      const run = pts.slice(from, Math.max(from + 2, Math.ceil(last * r.range(0.6, 0.95)) + 1)).map(([x, y], i, l) => {
        const [m, n] = [l[Math.max(0, i - 1)], l[Math.min(l.length - 1, i + 1)]];
        const d = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
        return [x - ((n[1] - m[1]) / d) * o * wide, y + ((n[0] - m[0]) / d) * o * wide];
      });
      const hair = Math.max(1, wide * r.range(0.08, 0.22));
      if (run.length > 1) put(ease(run, 0.5), tone((Math.sign(o) === lit ? 1 : -0.85) * jitter * r.range(0.8, 2.6)), hair);
    }
    return true;
  };
  /** Walks along u from a point of the form, `back` and `on` pixels, while the form stays in sight. */
  const along = (f, u0, v0, back, fore, step, drift = 0) => {
    const arm = (dir, long) => {
      const out = [];
      let [u, v, gone, p] = [u0, v0, 0, on(f, u0, v0)];
      while (gone < long) {
        const e = u + 0.01 * dir > 1 || u + 0.01 * dir < 0 ? -0.01 : 0.01;
        const q = on(f, u + e * dir, v);
        const speed = Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.01;
        const du = Math.min(0.12, step / Math.max(1, speed));
        if ((dir > 0 && u > 0.995) || (dir < 0 && u < 0.005)) break;
        u = clamp(u + du * dir);
        v = clamp(v + du * dir * drift);
        const n = on(f, u, v);
        const d = Math.hypot(n[0] - p[0], n[1] - p[1]);
        if (!round(1.5).some(([a, b]) => mine(f, n[0] + a, n[1] + b))) break;
        gone += d;
        p = n;
        if (d > step * 0.25) out.push(n);
      }
      return out;
    };
    return [...arm(-1, back).reverse(), on(f, u0, v0), ...arm(1, fore)];
  };
  /** A coat of pulls from the foot of a form to its rim. */
  const coat = (f, { w: size, len = [4, 8], gap = 0.7, limit = 0.42, ...how }) => {
    const wide = Math.min(size, Math.sqrt(f.px.length) * limit);
    if (wide < 1.5) return;
    const count = Math.ceil(f.px.length / (wide * gap) ** 2);
    for (let i = 0; i < count; i++) {
      const q = r.pick(f.px);
      const long = wide * r.range(...len);
      const fore = r.range(0.45, 0.8);
      stroke(f, along(f, U[q], W[q], long * (1 - fore), long * fore, Math.max(3, wide * 0.5), r.gauss() * 0.12), wide, how);
    }
  };
  /** Closes whatever the coats left bare, so the page never shows through a form. */
  const mend = (f, sizes, care = 1.15) => {
    for (const size of sizes) {
      const now = g.getImageData(0, 0, w, h).data;
      const bare = f.px.filter((q) => now[q * 4 + 3] < 200);
      for (let i = Math.ceil((bare.length / size ** 2) * care); i > 0; i--) {
        const q = r.pick(bare);
        if (g.getImageData(q % w, (q / w) | 0, 1, 1).data[3] > 199) continue;
        const long = size * r.range(2.5, 5);
        stroke(f, along(f, U[q], W[q], long * 0.4, long * 0.6, Math.max(2, size * 0.5)), size, { turn: 200, jitter: 9, least: 1.6, slack: 2.2 });
      }
    }
  };
  /** Splits a run of points where it leaves the form or turns a corner. */
  const runs = (f, pts, { corner = 0.9, hidden = false, over = false } = {}) => {
    const out = [];
    let run = [];
    pts.forEach((p, i) => {
      const seen = round(1.6).some(([a, b]) => (hidden ? free : mine)(f, p[0] + a, p[1] + b, over));
      const [a, b] = [run.at(-2), run.at(-1)];
      const bend = a && Math.abs(Math.atan2(Math.sin(Math.atan2(p[1] - b[1], p[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])), Math.cos(Math.atan2(p[1] - b[1], p[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))));
      if (!seen || bend > corner) {
        if (run.length > 1) out.push(run);
        run = seen && b ? [b] : [];
      }
      if (seen) run.push(p);
      if (i === pts.length - 1 && run.length > 1) out.push(run);
    });
    return out;
  };
  /** Chains pulls end over end along a line, each pressed on inside the tail of the last. */
  const chain = (f, pts, width, [a, b], overlap, how) => {
    for (const all of runs(f, pts, how)) {
      // a form that only peeps out between others is left to them
      const sight = all.map(([x, y]) => mine(f, x, y));
      const run = how.hidden ? all.slice(Math.max(0, sight.indexOf(true) - 2), sight.lastIndexOf(true) + 3) : all;
      if (how.patch && (span(run) * sight.filter(Boolean).length) / run.length < how.patch) continue;
      for (let i = 0; i < run.length - 1; ) {
        let j = i + 1;
        const goal = r.range(a, b);
        for (let l = 0; j < run.length && l < goal; j++) l += Math.hypot(run[j][0] - run[j - 1][0], run[j][1] - run[j - 1][1]);
        const part = run.slice(i, j);
        stroke(f, part, typeof width === "function" ? width(i / run.length) : width, how);
        if (j >= run.length) break;
        i += Math.max(1, Math.round((j - i) * (1 - overlap)));
      }
    }
  };
  return { r, work, map, stroke, coat, mend, along, chain, runs, mine, put, at };
}

/** A petal: pulled from the heart to the rim, then the veins, then buttery paint along each ruffle. */
export function petals(b, f, { coats, veins = 8, rim = [4, 8], light = 0.8 }) {
  const { r } = b;
  coats.forEach((c) => b.coat(f, c));
  b.mend(f, [13, 7]);
  const size = Math.sqrt(f.px.length);
  const small = Math.min(1, size / 90);
  for (let k = 0; k < veins * small; k++) {
    const v = (k + 0.5 + r.gauss() * 0.4) / (veins * small);
    const from = f.from + r.range(-0.08, 0.2);
    const pts = Array.from({ length: 16 }, (_, i) => on(f, from + ((f.to - r() * 0.02 - from) * i) / 15, v + 0.012 * Math.sin(i * 0.4 + k)));
    b.chain(f, pts, () => r.range(1.6, 4.4) * (0.5 + 0.5 * small), [26, 80], -0.15, { tint: r.pick(f.tones), mix: r.range(0.3, 0.6), jitter: 8, least: 5, turn: 200 });
  }
  const edge = (u) => Array.from({ length: f.nv + 1 }, (_, j) => on(f, u, j / f.nv));
  // a dark pull just under the lip, so the light one over it stands up
  b.chain(f, edge(0.95), () => r.range(2, 5) * small + 0.6, [14, 40], -0.7, { tint: f.rim[1], mix: 0.42, jitter: 9, least: 3, turn: 200 });
  b.chain(f, edge(0.98), () => r.range(...rim) * (0.35 + 0.65 * small), [18, 56], -0.06, { tint: f.rim[0], mix: light * r.range(0.6, 1), jitter: 12, streaks: 0.8, least: 3, turn: 150, slack: 1.8 });
}

/** A stem: a few long pulls, a dark side, and one lit ridge running up it. */
export function stalk(b, f, { long = [90, 210], light = P.bone, tip = 0, patch = 70 } = {}) {
  const { r } = b;
  // from the flower down: the brush lifts where the foliage hides the end
  const line = (v, n = Math.max(6, f.nu)) => Array.from({ length: n + 1 }, (_, i) => on(f, 1 - i / n, v));
  const wide = (t) => { const [a, c] = [on(f, t, 0), on(f, t, 0.5)]; return Math.hypot(a[0] - c[0], a[1] - c[1]); };
  const mid = wide(0.5);
  for (const [v, k, gap] of [[0.25, 1.15, 0.5], [0.24, 1, 0.45], [0.34, 0.62, 0.35], [0.14, 0.6, 0.35]]) {
    const pts = line(v);
    const cut = Math.round(pts.length * tip);
    const how = { jitter: 9, streaks: 0.8, turn: 170, least: 3, hidden: true, patch };
    // the bare tip of a frond runs over the last leaflets, the rest between them
    if (cut) b.chain(f, pts.slice(0, cut + 1), wide(1 - tip / 2) * k, long, gap, { ...how, over: true, patch: 0 });
    b.chain(f, pts.slice(cut), (t) => wide((1 - t) * (1 - tip)) * k, long, gap, how);
  }
  // the light sits on whichever side faces up and to the left
  const [a, c, d, e] = [on(f, 0.4, 0), on(f, 0.4, 0.5), on(f, 0.4, 0.25), on(f, 0.45, 0.25)];
  const left = a[0] + a[1] * 0.6 < c[0] + c[1] * 0.6 ? 0.12 : 0.38;
  if (Math.hypot(d[0] - e[0], d[1] - e[1]) < 1) return;
  b.chain(f, line(0.5 - left), () => Math.max(1.5, mid * r.range(0.2, 0.34)), [50, 150], 0.1, { tint: "#0f1748", mix: 0.5, jitter: 8, least: 6, turn: 300, patch });
  b.chain(f, line(left + 0.04), () => Math.max(1.5, mid * r.range(0.16, 0.36)), [40, 150], -0.12, { tint: light, mix: r.range(0.5, 0.75), jitter: 10, least: 6, turn: 300, patch });
}

/** A leaf: long pulls from the sheath to the tip, a lit midrib and light caught along one edge. */
export function leafage(b, f, { coats, rib = "#eef0f6", edge = "#d5daf0" }) {
  const { r } = b;
  coats.forEach((c) => b.coat(f, c));
  b.mend(f, [9, 5]);
  if (f.px.length < 500) return;
  const line = (v) => Array.from({ length: f.nu + 1 }, (_, i) => on(f, i / f.nu, v));
  const size = Math.min(1, Math.sqrt(f.px.length) / 130);
  for (const v of [0.08, 0.92]) b.chain(f, line(v), () => r.range(2.5, 5) * size + 0.8, [60, 170], -0.2, { tint: r.pick([edge, "#1b2768"]), mix: r.range(0.3, 0.55), jitter: 10, least: 6, turn: 230 });
  b.chain(f, line(0.53).slice(0, Math.round(f.nu * 0.92)), () => r.range(2.5, 5) * size + 0.6, [70, 190], -0.1, { tint: "#1b2566", mix: 0.5, jitter: 6, least: 8, turn: 300 });
  b.chain(f, line(0.49).slice(0, Math.round(f.nu * 0.94)), () => r.range(2, 6) * size + 0.6, [60, 140], -0.14, { tint: rib, mix: r.range(0.45, 0.65), jitter: 8, least: 8, turn: 300 });
}

/**
 * A leaflet: one loaded pull from the rib to the tip, then a press and a lift
 * for every lobe, each springing from the midrib and leaning toward the tip.
 */
export function leaflet(b, f) {
  const { r } = b;
  const line = (v, u0, u1) => Array.from({ length: 13 }, (_, i) => on(f, u0 + ((u1 - u0) * i) / 12, v));
  const across = (u) => { const [a, c] = [on(f, u, 0), on(f, u, 1)]; return Math.hypot(a[0] - c[0], a[1] - c[1]); };
  const long = span(line(0.5, 0, 1));
  if (long < 26) return b.coat(f, { w: 7, len: [1.6, 4], gap: 0.7, tol: 14, turn: 200, limit: 0.6 });
  // the hollow along the midrib lies in shade, the lobes catch the light
  b.chain(f, line(0.5, 0.01, 0.97), across(0.25) * 0.56, [long * 2, long * 2], 0, { turn: 400, streaks: 0.6, jitter: 9, gain: -30, least: 2, slack: 3, hidden: true });
  b.coat(f, { w: 12, len: [2, 5], gap: 0.9, tol: 100, turn: 200, jitter: 9, gain: -14 });
  const n = Math.max(3, Math.round(f.lobes * 1.35));
  const pitch = 1 / n;
  for (let k = 0; k < n; k++)
    for (const s of r() < 0.5 ? [-1, 1] : [1, -1]) {
      const u = (k + 0.5) * pitch;
      if (u > 0.95) continue;
      const lean = r.range(0.5, 0.95);
      const pts = Array.from({ length: 7 }, (_, i) => { const t = i / 6; return on(f, u + (lean * t ** 1.4 - 1) * pitch, 0.5 + s * 0.52 * t); });
      b.stroke(f, pts, long * pitch * r.range(0.85, 1.15), { turn: 400, streaks: 0.8, jitter: 14, gain: 9, least: 1.9, slack: 3 });
    }
  if (r() < 0.7) b.chain(f, line(0.5, 0.04, 0.9), () => r.range(2.4, 5.4), [long * 0.22, long * 0.5], -0.12, { tint: r.pick(["#eceae6", "#c9cfe8", "#c9cfe8", "#141c52"]), mix: 0.5, jitter: 8, least: 6, turn: 300 });
}

/** Stamens: a flick for each filament and a loaded touch for each head. */
export function anthers(b, model, res, { light = "#f3dca0" } = {}) {
  const { r, map } = b;
  const [threads, heads] = [[], []];
  model.traverse((o) => {
    if (!o.userData.dab) return;
    const { ends, width } = o.userData.dab;
    const [a, z] = ends.map((e) => e.clone().applyMatrix4(o.parent.matrixWorld));
    const q = b.at(z.x * res, -z.y * res);
    if (q >= 0 && map.id[q] >= 0 && map.Z[q] > z.z + 4) return;
    (width > 2 ? heads : threads).push({ a: [a.x * res, -a.y * res], z: [z.x * res, -z.y * res], width: width * res, tone: `#${o.material.color.getHexString()}` });
  });
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const tint = (a, c, t) => `#${blend(a, c, t).map((v) => (Math.round(v / 17) * 17).toString(16).padStart(2, "0")).join("")}`;
  threads.forEach((e, i) => {
    if (r() < 0.65) b.put([e.a, e.z], tint(e.tone, i % 3 ? "#8f9dea" : "#10143f", r.range(0.1, 0.6)), e.width * r.range(1.3, 2.2));
  });
  for (const e of heads.sort(() => r() - 0.5)) {
    const [p, q] = [mix(e.a, e.z, -0.35), mix(e.a, e.z, 1.35)];
    const o = e.width * 0.22;
    b.put([[p[0] + o, p[1] + o], [q[0] + o, q[1] + o]], "#221a3c", e.width * 1.5);
    b.put([p, q], tint(e.tone, r.pick(["#e8bd5c", "#8c4a26", "#c8922e"]), r.range(0, 0.45)), e.width * r.range(1.15, 1.5));
    if (r() < 0.5) b.put([mix(p, q, 0.1), mix(p, q, 0.62)].map(([x, y]) => [x - o * 0.8, y - o * 0.8]), light, e.width * 0.5);
  }
}

/** Cylinder cheap enough to use by the hundred. */
export function hair(a, b, r, mat) {
  const [p, q] = [V(...a), V(...b)];
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r, p.distanceTo(q), 4, 1), mat);
  m.castShadow = m.receiveShadow = true;
  m.userData.dab = { ends: [p, q], width: r * 0.9 };
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
  return m;
}
const bead = new THREE.SphereGeometry(1, 9, 7);
export function anther(x, y, z, r, rot, mat) {
  const m = new THREE.Mesh(bead, mat);
  m.castShadow = m.receiveShadow = true;
  m.scale.set(r * 0.62, r * 1.25, r * 0.8);
  m.userData.dab = { ends: [V(x - Math.sin(rot) * r * 0.5, y + Math.cos(rot) * r * 0.5, z + r), V(x + Math.sin(rot) * r * 0.5, y - Math.cos(rot) * r * 0.5, z + r)], width: r * 1.05 };
  return place(m, x, y, z, 0, 0, rot);
}

/** Ribbed seed vessel with its stigma cap, seen along +z. */
export function vessel(R, mat, cap) {
  const ribs = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * 6.283;
    return tube([[Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, R * 0.3], [Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7, R * 1.05], [Math.cos(a) * R * 0.12, Math.sin(a) * R * 0.12, R * 1.36]], R * 0.1, cap, { sides: 6 });
  });
  return group(lathe3z(0, 0, [[R * 0.8, 0], [R, R * 0.4], [R * 0.75, R], [R * 0.3, R * 1.25], [0.1, R * 1.3]], mat, 0, true), ribs);
}

/** Boss of dark filaments tipped in ochre, uneven, some fallen across the petals. */
export function stamens(r, R, count, base = 0) {
  const thread = [flat(0x1a1f5c), flat(0x2c2a70), flat(0x6d6fb4)];
  const dust = [flat(0xc8922e), flat(0xe0b04a), flat(0x9a6424), flat(0x7a4a2a)];
  return Array.from({ length: count }, (_, i) => {
    const a = r() * 6.283;
    const k = R * (0.45 + 0.75 * Math.sqrt((i + 0.5) / count)) * r.range(0.8, 1.15);
    const b = a + r.gauss() * 0.3;
    const z = base + R * r.range(0.45, 0.95) * (1.25 - (0.55 * k) / R);
    const [x, y] = [Math.cos(b) * k, Math.sin(b) * k];
    const mid = [Math.cos(a) * k * 0.55, Math.sin(a) * k * 0.55, z * 0.8];
    return [hair([Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, base], mid, 1.1, r.pick(thread)), hair(mid, [x, y, z], 0.95, r.pick(thread)), anther(x, y, z, r.range(2, 4.6) * (R / 40), b + r.gauss(), r.pick(dust))];
  });
}

/** Stem with bristles standing off it. */
export function stem(pts, r0, r1, r, { hairs = 1, fuzz, tone = ["#5b6fae", "#33407e", "#8f86b4"], hue = P.ochre } = {}) {
  const c = curveOf(pts);
  const n = noise2(Math.round(pts[0][0] + pts.at(-1)[1]));
  const tan = (t) => c.getTangentAt(clamp(t));
  const rad = (t) => (r0 + (r1 - r0) * t) * (1 + 0.14 * n(t * 7, 3));
  const len = c.getLength();
  const rows = Math.round(len / 7);
  const body = surface((u, v) => {
    const [p, d] = [c.getPointAt(u), tan(u)];
    const side = new THREE.Vector3(-d.y, d.x, 0).normalize();
    const up = new THREE.Vector3().crossVectors(d, side);
    const a = v * 6.2832;
    const k = rad(u) * (1 + 0.1 * Math.sin(a * 5));
    return [0, 1, 2].map((q) => p.getComponent(q) + (side.getComponent(q) * Math.cos(a) + up.getComponent(q) * Math.sin(a)) * k);
  }, rows, 15, bare, (u, v) => {
    const m = n.fbm(u * 9, v * 3, 3);
    return lin(blend(blend(blend(tone[0], tone[1], smooth(-0.2, 0.3, m)), tone[2], smooth(0.05, 0.4, n.fbm(u * 6 + 8, v * 2, 3))), hue, 0.5 * smooth(0.15, 0.45, n.fbm(u * 5 - 5, v * 2, 3))));
  });
  body.userData.pen = { kind: "stem", nu: rows, nv: 15 };
  // bristles are too fine for the painter: they go out as flicks of their own, under the paint
  for (let i = 0; fuzz && i < len * 0.4 * hairs; i++) {
    const t = r();
    const [p, d] = [c.getPointAt(t), tan(t)];
    const s = r() < 0.5 ? -1 : 1;
    const [nx, ny] = [-d.y * s, d.x * s];
    const k = rad(t);
    const l = r.range(4, 11);
    const droop = r.range(-0.7, 0.3);
    const [x, y] = [p.x + nx * k * 0.6, p.y + ny * k * 0.6];
    fuzz.push([x, y, nx * (k * 0.4 + l * 0.6), ny * (k * 0.4 + l * 0.6), nx * (k * 0.4 + l) + d.x * l * droop, ny * (k * 0.4 + l) + d.y * l * droop]);
  }
  return body;
}
