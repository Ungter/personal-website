// Shared by city.js: geometry baking, wrap-around painting, contour tracing and
// the Victorian building kit the skylines are assembled from.
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { paint, rng } from "../painter.js";
import { blend } from "../palette.js";
import { box, expose, group, lathe, plate3, place, ring, rod, THREE, tube } from "../studio.js";
import { fits, outline } from "./helpers/pulls.js";

const T = Math.PI * 2;

// ── baking ────────────────────────────────────────────────────────────────
/** Coursed stone: blocks of uneven tone with soot in the joints. 1024px spans `span` units. */
const courses = new Map();
export function ashlar(span = 256, course = 13, seed = 4) {
  const key = [span, course, seed].join();
  if (courses.has(key)) return courses.get(key);
  const S = 1024;
  const c = new OffscreenCanvas(S, S);
  const g = c.getContext("2d");
  const r = rng(seed);
  const k = S / span;
  g.fillStyle = "#4c4c4c";
  g.fillRect(0, 0, S, S);
  const rows = Math.round(span / course);
  for (let j = 0; j < rows; j++) {
    const h = S / rows;
    let x = -r.range(0, 20) * k;
    while (x < S) {
      const w = course * r.range(1.1, 2.7) * k;
      const v = Math.round(r.range(118, 236));
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x + 1.4 * r(), j * h + 1.4 * r(), w - r.range(2, 5), h - r.range(2, 5));
      x += w;
    }
  }
  for (let i = 0; i < 2600; i++) {
    g.globalAlpha = r.range(0.04, 0.3);
    g.fillStyle = r() < 0.65 ? "#000" : "#fff";
    g.beginPath();
    g.ellipse(r() * S, r() * S, r.range(1, 13), r.range(2, 40), 0, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  courses.set(key, t);
  return t;
}

export const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, -y, z);
  return m;
};
export const flat = (m) => {
  m.userData.flat = true;
  return m;
};
export const bead = (x, y, r, mat, z = 0) => mesh(new THREE.IcosahedronGeometry(r, 2), mat, x, y, z);
/** Plain box from its top-left corner; cheaper than the rounded one. */
export const slab = (x, y, w, h, d, mat, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), mat, x + w / 2, y + h / 2, z);

/**
 * Merge a model into one mesh per material, mapping surfaces by position so
 * that stone keeps one scale across every wall.
 */
export function bake(model) {
  model.updateMatrixWorld(true);
  const bins = new Map();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    const key = [m.color.getHex(), m.metalness, m.roughness, m.emissive.getHex(), m.emissiveIntensity, m.map?.uuid, m.vertexColors, m.side].join();
    const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    if (o.userData.flat) geo.computeVertexNormals();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv", ...(m.vertexColors ? ["color"] : [])].includes(name)) geo.deleteAttribute(name);
    const span = m.userData.span;
    if (span) {
      const p = geo.attributes.position;
      const uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        uv[i * 2] = (p.getX(i) + p.getZ(i) * 0.7) / span;
        uv[i * 2 + 1] = (p.getY(i) + p.getZ(i) * 0.3) / span;
      }
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    }
    geo.clearGroups();
    if (!bins.has(key)) bins.set(key, { m, list: [] });
    bins.get(key).list.push(geo);
  });
  const out = new THREE.Group();
  for (const { m, list } of bins.values()) {
    const k = new THREE.Mesh(mergeGeometries(list), m);
    k.castShadow = k.receiveShadow = true;
    out.add(k);
    list.forEach((g) => g.dispose());
  }
  return out;
}

/** Light a wide row of buildings in overlapping bays, wrapped at `w`, with `pad` units extra each side. */
export function exposeRow(buildings, w, h, { pad = 100, bays = 6, res = 1.3, ...lights } = {}) {
  const items = buildings.map((b) => {
    const m = bake(b);
    return { m, b: new THREE.Box3().setFromObject(m) };
  });
  const W = w + pad * 2;
  const bay = W / bays;
  const out = new ImageData(Math.round(W * res), Math.round(h * res));
  for (let i = 0; i < bays; i++) {
    const [x0, x1] = [-pad + i * bay, -pad + (i + 1) * bay];
    const scene = new THREE.Group();
    for (const { m, b } of items)
      for (const dx of [-w, 0, w]) {
        if (b.max.x + dx < x0 - 60 || b.min.x + dx > x1 + 60) continue;
        const c = m.clone();
        c.position.x += dx;
        scene.add(c);
      }
    const px = Math.round((i + 1) * bay * res) - Math.round(i * bay * res);
    const img = expose(scene, px / res, h, { res, camera: new THREE.OrthographicCamera(x0, x1, 0, -h, -3000, 3000), ...lights });
    const o = Math.round(i * bay * res);
    for (let y = 0; y < out.height; y++) out.data.set(img.data.subarray(y * img.width * 4, (y + 1) * img.width * 4), (y * out.width + o) * 4);
  }
  return out;
}

// ── painting ──────────────────────────────────────────────────────────────
/** Recolour in place: f(luma, x, y, rgba) returns [r, g, b, a?]. */
export function recolour(img, f) {
  const d = img.data;
  for (let y = 0, i = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++, i += 4) {
      if (!d[i + 3]) continue;
      const c = f((0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255, x, y, [d[i], d[i + 1], d[i + 2], d[i + 3]]);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      if (c.length > 3) d[i + 3] = c[3];
    }
  return img;
}
export const luma = (img) => {
  const f = new Float32Array(img.width * img.height);
  for (let i = 0; i < f.length; i++) f[i] = (0.3 * img.data[i * 4] + 0.59 * img.data[i * 4 + 1] + 0.11 * img.data[i * 4 + 2]) * (img.data[i * 4 + 3] / 255);
  return f;
};
export const alpha = (img) => {
  const f = new Float32Array(img.width * img.height);
  for (let i = 0; i < f.length; i++) f[i] = img.data[i * 4 + 3];
  return f;
};

/**
 * Paint a study that carries `pad` px of its neighbour on both sides, then keep
 * only strokes that start inside the tile and repeat the ones that cross an edge.
 */
export function paintTile(img, pad, options) {
  const w = img.width - pad * 2;
  const p = paint(img, options);
  let count = 0;
  if (options.brush) {
    const body = slim(p.body).replace(/stroke-width="([\d.]+)" d="([^"]*)"/g, (_, lw, d) => {
      let out = "";
      for (const sub of d.split("M").slice(1)) {
        const pts = [];
        const v = sub.match(/-?\d+/g).map(Number);
        for (let i = 0; i + 1 < v.length; i += 2) pts.push(i ? [pts.at(-1)[0] + v[i], pts.at(-1)[1] + v[i + 1]] : [v[0] - pad, v[1]]);
        if (pts[0][0] < 0 || pts[0][0] >= w) continue;
        count++;
        out += repeated(pts, Number(lw), w).map(trail).join("");
      }
      return `stroke-width="${lw}" d="${out}"`;
    });
    return { body: body.replace(/<path [^>]* d=""\/>/g, ""), count };
  }
  const body = p.body.replace(/ d="([^"]*)"/g, (_, d) => {
    let out = "";
    for (const sub of d.split("M").slice(1)) {
      const [, sx, sy, rest] = sub.match(/^(-?\d+) (-?\d+)(.*)$/);
      const x = Number(sx) - pad;
      if (x < 0 || x >= w) continue;
      count++;
      let [px, lo, hi] = [x, x, x];
      const v = rest.match(/-?\d+/g) ?? [];
      if (rest[0] === "l") for (let i = 0; i < v.length; i += 2) [px, lo, hi] = [px + Number(v[i]), Math.min(lo, px + Number(v[i])), Math.max(hi, px + Number(v[i]))];
      out += `M${x} ${sy}${rest}`;
      if (lo < 24) out += `M${x + w} ${sy}${rest}`;
      if (hi > w - 24) out += `M${x - w} ${sy}${rest}`;
    }
    return ` d="${out}"`;
  });
  return { body: slim(body.replace(/<path [^>]* d=""\/>/g, "")), count };
}

const half = (v) => Math.round(v * 2) / 2;
const trail = (pts) => `M${pts[0].join(" ")}${pts.length < 2 ? "h0" : `l${pts.slice(1).map(([x, y], i) => `${x - pts[i][0]} ${y - pts[i][1]}`).join(" ")}`}`;
const NUDGE = [0, 0.5, -0.5, 1, -1];
const NUDGES = NUDGE.flatMap((a) => NUDGE.flatMap((b) => NUDGE.flatMap((c) => NUDGE.map((d) => [a, b, c, d])))).sort((p, q) => p.reduce((s, v) => s + v * v, 0) - q.reduce((s, v) => s + v * v, 0));
/**
 * A stroke, and its other half on the far side of the tile if it crosses an edge.
 * The brush takes its character from where a stroke lies, so the other half is
 * nudged by a hair until both are the same pull and the seam closes.
 */
function repeated(pts, width, w) {
  const xs = pts.map((p) => p[0]);
  const room = width * 0.7 + 2;
  const shifts = [Math.min(...xs) < room && w, Math.max(...xs) > w - room && -w].filter(Boolean);
  if (!shifts.length) return [pts];
  const want = outline(pts, width, 0.7);
  return [pts, ...shifts.map((dx) => {
    let [best, off] = [null, 1e9];
    for (const [a, b, c, d] of pts.length > 1 ? NUDGES : [[0, 0, 0, 0]]) {
      const twin = pts.map(([x, y], i) => (i === 0 ? [x + dx + a, y + b] : i === pts.length - 1 ? [x + dx + c, y + d] : [x + dx, y]));
      const got = outline(twin, width, 0.7);
      let far = got.length === want.length ? 0 : 1e6;
      if (!far) for (let i = 0; i < got.length && far < off; i++) far = Math.max(far, Math.abs(got[i][0] - want[i][0] - dx), Math.abs(got[i][1] - want[i][1]));
      if (far < off) [best, off] = [twin, far];
      if (off < Math.max(0.8, width * 0.05)) break;
    }
    return best;
  })];
}
/** Lines for the brush in tile units, [tone, width, points, opacity?], gathered in small lots so later ones still cover. */
export function pulled(list, w, lot = 50) {
  let out = "";
  for (let i = 0; i < list.length; i += lot) {
    const by = new Map();
    for (const [tone, lw, raw, a = 1] of list.slice(i, i + lot)) {
      const shift = -Math.floor(raw[0][0] / w) * w;
      const pts = raw.map(([x, y]) => [half(x + shift), half(y)]).filter((p, k, l) => !k || p[0] !== l[k - 1][0] || p[1] !== l[k - 1][1]);
      const width = Math.max(1, half(lw));
      const key = `stroke="${tone}" stroke-width="${width}"${a < 1 ? ` stroke-opacity="${a.toFixed(2)}"` : ""}`;
      by.set(key, (by.get(key) ?? "") + repeated(pts, width, w).map(trail).join(""));
    }
    for (const [key, d] of by) out += `<path ${key} d="${d}"/>`;
  }
  return `<g data-brush="1" fill="none" stroke-linecap="round">${out}</g>`;
}
export const css = (c, s = 12) => `#${c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v / s) * s)).toString(16).padStart(2, "0")).join("")}`;
export const shade = (c, v) => c.slice(0, 3).map((k) => k + v);
/** The study's colour around a point of the tile, or null outside the forms. */
export function see(img, pad, x, y, s = 3) {
  const w = img.width - pad * 2;
  const c = [0, 0, 0];
  let n = 0;
  for (let j = -1; j < 2; j++)
    for (let i = -1; i < 2; i++) {
      const [u, v] = [pad + ((((x + i * s) % w) + w) % w), y + j * s];
      const k = ((v | 0) * img.width + (u | 0)) * 4;
      if (v < 0 || v >= img.height || img.data[k + 3] < 140) continue;
      for (let m = 0; m < 3; m++) c[m] += img.data[k + m];
      n++;
    }
  return n > 3 ? c.map((v) => v / n) : null;
}
/**
 * The crests of a field, pulled with the brush: each line finds a crest, runs
 * along it and lifts where it dies. Works on the tile itself, so lines run on
 * over its edges. Colours lean from `tone` toward the study by `mix`; lines
 * within `square(y)` radians of upright or level are drawn so, as a wall is.
 */
export function follow(img, pad, field, level, tone, { long = [26, 90], thick = [1.5, 9], min = 14, seed = 1, mix = 0.3, load = 1, slender = 0, floor = 0.54, jitter = 7, bottom = img.height, dir, only, square = () => 0 } = {}) {
  const [W, H, w, r] = [img.width, img.height, img.width - pad * 2, rng(seed)];
  const f = field.map((v) => Math.max(-40, v));
  const [E, G] = [new Float32Array(f.length), new Float32Array(f.length)];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    const [gx, gy] = [f[i + 1] - f[i - 1], f[i + W] - f[i - W]];
    [E[i], G[i]] = [gy * gy - gx * gx, -2 * gx * gy];
  }
  const [e, g] = [mean(mean(E, 1, W, H, 2), W, H, W, 2), mean(mean(G, 1, W, H, 2), W, H, W, 2)];
  const at = (x, y) => (y | 0) * W + pad + ((((x | 0) % w) + w) % w);
  const v = (x, y) => (y < 0 || y >= bottom ? -99 : f[at(x, y)]);
  const low = level * floor;
  const turn = (x, y) => {
    const a = dir?.(x, y) ?? 0.5 * Math.atan2(g[at(x, y)], e[at(x, y)]);
    const plumb = Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
    return Math.abs(a - plumb) < square(y) ? plumb + (a - plumb) * 0.15 : a;
  };
  const used = new Uint8Array(f.length);
  const seeds = [];
  for (let y = 0; y < bottom; y++) for (let x = 0; x < w; x++) if (f[at(x, y)] > level && (!only || only(at(x, y)))) seeds.push([x + 0.5, y + 0.5, f[at(x, y)]]);
  seeds.sort((a, b) => b[2] - a[2]);
  const list = [];
  for (const [sx, sy, top] of seeds) {
    if (used[at(sx, sy)]) continue;
    const reach = r.range(...long) / 2;
    const run = (sign) => {
      const pts = [];
      let [x, y, dx, dy] = [sx, sy, sign * Math.cos(turn(sx, sy)), sign * Math.sin(turn(sx, sy))];
      for (let k = 0; k < reach; k += 3) {
        [x, y] = [x + dx * 3, y + dy * 3];
        let [best, o] = [-99, 0];
        for (const c of [0, -0.8, 0.8, -1.6, 1.6]) { const q = v(x - dy * c, y + dx * c); if (q > best + 0.5) [best, o] = [q, c]; }
        if (best < low || used[at(x, y)]) break;
        [x, y] = [x - dy * o * 0.6, y + dx * o * 0.6];
        if (y < 0 || y >= bottom) break;
        pts.push([x, y]);
        const a = turn(x, y);
        let [nx, ny] = [Math.cos(a), Math.sin(a)];
        const c = nx * dx + ny * dy;
        if (Math.abs(c) < 0.55) break;
        if (c < 0) [nx, ny] = [-nx, -ny];
        const m = Math.hypot(nx + dx, ny + dy);
        [dx, dy] = [(nx + dx) / m, (ny + dy) / m];
      }
      return pts;
    };
    let pts = [...run(-1).reverse(), [sx, sy], ...run(1)];
    const wide = pts.map(([x, y], i) => {
      const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
      const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [nx, ny] = [-(b[1] - a[1]) / m, (b[0] - a[0]) / m];
      let [p, q] = [0, 0];
      while (p < thick[1] && v(x + nx * p, y + ny * p) > low) p += 0.7;
      while (q < thick[1] && v(x - nx * q, y - ny * q) > low) q += 0.7;
      return p + q;
    }).sort((a, b) => a - b);
    const lw = Math.min(thick[1], wide[(wide.length * 0.6) | 0]);
    const k = Math.ceil(lw / 2 + 0.6);
    for (const [x, y] of pts) for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (a * a + b * b <= k * k && y + b >= 0 && y + b < H) used[at(x + a, y + b)] = 1;
    const span = pts.length * 3;
    // a lone spot is only worth a touch when it is strong
    if (span * lw < min || span < lw * slender || (span < lw * 1.6 && top < level * 1.6)) continue;
    if (pts.length < 2) { const a = turn(sx, sy); pts = [[sx - Math.cos(a) * lw * 0.5, sy - Math.sin(a) * lw * 0.5], [sx + Math.cos(a) * lw * 0.6, sy + Math.sin(a) * lw * 0.6]]; }
    const [a, b] = [pts[0], pts.at(-1)];
    if ((b[0] - a[0] + (b[1] - a[1]) * 1.4 < 0) !== r() < 0.18) pts.reverse();
    // the tail thins away before the form does, so the hand follows through a little
    const [y, z] = [pts.at(-2), pts.at(-1)];
    const m = Math.hypot(z[0] - y[0], z[1] - y[1]) || 1;
    const on = Math.min(7, Math.max(lw * 0.35, span * 0.14));
    const end = [z[0] + ((z[0] - y[0]) / m) * on, z[1] + ((z[1] - y[1]) / m) * on];
    const c = shade(blend(tone, see(img, pad, ...pts[pts.length >> 1], 1) ?? tone, mix * r.range(0.5, 1.5)), r.gauss() * jitter);
    list.push([css(c), Math.max(thick[0], lw * load * r.range(1.1, 1.4) * Math.min(1, 0.4 + (span / lw) * 0.16)), [...simplify(pts, 0.8), end]]);
  }
  return list;
}
/** How near the outline a pixel of the forms lies: a field whose crest is the contour itself. */
export function rim(img, k = 2) {
  const [W, H, a] = [img.width, img.height, alpha(img)];
  const b = mean(mean(a, 1, W, H, k), W, H, W, k);
  return a.map((v, i) => (v > 128 ? 255 - b[i] : -40));
}
/** Running mean over 2k + 1 samples of m lines of n samples, along (s = 1) or across (s = width) the rows. */
function mean(a, s, n, m, k) {
  const b = new Float32Array(a.length);
  const t = s === 1 ? n : 1;
  for (let j = 0; j < m; j++) {
    let acc = a[j * t] * (k + 1);
    for (let i = 0; i < k; i++) acc += a[j * t + i * s];
    for (let i = 0; i < n; i++) {
      acc += a[j * t + Math.min(n - 1, i + k) * s] - a[j * t + Math.max(0, i - k - 1) * s];
      b[j * t + i * s] = acc / (2 * k + 1);
    }
  }
  return b;
}

/** Drop the points a stroke does not need; about half the bytes, no visible change. */
export const slim = (body) =>
  body.replace(/stroke-width="([\d.]+)" d="([^"]*)"/g, (_, lw, d) => {
    let out = "";
    for (const sub of d.split("M").slice(1)) {
      const v = sub.match(/-?\d+/g).map(Number);
      if (sub.includes("h") || v.length < 4) {
        out += "M" + sub;
        continue;
      }
      let [x, y] = [v[0], v[1]];
      const pts = [[x, y]];
      for (let i = 2; i < v.length; i += 2) pts.push([(x += v[i]), (y += v[i + 1])]);
      const keep = simplify(pts, 0.7 + Number(lw) * 0.1);
      out += `M${v[0]} ${v[1]}l`;
      for (let i = 1; i < keep.length; i++) {
        const [a, b] = [keep[i][0] - keep[i - 1][0], keep[i][1] - keep[i - 1][1]];
        out += `${i === 1 || a < 0 ? "" : " "}${a}${b < 0 ? "" : " "}${b}`;
      }
    }
    return `stroke-width="${lw}" d="${out}"`;
  });

/** Contours of a scalar field as one path. Crisp shapes the brush is too soft for. */
export function trace(f, w, h, level, { eps = 0.7, min = 6, dx = 0, dy = 0 } = {}) {
  const v = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : f[y * w + x] - level);
  const next = new Map();
  const pos = new Map();
  const W = w + 3;
  const cut = (a, b) => a / (a - b || 1e-6);
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const [a, b, c, d] = [v(x, y), v(x + 1, y), v(x + 1, y + 1), v(x, y + 1)];
      const k = (a > 0 ? 1 : 0) | (b > 0 ? 2 : 0) | (c > 0 ? 4 : 0) | (d > 0 ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const base = ((y + 1) * W + x + 1) * 2;
      const [t, l, bt, rt] = [base, base + 1, base + W * 2, base + 3];
      const link = (s, e) => {
        next.set(s, e);
      };
      if (a > 0 !== b > 0) pos.set(t, [x + cut(a, b), y]);
      if (a > 0 !== d > 0) pos.set(l, [x, y + cut(a, d)]);
      if (d > 0 !== c > 0) pos.set(bt, [x + cut(d, c), y + 1]);
      if (b > 0 !== c > 0) pos.set(rt, [x + 1, y + cut(b, c)]);
      const table = { 1: [[l, t]], 2: [[t, rt]], 3: [[l, rt]], 4: [[rt, bt]], 5: [[l, t], [rt, bt]], 6: [[t, bt]], 7: [[l, bt]], 8: [[bt, l]], 9: [[bt, t]], 10: [[t, rt], [bt, l]], 11: [[bt, rt]], 12: [[rt, l]], 13: [[rt, t]], 14: [[t, l]] };
      table[k].forEach(([s, e]) => link(s, e));
    }
  let out = "";
  while (next.size) {
    const [s0] = next.keys();
    const loop = [];
    let k = s0;
    while (next.has(k)) {
      loop.push(pos.get(k));
      const n = next.get(k);
      next.delete(k);
      k = n;
    }
    let area = 0;
    for (let i = 0; i < loop.length; i++) {
      const [p, q] = [loop[i], loop[(i + 1) % loop.length]];
      area += p[0] * q[1] - q[0] * p[1];
    }
    if (Math.abs(area) / 2 < min) continue;
    const mid = loop.length >> 1;
    const pts = [...simplify(loop.slice(0, mid + 1), eps), ...simplify([...loop.slice(mid), loop[0]], eps).slice(1, -1)];
    let [px, py] = [Math.round(pts[0][0] + dx), Math.round(pts[0][1] + dy)];
    let d = `M${px} ${py}l`;
    let first = true;
    for (const p of pts.slice(1)) {
      const [x, y] = [Math.round(p[0] + dx), Math.round(p[1] + dy)];
      if (x === px && y === py) continue;
      d += `${first || x < px ? "" : " "}${x - px}${y < py ? "" : " "}${y - py}`;
      [px, py, first] = [x, y, false];
    }
    if (!first) out += d + "z";
  }
  return out;
}
function simplify(pts, eps) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [[ax, ay], [bx, by]] = [pts[a], pts[b]];
    const l = Math.hypot(bx - ax, by - ay);
    let [best, at] = [eps, -1];
    for (let i = a + 1; i < b; i++) {
      const [x, y] = pts[i];
      const e = l < 1e-3 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / l;
      if (e > best) [best, at] = [e, i];
    }
    if (at > 0) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
/** Passages lighter (sign 1) or darker (-1) than their surroundings: drawn accents. */
export function accentField(img, radius, sign = 1, soft = 0) {
  const [w, h] = [img.width, img.height];
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true });
  const t = new OffscreenCanvas(w, h);
  t.getContext("2d").putImageData(img, 0, 0);
  g.filter = `blur(${radius}px)`;
  g.drawImage(t, 0, 0);
  const b = g.getImageData(0, 0, w, h);
  if (soft) {
    g.clearRect(0, 0, w, h);
    g.filter = `blur(${soft}px)`;
    g.drawImage(t, 0, 0);
  }
  const s = soft ? g.getImageData(0, 0, w, h) : img;
  const [l, m, a, sa] = [luma(s), luma(b), alpha(img), alpha(s)];
  const am = alpha(b);
  for (let i = 0; i < l.length; i++) l[i] = a[i] < 140 || am[i] < 8 ? -99 : (l[i] / (Math.max(8, sa[i]) / 255) - m[i] / (am[i] / 255)) * sign;
  return l;
}
/** Grit: dots whose density follows d(x, y) in 0..1. */
export function grit(r, w, h, n, tones, d, sizes = [1, 1.5, 2, 2.5, 3]) {
  const by = new Map();
  for (let i = 0; i < n; i++) {
    const [x, y] = [Math.round(r() * w), Math.round(r() * h)];
    if (r() > d(x, y)) continue;
    const key = `${r.pick(tones)}|${r.pick(sizes)}`;
    let g = by.get(key);
    if (!g) by.set(key, (g = []));
    g.push([x, y]);
  }
  let out = "";
  for (const [key, pts] of by) {
    const [c, lw] = key.split("|");
    pts.sort((a, b) => (a[1] >> 4) - (b[1] >> 4) || a[0] - b[0]);
    let [px, py, s] = [0, 0, ""];
    for (const [x, y] of pts) {
      s += `m${x - px}${y < py ? "" : " "}${y - py}h0`;
      [px, py] = [x, y];
    }
    out += `<path stroke="${c}" stroke-width="${lw}" d="${s.replace(/^m/, "M")}"/>`;
  }
  return `<g fill="none" stroke-linecap="round">${out}</g>`;
}

// ── building kit ──────────────────────────────────────────────────────────
/** Pointed arch outline, foot at y. */
const arch = (x, y, w, h) => (s) => {
  const a = Math.min(h * 0.6, w * 1.05);
  s.m(x - w / 2, y).l(x - w / 2, y - h + a).q(x - w / 2, y - h + a * 0.38, x, y - h).q(x + w / 2, y - h + a * 0.38, x + w / 2, y - h + a).l(x + w / 2, y).l(x - w / 2, y);
};
const archLine = (x, y, w, h, z) => {
  const a = Math.min(h * 0.6, w * 1.05);
  return [[x - w / 2, y, z], [x - w / 2, y - h + a, z], [x - w * 0.36, y - h + a * 0.42, z], [x, y - h, z], [x + w * 0.36, y - h + a * 0.42, z], [x + w / 2, y - h + a, z], [x + w / 2, y, z]];
};

/** Slim pulls up a pointed roof, side by side, each lifting toward the tip. `tune` may bend the colour, or refuse it. */
export function raise(img, pad, res, { x, y, top, half: wide }, r, { rows = [[0, 4, 0.5], [0.3, 3, 0.42], [0.55, 2, 0.4]], width = 0.4, tune = (c) => c } = {}) {
  const list = [];
  const w = img.width - pad * 2;
  const on = (px, py) => py < 0 || img.data[(Math.min(img.height - 1, py | 0) * img.width + pad + ((((px | 0) % w) + w) % w)) * 4 + 3] > 100;
  const within = (px, py) => on(px, py) || on(px - 2, py) || on(px + 2, py);
  for (const [from, n, reach] of rows)
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, from + r.gauss() * 0.06);
      const b = Math.min(1.03, a + reach * r.range(0.75, 1.3));
      const u = ((i + 0.5) / n) * 2 - 1 + r.gauss() * 0.12;
      const at = (t) => [(x + u * 0.86 * wide(Math.min(1, t))) * res, (y - (y - top) * t) * res];
      const c = see(img, pad, ...at(a + (b - a) * 0.35), 2);
      if (!c) continue;
      const tone = tune(c, u);
      if (!tone) continue;
      let pts = [0, 0.35, 0.7, 1].map((t) => at(a + (b - a) * t));
      if (r() < 0.15) pts = pts.reverse();
      let lw = ((wide(a) * 2 * res) / n) * r.range(1.1, 1.6) * (width / 0.4);
      while (lw > 1.5 && !fits(pts, lw, within)) lw *= 0.86;
      list.push([css(tone), Math.max(1.5, lw), pts]);
      // hairs left standing in the paint
      for (const v of [r.range(10, 26), -r.range(8, 20)]) if (lw > 5 && r() < 0.7) { const o = r.range(-0.3, 0.3) * lw; list.push([css(shade(tone, v)), lw * r.range(0.12, 0.24), pts.map(([px, py], j) => [px + o * (1 - j * 0.28), py]).slice(r() < 0.5 ? 0 : 1)]); }
    }
  return list;
}
/** A lit dial: turned gold, a dark rim, ticks flicked inward, two hands. Tones run from bed to light. */
export function dialed({ x, y, R }, res, r, [bed, body, light, ink]) {
  const at = (a, k) => [(x + Math.cos(a) * R * k) * res, (y + Math.sin(a) * R * k) * res];
  const turn = (k, a, b) => Array.from({ length: 6 }, (_, i) => at(a + ((b - a) * i) / 5, k));
  const q = R * res;
  const list = [];
  for (let i = 0; i < 4; i++) list.push([bed, q * 0.62, turn(0.62, i * 1.6 + r.gauss() * 0.2, i * 1.6 + 2.4)]);
  list.push([body, q * 0.9, [at(2.6, 0.45), at(5.7, 0.55)]]);
  for (const k of [0.3, 0.6, 0.84]) for (let i = 0; i < 4; i++) { const a = i * 1.57 + r.range(0, 1.2); list.push([r.pick([body, body, light]), q * r.range(0.2, 0.36), turn(k, a, a + r.range(1.2, 2.2))]); }
  for (let i = 0; i < 5; i++) { const a = r.range(3, 3.5) + i * 1.257; list.push([ink, q * r.range(0.13, 0.19), turn(1.07, a, a + r.range(1.4, 1.8))]); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * T + r.gauss() * 0.03; list.push([ink, q * (i % 3 ? 0.075 : 0.11), [at(a, 0.93), at(a, i % 3 ? 0.74 : 0.68)]]); }
  list.push([ink, q * 0.14, [at(1.57, 0.14), at(-1.57, 0.4), at(-1.57 + r.gauss() * 0.02, 0.8)]], [ink, q * 0.18, [at(3.14, 0.12), at(0, 0.25), at(r.gauss() * 0.02, 0.58)]]);
  return list;
}

export function kit(M, r) {
  const lit = (p) => (r() < p * 0.5 ? (Array.isArray(M.lit) ? r.pick(M.lit) : M.lit) : M.dark);
  const line = (pts, k, mat) => tube(pts, k, mat, { sides: 5, seg: pts.length * 4 });
  const K = {
    /** Where the pointed roofs, domes and dials stand, for strokes laid by hand. */
    spires: [], domes: [], dials: [],
    lancet(x, y, w, h, z, p = 0.3, frame = true) {
      return group(
        plate3(arch(x, y, w, h), 1, lit(p), { bevel: 0, z: z - 0.5 }),
        frame && line(archLine(x, y, w + 2.4, h + 1.6, z + 1), Math.max(0.9, w * 0.09), M.trim),
        w > 9 && slab(x - 0.8, y - h * 0.82, 1.6, h * 0.82, 2, M.trim, z + 1),
        w > 14 && [ring(x, y - h * 0.7, w * 0.2, 1, M.trim, z + 1.5), slab(x - w / 2, y - h * 0.42, w, 1.5, 2, M.trim, z + 1)],
      );
    },
    sash(x, y, w, h, z, p = 0.3) {
      return group(slab(x - w / 2, y - h, w, h, 1, lit(p), z), slab(x - w / 2 - 1.6, y, w + 3.2, 2, 4, M.trim, z), slab(x - w / 2 - 1, y - h - 2.4, w + 2, 2.4, 4, M.trim, z), slab(x - 0.6, y - h, 1.2, h, 2, M.trim, z), slab(x - w / 2, y - h * 0.52, w, 1.2, 2, M.trim, z));
    },
    finial(x, y, h, z = 0, cross = false) {
      return group(rod([x, y + 3, z], [x, y - h, z], 1.5, M.iron, 0.9), bead(x, y - h * 0.3, h * 0.1 + 0.9, M.trim, z), cross ? [slab(x - h * 0.2, y - h * 0.8, h * 0.4, 1.8, 1.8, M.iron, z)] : bead(x, y - h * 0.7, h * 0.06 + 0.7, M.trim, z));
    },
    pyramid(x, y, w, top, z = 0, { mat = M.roof, seg = 8, crockets = true, flare = 1.14 } = {}) {
      const R = w / 2;
      const h = y - top;
      const n = crockets ? Math.max(3, Math.round(h / 11)) : 0;
      return group(
        flat(lathe(x, [[R * flare, y], [R * 0.93, y - h * 0.07], [0.6, top]], mat, { smooth: false, seg, z })),
        Array.from({ length: n }, (_, i) => {
          const t = 0.1 + (0.84 * i) / n;
          const k = R * 0.93 * (1 - t);
          return [-1, 1].map((s) => bead(x + s * (k + 0.6), y - h * t, Math.max(1.2, 1 + k * 0.045), M.trim, z));
        }),
      );
    },
    pinnacle(x, y, w, h, z = 0) {
      const f = y - h * 0.4;
      return group(slab(x - w / 2, f, w, h * 0.4 + 1, w, M.wall, z), slab(x - w * 0.62, f - 1.6, w * 1.24, 2.4, w * 1.24, M.trim, z), K.pyramid(x, f - 1, w * 0.96, y - h, z, { seg: 4, crockets: h > 24, mat: M.trim }), K.finial(x, y - h + 2, Math.max(5, h * 0.12), z));
    },
    cresting(x0, x1, y, z = 0, h = 7, step = 5) {
      const n = Math.max(1, Math.round((x1 - x0) / step));
      return group(slab(x0, y - 1.6, x1 - x0, 2, 2, M.iron, z), Array.from({ length: n + 1 }, (_, i) => {
        const x = x0 + ((x1 - x0) * i) / n;
        const k = h * (i % 3 === 0 ? 1.3 : 0.8) * r.range(0.8, 1.1);
        return r() < 0.06 ? null : [slab(x - 0.7, y - k, 1.4, k, 1.4, M.iron, z), i % 3 === 0 && bead(x, y - k, 1.5, M.iron, z)];
      }));
    },
    chimney(x, y, w, h, z = 0) {
      const n = Math.max(2, Math.round(w / 6));
      return group(slab(x - w / 2, y - h, w, h + 8, 12, M.wall, z), slab(x - w / 2 - 1.6, y - h * 0.86, w + 3.2, 2, 15, M.trim, z), slab(x - w / 2 - 2.4, y - h - 1.5, w + 4.8, 3.4, 17, M.trim, z), Array.from({ length: n }, (_, i) => {
        const px = x - w / 2 + (w * (i + 0.5)) / n;
        const k = r.range(6, 13);
        return [rod([px, y - h, z], [px, y - h - k, z], 2.2, M.pot, 1.6), rod([px, y - h - k, z], [px, y - h - k - 1.6, z], 2.4, M.pot)];
      }));
    },
    /** Church tower with buttresses, belfry and a crocketed spire. */
    steeple(x, b, w, top, { z = 0, clock = false, p = 0.2 } = {}) {
      const H = b - top;
      const yt = top + H * (clock ? 0.36 : 0.47);
      const stage = (b - yt) / 3;
      K.spires.push({ x, y: yt - 1, top, half: (t) => w * 0.38 * (1 - t) });
      if (clock) K.dials.push({ x, y: yt + stage * 0.55, R: w * 0.3 });
      return group(
        slab(x - w / 2, yt, w, b - yt + 20, w, M.wall, z),
        [0, 1, 2].map((i) => [slab(x - w / 2 - 3, yt + stage * i - 2, w + 6, 4, w + 6, M.trim, z), slab(x - w / 2 - 1.5, yt + stage * i + 3, w + 3, 2, w + 3, M.trim, z)]),
        [-1, 1].map((s) => [0, 1, 2].map((i) => {
          const k = w * (0.1 + i * 0.05);
          return [slab(x + s * (w / 2 + k / 2 - 2) - k / 2, yt + stage * i + stage * 0.24, k, b - yt, w * 0.24 + i * 6, M.wall, z + w / 2), plate3((q) => q.m(x + s * (w / 2 - 2), yt + stage * i + stage * 0.08).l(x + s * (w / 2 + k - 2), yt + stage * i + stage * 0.26).l(x + s * (w / 2 - 2), yt + stage * i + stage * 0.26).l(x + s * (w / 2 - 2), yt + stage * i + stage * 0.08), 8, M.trim, { bevel: 0.6, z: z + w / 2 })];
        })),
        clock
          ? [mesh(new THREE.CylinderGeometry(w * 0.3, w * 0.3, 2, 40).rotateX(Math.PI / 2), M.face, x, yt + stage * 0.55, z + w / 2 + 1), ring(x, yt + stage * 0.55, w * 0.33, w * 0.045, M.gold, z + w / 2 + 2), Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * T; return rod([x + Math.cos(a) * w * 0.21, yt + stage * 0.55 + Math.sin(a) * w * 0.21, z + w / 2 + 3], [x + Math.cos(a) * w * 0.27, yt + stage * 0.55 + Math.sin(a) * w * 0.27, z + w / 2 + 3], 1.3, M.dark); }), slab(x - 1, yt + stage * 0.55 - w * 0.23, 2, w * 0.25, 2, M.dark, z + w / 2 + 3), slab(x - 1, yt + stage * 0.55, w * 0.16, 2, 2, M.dark, z + w / 2 + 3)]
          : [-0.22, 0.22].map((k) => K.lancet(x + w * k, yt + stage * 0.88, w * 0.24, stage * 0.66, z + w / 2 + 0.5, p)),
        [-0.24, 0, 0.24].map((k) => K.lancet(x + w * k, yt + stage * 1.86, w * 0.13, stage * 0.62, z + w / 2 + 0.5, p * 0.8)),
        K.lancet(x, yt + stage * 2.9, w * 0.4, stage * 0.76, z + w / 2 + 0.5, p),
        [0, 1, 2, 3, 4].map((i) => slab(x - w / 2 + (w * (i + 0.15)) / 5, yt - 8, w * 0.13, 7, 5, M.trim, z + w / 2)),
        slab(x - w / 2 - 2, yt - 3, w + 4, 3, w + 3, M.trim, z),
        [-1, 1].map((s) => [K.pinnacle(x + s * w * 0.48, yt, w * 0.17, H * 0.17, z + w * 0.4), K.pinnacle(x + s * w * 0.33, yt, w * 0.1, H * 0.1, z - w * 0.4)]),
        K.pyramid(x, yt - 1, w * 0.8, top, z),
        [0.16, 0.46].map((t, i) => {
          const y = yt - (yt - top) * t;
          const k = w * (0.2 - i * 0.07);
          return [plate3((q) => q.m(x - k / 1.5, y).l(x, y - k * 2.4).l(x + k / 1.5, y).l(x - k / 1.5, y), 3, M.trim, { bevel: 0.6, z: z + w * 0.36 * (1 - t) }), K.lancet(x, y - 1, k * 0.62, k * 1.15, z + w * 0.36 * (1 - t) + 5, p, false)];
        }),
        K.finial(x, top + 3, H * 0.055 + 6, z, true),
      );
    },
    turret(x, b, w, top, { z = 0, p = 0.3 } = {}) {
      const H = b - top;
      const yt = top + H * r.range(0.32, 0.42);
      const R = w / 2;
      const flare = [[0, 1.3], [0.07, 1.05], [0.42, 0.62], [0.8, 0.2], [1, 0]];
      K.spires.push({ x, y: yt, top, half: (t) => { const i = Math.max(1, flare.findIndex((q) => q[0] >= t)); const [[a, p], [b, q]] = [flare[i - 1], flare[i]]; return R * (p + ((q - p) * (t - a)) / (b - a)); } });
      return group(
        lathe(x, [[R, b + 20], [R, yt + 16], [R * 1.16, yt + 8], [R * 1.16, yt]], M.wall, { smooth: false, seg: 28, z }),
        [yt + 16, yt + (b - yt) * 0.42, yt + (b - yt) * 0.72].map((y) => lathe(x, [[R * 1.02, y + 4], [R * 1.1, y + 2], [R * 1.1, y], [R, y - 1]], M.trim, { smooth: false, seg: 28, z })),
        Array.from({ length: 9 }, (_, i) => { const a = ((i + 0.5) / 9) * Math.PI; return slab(x + Math.cos(a) * R * 1.12 - w * 0.05, yt - 5, w * 0.1, 6, w * 0.1, M.trim, z + Math.sin(a) * R * 1.1); }),
        [-0.24, 0.24].map((k) => K.lancet(x + w * k, yt + (b - yt) * 0.36, w * 0.17, (b - yt) * 0.2, z + R * 0.98, p)),
        K.lancet(x, yt + (b - yt) * 0.66, w * 0.2, (b - yt) * 0.17, z + R + 0.8, p),
        lathe(x, [[R * 1.3, yt], [R * 1.05, yt - H * 0.045], [R * 0.62, yt - (yt - top) * 0.42], [R * 0.2, yt - (yt - top) * 0.8], [0.6, top]], M.roof, { smooth: false, seg: 18, z }),
        K.finial(x, top + 3, H * 0.06 + 7, z),
      );
    },
    /** Cathedral flank: bays, flying buttresses, transept with a rose. */
    nave(x, b, w, h, { z = 0, p = 0.35 } = {}) {
      const n = Math.max(4, Math.round(w / 34));
      const [ye, yr] = [b - h * 0.58, b - h];
      const [tw, x0] = [w * 0.2, x - w / 2];
      return group(
        slab(x0, ye, w, h, 40, M.wall, z),
        plate3((q) => q.m(x0 - 4, ye).l(x0 + 10, yr).l(x0 + w - 10, yr).l(x0 + w + 4, ye).l(x0 - 4, ye), 6, M.roof, { bevel: 1, z: z - 4 }),
        slab(x0 - 5, ye - 3, w + 10, 5, 46, M.trim, z), slab(x0, b - h * 0.24, w, 3, 52, M.trim, z),
        K.cresting(x0 + 10, x0 + w - 10, yr, z, 8, 5),
        Array.from({ length: n + 1 }, (_, i) => {
          const bx = x0 + (w * i) / n;
          return [slab(bx - 4, ye + 6, 8, h, 12, M.wall, z + 26), slab(bx - 5, b - h * 0.3, 10, h, 26, M.wall, z + 26), K.pinnacle(bx, ye + 6, 7, h * 0.3, z + 28), line([[bx - 9, b - h * 0.32, z + 34], [bx - 4, ye + 14, z + 28], [bx, ye + 8, z + 22]], 1.8, M.trim), i < n && K.lancet(bx + w / n / 2, b - h * 0.26, (w / n) * 0.5, h * 0.27, z + 20.5, p), i < n && K.lancet(bx + w / n / 2, b, (w / n) * 0.42, h * 0.19, z + 20.5, p)];
        }),
        slab(x - tw / 2, ye - 6, tw, h, 70, M.wall, z),
        plate3((q) => q.m(x - tw / 2 - 5, ye - 4).l(x, yr - h * 0.16).l(x + tw / 2 + 5, ye - 4).l(x - tw / 2 - 5, ye - 4), 8, M.wall, { bevel: 1.4, z: z + 28 }),
        line([[x - tw / 2 - 5, ye - 4, z + 40], [x - tw / 4, (ye + yr - h * 0.16) / 2 - 2, z + 40], [x, yr - h * 0.16, z + 40]], 2.4, M.trim), line([[x + tw / 2 + 5, ye - 4, z + 40], [x + tw / 4, (ye + yr - h * 0.16) / 2 - 2, z + 40], [x, yr - h * 0.16, z + 40]], 2.4, M.trim),
        K.rose(x, ye + tw * 0.34, tw * 0.33, z + 36, p + 0.4),
        [-0.24, 0, 0.24].map((k) => K.lancet(x + tw * k, b - 2, tw * 0.17, h * 0.26, z + 36, p)),
        [-1, 1].map((s) => K.pinnacle(x + s * (tw / 2 + 2), ye - 4, 9, h * 0.42, z + 36)),
        K.finial(x, yr - h * 0.16 + 2, 13, z + 36, true),
      );
    },
    rose(x, y, R, z, p = 0.6) {
      return group(mesh(new THREE.CylinderGeometry(R, R, 1, 40).rotateX(Math.PI / 2), lit(p), x, y, z), ring(x, y, R, R * 0.1, M.trim, z + 1), ring(x, y, R * 0.36, R * 0.07, M.trim, z + 1.5), Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * T;
        return [rod([x + Math.cos(a) * R * 0.36, y + Math.sin(a) * R * 0.36, z + 1], [x + Math.cos(a) * R, y + Math.sin(a) * R, z + 1], Math.max(0.8, R * 0.05), M.trim), ring(x + Math.cos(a + T / 16) * R * 0.72, y + Math.sin(a + T / 16) * R * 0.72, R * 0.2, R * 0.05, M.trim, z + 1)];
      }));
    },
    domed(x, b, w, top, { z = 0, p = 0.3 } = {}) {
      const H = b - top;
      const [R, yb, yd, yl] = [w * 0.31, b - H * 0.33, b - H * 0.55, top + H * 0.17];
      const rise = yd - yl;
      const dome = (t) => R * 0.98 * Math.cos(t * 1.32) ** 0.72;
      K.domes.push({ x, y: yd, rise, half: (t) => Math.max(R * 0.16, dome(t)) });
      return group(
        slab(x - w / 2, yb, w, H, 60, M.wall, z), slab(x - w / 2 - 4, yb - 4, w + 8, 6, 66, M.trim, z),
        Array.from({ length: 9 }, (_, i) => slab(x - w / 2 + (w * (i + 0.2)) / 9, yb - 12, w * 0.02, 9, 4, M.trim, z + 28)), slab(x - w / 2, yb - 13, w, 2, 5, M.trim, z + 28),
        plate3((q) => q.m(x - w * 0.24, yb + 8).l(x, yb - H * 0.09).l(x + w * 0.24, yb + 8).l(x - w * 0.24, yb + 8), 10, M.trim, { bevel: 2, z: z + 36 }),
        Array.from({ length: 6 }, (_, i) => rod([x - w * 0.21 + w * 0.084 * i, b + 6, z + 44], [x - w * 0.21 + w * 0.084 * i, yb + 9, z + 44], w * 0.015, M.trim, w * 0.012)),
        [-0.42, -0.33, 0.33, 0.42].map((k) => [K.lancet(x + w * k, b - 4, w * 0.05, H * 0.17, z + 31, p), K.sash(x + w * k, yb + 18, w * 0.045, 9, z + 31, p)]),
        lathe(x, [[R * 1.08, yb], [R * 1.08, yb - 6], [R * 0.95, yb - 7], [R * 0.95, yd + 5], [R * 1.1, yd + 3], [R * 1.1, yd - 2], [R, yd - 3]], M.wall, { smooth: false, seg: 48, z }),
        Array.from({ length: 13 }, (_, i) => { const a = ((i + 0.5) / 13) * Math.PI; const [cx, cz] = [x + Math.cos(a) * R * 1.03, z + Math.sin(a) * R * 1.03]; return [rod([cx, yb - 6, cz], [cx, yd + 5, cz], w * 0.012, M.trim), i < 12 && slab(x + Math.cos(a + 0.12) * R * 0.97 - w * 0.012, yd + 12, w * 0.024 * Math.max(0.3, Math.sin(a + 0.12)), (yb - yd) * 0.5, 2, lit(p), z + Math.sin(a + 0.12) * R * 0.97)]; }),
        lathe(x, Array.from({ length: 13 }, (_, i) => [Math.max(R * 0.16, dome(i / 12)), yd - (rise * i) / 12]), M.roof, { smooth: false, seg: 48, z }),
        Array.from({ length: 11 }, (_, j) => { const a = ((j + 0.5) / 11) * Math.PI; return line(Array.from({ length: 9 }, (_, i) => { const k = Math.max(R * 0.16, dome(i / 8)) + 0.6; return [x + Math.cos(a) * k, yd - (rise * i) / 8, z + Math.sin(a) * k]; }), 1.3, j > 5 ? M.trim : M.roof); }),
        lathe(x, [[R * 0.26, yl + 3], [R * 0.26, yl], [R * 0.17, yl - 1], [R * 0.17, yl - H * 0.06], [R * 0.24, yl - H * 0.065], [R * 0.2, yl - H * 0.08], [R * 0.05, yl - H * 0.13], [0.5, yl - H * 0.14]], M.trim, { smooth: false, seg: 20, z }),
        K.finial(x, yl - H * 0.13, H * 0.06 + 6, z, true),
        [-1, 1].map((s) => [lathe(x + s * w * 0.41, [[w * 0.055, yb], [w * 0.055, yb - H * 0.12], [w * 0.068, yb - H * 0.125], [w * 0.062, yb - H * 0.15], [w * 0.04, yb - H * 0.19], [w * 0.012, yb - H * 0.22], [0.5, yb - H * 0.25]], M.trim, { smooth: false, seg: 20, z: z + 10 }), K.finial(x + s * w * 0.41, yb - H * 0.24, 9, z + 10), K.lancet(x + s * w * 0.41, yb - H * 0.03, w * 0.035, H * 0.07, z + 10 + w * 0.056, p)]),
      );
    },
    /** One town house; the gable style is drawn by lot. */
    house(x, b, w, h, { z = 0, p = 0.35 } = {}) {
      const g = h + w * r.range(0.45, 0.85);
      const style = r();
      const y = b - h;
      const face = (q) => {
        q.m(x - w / 2, y);
        if (style < 0.3) {
          const n = 5;
          for (let i = 0; i < n; i++) q.l(x - w / 2 + (w / 2) * (i / n), y - ((g - h) * (i + 1)) / n).l(x - w / 2 + (w / 2) * ((i + 0.86) / n), y - ((g - h) * (i + 1)) / n);
          for (let i = n - 1; i >= 0; i--) q.l(x + w / 2 - (w / 2) * ((i + 0.86) / n), y - ((g - h) * (i + 1)) / n).l(x + w / 2 - (w / 2) * (i / n), y - ((g - h) * (i + 1)) / n);
        } else if (style < 0.55) q.c(x - w * 0.5, y - (g - h) * 0.5, x - w * 0.24, y - (g - h) * 0.3, x - w * 0.2, y - (g - h) * 0.75).q(x, y - (g - h) * 1.2, x + w * 0.2, y - (g - h) * 0.75).c(x + w * 0.24, y - (g - h) * 0.3, x + w * 0.5, y - (g - h) * 0.5, x + w / 2, y);
        else q.l(x, b - g).l(x + w / 2, y);
        q.l(x + w / 2, y + 2).l(x - w / 2, y + 2);
      };
      const floors = Math.max(2, Math.round(h / 24));
      const cols = Math.max(2, Math.round(w / 15));
      return group(
        slab(x - w / 2, y, w, h + 20, 30, M.wall, z), plate3(face, 6, M.wall, { bevel: 1.2, z: z + 11 }),
        style >= 0.55 && [-1, 1].map((s) => rod([x + s * (w / 2 + 3), y + 3, z + 18], [x, b - g - 2, z + 18], 1.9, M.trim)),
        K.finial(x, b - g + 1, r.range(6, 13), z + 16),
        K.lancet(x, y - 2, w * 0.18, (g - h) * 0.42, z + 19.5, p),
        Array.from({ length: floors }, (_, f) => [slab(x - w / 2 - 1.5, y + (h * f) / floors - 1, w + 3, 2.4, 34, M.trim, z), Array.from({ length: cols }, (_, c) => (r() < 0.4 ? K.lancet : K.sash)(x - w / 2 + (w * (c + 0.5)) / cols, y + (h * (f + 0.8)) / floors, Math.min(8, (w / cols) * 0.5), (h / floors) * 0.56, z + 16, p))]),
        r() < 0.45 && [slab(x - w * 0.2, y + h * 0.3, w * 0.4, h * 0.36, 14, M.wall, z + 18), K.sash(x - w * 0.09, y + h * 0.6, w * 0.13, h * 0.2, z + 26, p), K.sash(x + w * 0.09, y + h * 0.6, w * 0.13, h * 0.2, z + 26, p), slab(x - w * 0.24, y + h * 0.27, w * 0.48, 3, 18, M.trim, z + 18)],
      );
    },
    /** Long roofed block with dormers, stacks and cresting. */
    block(x0, b, w, h, { z = 0, p = 0.3 } = {}) {
      const [y, rh] = [b - h, r.range(20, 34)];
      const nd = Math.max(2, Math.round(w / 38));
      const cols = Math.max(4, Math.round(w / 15));
      const floors = Math.max(2, Math.round(h / 26));
      return group(
        slab(x0, y, w, h + 20, 30, M.wall, z), slab(x0 - 3, y - 2, w + 6, 4, 36, M.trim, z), slab(x0 - 1.5, y + 4, w + 3, 2, 33, M.trim, z),
        plate3((q) => q.m(x0 - 2, y).l(x0 + 8, y - rh).l(x0 + w - 8, y - rh).l(x0 + w + 2, y).l(x0 - 2, y), 4, M.roof, { bevel: 1, z }),
        K.cresting(x0 + 8, x0 + w - 8, y - rh, z, 6, 4.5),
        Array.from({ length: nd }, (_, i) => {
          const x = x0 + (w * (i + 0.5)) / nd;
          return [slab(x - 6, y - rh * 0.6, 12, rh * 0.6, 12, M.wall, z + 8), plate3((q) => q.m(x - 9, y - rh * 0.55).l(x, y - rh * 1.02).l(x + 9, y - rh * 0.55).l(x - 9, y - rh * 0.55), 10, M.roof, { bevel: 0.8, z: z + 6 }), K.lancet(x, y - 2, 6, rh * 0.45, z + 15, p + 0.1), K.finial(x, y - rh, 6, z + 12)];
        }),
        Array.from({ length: Math.max(1, Math.round(w / 60)) }, () => K.chimney(x0 + r.range(14, w - 14), y - rh * 0.6, r.range(10, 20), rh * r.range(0.9, 1.6), z - 6)),
        Array.from({ length: floors }, (_, f) => [f > 0 && slab(x0, y + (h * f) / floors, w, 2.2, 34, M.trim, z), Array.from({ length: cols }, (_, c) => K.sash(x0 + (w * (c + 0.5)) / cols, y + (h * (f + 0.8)) / floors, 6.4, (h / floors) * 0.5, z + 15.6, p))]),
      );
    },
    /** Iron and glass: a great vault between two lower ones. */
    glasshouse(x, b, w, h, { z = 0 } = {}) {
      const vault = (cx, W, H, y0) => {
        const f = (t) => [cx - (W / 2) * Math.cos(t * Math.PI), y0 - H * Math.sin(t * Math.PI) ** 0.85];
        const N = 24;
        return [
          plate3((q) => { q.m(...f(0)); for (let i = 1; i <= N; i++) q.l(...f(i / N)); q.l(cx + W / 2, b + 9).l(cx - W / 2, b + 9).l(...f(0)); }, 2, M.glass, { bevel: 0, z }),
          [1, 0.72, 0.42, 0.16].map((k) => line(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [cx - ((W * k) / 2) * Math.cos(t * Math.PI), y0 - H * Math.sin(t * Math.PI) ** 0.85, z + 4]; }), k === 1 ? 2.4 : 1.1, M.iron)),
          [0.3, 0.58, 0.82].map((k) => { const a = Math.asin(Math.min(1, k ** (1 / 0.85))) / Math.PI; const [l] = f(a); return slab(l, y0 - H * k, (cx - l) * 2, 1.4, 2, M.iron, z + 4); }),
          Array.from({ length: Math.round(W / 9) + 1 }, (_, i) => slab(cx - W / 2 + (W * i) / Math.round(W / 9) - 0.7, y0, 1.4, b - y0 + 9, 3, M.iron, z + 4)),
          slab(cx - W / 2 - 3, y0 - 2, W + 6, 4, 8, M.iron, z + 3), slab(cx - W / 2, (y0 + b) / 2, W, 1.6, 4, M.iron, z + 4),
          K.cresting(cx - W * 0.2, cx + W * 0.2, y0 - H * 0.97, z + 3, 6, 4),
        ];
      };
      return group(vault(x - w * 0.33, w * 0.34, h * 0.42, b - h * 0.3), vault(x + w * 0.33, w * 0.34, h * 0.42, b - h * 0.3), vault(x, w * 0.42, h * 0.62, b - h * 0.38), K.finial(x, b - h, 18, z));
    },
    stack(x, b, R, top, { z = 0 } = {}) {
      return group(lathe(x, [[R * 1.5, b + 20], [R * 1.4, b - 30], [R * 1.2, b - 32], [R * 0.8, top + 14], [R * 1.1, top + 9], [R * 1.1, top + 3], [R * 0.9, top], [R * 0.6, top]], M.wall, { smooth: false, seg: 24, z }), [0.3, 0.6].map((t) => { const y = top + (b - top) * t; return lathe(x, [[R * (0.8 + 0.4 * t) + 1, y + 3], [R * (0.8 + 0.4 * t) + 1, y]], M.trim, { smooth: false, seg: 24, z }); }));
    },
    /** Suspension bridge with gothic pylons; ends at x0 and x1. */
    bridge(x0, x1, b, top, { z = 0 } = {}) {
      const [L, deck] = [x1 - x0, b - (b - top) * 0.3];
      const [a, c] = [x0 + L * 0.24, x1 - L * 0.24];
      const cable = (p, q, sag) => Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t + sag * 4 * t * (1 - t), z + 8]; });
      const runs = [cable([x0, deck], [a, top + 22], 16), cable([a, top + 22], [c, top + 22], (deck - top) * 0.62), cable([c, top + 22], [x1, deck], 16)];
      return group(
        slab(x0 - 20, deck, L + 40, 7, 20, M.wall, z), slab(x0 - 20, deck + 12, L + 40, 2, 10, M.iron, z), Array.from({ length: Math.round(L / 9) }, (_, i) => rod([x0 + i * 9, deck + 6, z + 5], [x0 + i * 9 + 9, deck + 13, z + 5], 0.9, M.iron)),
        runs.map((q) => [line(q, 2.2, M.iron), q.slice(1, -1).flatMap((p, i, l) => [p, l[i + 1] && [(p[0] + l[i + 1][0]) / 2, (p[1] + l[i + 1][1]) / 2]]).filter(Boolean).map((p) => p[1] < deck && slab(p[0] - 0.6, p[1], 1.2, deck - p[1], 1.2, M.iron, z + 8))]),
        [a, c].map((x) => [slab(x - 17, top + 14, 11, b, 18, M.wall, z), slab(x + 6, top + 14, 11, b, 18, M.wall, z), slab(x - 19, top + 14, 38, 9, 22, M.trim, z), slab(x - 17, deck - 26, 34, 7, 20, M.wall, z), slab(x - 17, deck + 7, 34, 60, 24, M.wall, z), K.pinnacle(x - 13, top + 14, 9, 26, z), K.pinnacle(x + 13, top + 14, 9, 26, z), K.pyramid(x, top + 14, 18, top - 14, z), K.finial(x, top - 12, 10, z)]),
      );
    },
    gasworks(x, b, w, h, { z = 0 } = {}) {
      const n = 9;
      return group([0, 0.36, 0.72].map((t) => slab(x - w / 2, b - h * (1 - t), w, 2.4, 3, M.iron, z)), Array.from({ length: n }, (_, i) => { const k = x - (w / 2) * Math.cos((i / (n - 1)) * Math.PI); return [slab(k - 1.4, b - h, 2.8, h + 10, 3, M.iron, z), bead(k, b - h - 2, 2.4, M.iron, z), i < n - 1 && [0, 0.36].map((t) => { const q = x - (w / 2) * Math.cos(((i + 1) / (n - 1)) * Math.PI); return rod([k, b - h * (1 - t), z], [q, b - h * (0.64 - t), z], 0.8, M.iron); })]; }), lathe(x, [[w * 0.44, b + 10], [w * 0.44, b - h * 0.42], [w * 0.3, b - h * 0.5], [1, b - h * 0.55]], M.wall, { smooth: false, z: z - 60 }));
    },
  };
  return K;
}
export { arch, archLine, box, place };
