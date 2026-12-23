// Shared by railway.js and book.js: horizontal turning, rivets, and the pass
// that roughens a clean render before it is painted.
import { noise2, rng } from "../painter.js";
import { ball, group, place, ring, THREE, tube } from "../studio.js";
import { slim } from "./helpers/pigment.js";
import { fits } from "./helpers/pulls.js";

/** Turned about a horizontal axis at y = cy: profile is [x, radius] pairs. */
export function turned(cy, profile, mat, { z = 0, seg = 64, smooth = false } = {}) {
  let pts = profile.map(([x, r]) => new THREE.Vector2(Math.max(0.01, r), x));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(profile.length * 8).map((p) => new THREE.Vector2(Math.max(0.01, p.x), p.y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, seg), mat.clone());
  m.material.side = THREE.DoubleSide;
  m.castShadow = m.receiveShadow = true;
  m.rotation.z = -Math.PI / 2;
  m.position.set(0, -cy, z);
  return m;
}
/** Hoop around a horizontal barrel. */
export function hoop(x, cy, R, r, mat, z = 0, wide = 1) {
  const m = ring(0, 0, R, r, mat);
  m.position.set(x, -cy, z);
  m.rotation.y = Math.PI / 2;
  m.scale.z = wide;
  return m;
}
export const run = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));
/** Rivets along a polyline, spaced by hand. */
export function rivets(pts, gap, r, mat, z = 0, seed = 5) {
  const rand = rng(seed);
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
    for (let k = 0; k < n; k++) {
      const t = (k + rand.range(-0.1, 0.1)) / n;
      out.push(ball(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, r * rand.range(0.85, 1.15), mat, z));
    }
  }
  return group(out);
}
/** Lining: a thin raised frame with nipped corners. */
export function lining(x, y, w, h, mat, z, r = 1.4, nip = 9) {
  const c = [[x + nip, y], [x + w - nip, y], [x + w - nip, y + nip], [x + w, y + nip], [x + w, y + h - nip], [x + w - nip, y + h - nip], [x + w - nip, y + h], [x + nip, y + h], [x + nip, y + h - nip], [x, y + h - nip], [x, y + nip], [x + nip, y + nip]];
  return group(c.map((p, i) => tube([p, c[(i + 1) % c.length]].map(([a, b]) => [a, b, z]), r, mat, { seg: 2, sides: 8 })));
}
export const at = (o, x, y, z = 0, rx = 0, ry = 0, rz = 0) => place(o, x, y, z, rx, ry, rz);

const blurred = (img, r) => {
  const c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d").putImageData(img, 0, 0);
  const d = new OffscreenCanvas(img.width, img.height);
  const g = d.getContext("2d", { willReadFrequently: true });
  g.filter = `blur(${r}px)`;
  g.drawImage(c, 0, 0);
  return g.getImageData(0, 0, img.width, img.height).data;
};

/**
 * Hand of the painter on a render: outlines wander, lights break up, hollows
 * pick up violet and teal, and seams get a dark drawn line.
 */
export function rough(img, { seed = 4, wander = 2.4, local = 0.5, radius = 12, ink = 0.9, line = 2.2, tint = 0.3, blotch = 16, warm = [200, 140, 50], k: zoom = 1 } = {}) {
  const { width: w, height: h } = img;
  [wander, radius, line] = [wander * zoom, radius * zoom, line * zoom];
  const n = noise2(seed);
  const out = new ImageData(w, h);
  const s = img.data;
  const o = out.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = wander * (n.fbm(x / (120 * zoom), y / (120 * zoom), 2) * 2.4 + n(x / (26 * zoom), y / (26 * zoom)) * 0.6);
      const dy = wander * (n.fbm(x / (120 * zoom) + 40, y / (120 * zoom) - 20, 2) * 2.4 + n(x / (26 * zoom) + 9, y / (26 * zoom) + 5) * 0.6);
      const i = (Math.max(0, Math.min(h - 1, Math.round(y + dy))) * w + Math.max(0, Math.min(w - 1, Math.round(x + dx)))) * 4;
      const j = (y * w + x) * 4;
      o[j] = s[i];
      o[j + 1] = s[i + 1];
      o[j + 2] = s[i + 2];
      o[j + 3] = s[i + 3];
    }
  const [big, small, mid] = [blurred(out, radius), blurred(out, line * 0.45), blurred(out, line)];
  const lum = (d, i) => 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (!o[i + 3]) continue;
      const l0 = lum(o, i);
      const up = (l0 - lum(big, i)) * local * (big[i + 3] / 255);
      const seam = Math.min(0, lum(small, i) - lum(mid, i)) * ink * 2.4 * (mid[i + 3] > 250 ? 1 : 0.4);
      const scum = (n.fbm(x / (44 * zoom), y / (15 * zoom), 4) + n.fbm(x / (130 * zoom) - 7, y / (90 * zoom) + 3, 3)) * blotch * (0.4 + l0 / 160);
      const add = up + seam + scum;
      const hue = n.fbm(x / (70 * zoom) + 12, y / (44 * zoom), 3);
      const k = Math.min(0.55, Math.abs(hue) * tint * 2.4);
      const to = hue > 0 ? [106, 85, 168] : hue > -0.22 ? [47, 127, 151] : warm;
      const tl = 0.3 * to[0] + 0.59 * to[1] + 0.11 * to[2];
      for (let c = 0; c < 3; c++) {
        const v = o[i + c] + add;
        o[i + c] = v + (to[c] + (l0 - tl) * 0.85 - v) * k;
      }
    }
  return out;
}

/** Resample a study to a new size. */
export function resize(img, w, h) {
  const c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d").putImageData(img, 0, 0);
  const d = new OffscreenCanvas(w, h);
  const g = d.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(c, 0, 0, w, h);
  return g.getImageData(0, 0, w, h);
}
/** Draw over a study in plate units without growing its silhouette. `gilt` leaves the warm metal clean. */
export function glaze(img, res, draw, { gilt = false } = {}) {
  const c = new OffscreenCanvas(img.width, img.height);
  const g = c.getContext("2d", { willReadFrequently: true });
  g.putImageData(img, 0, 0);
  g.save();
  g.scale(res, res);
  g.lineCap = g.lineJoin = "round";
  draw(g);
  g.restore();
  const out = g.getImageData(0, 0, img.width, img.height);
  for (let i = 3; i < out.data.length; i += 4) {
    out.data[i] = img.data[i];
    const [a, b, c] = [img.data[i - 3], img.data[i - 2], img.data[i - 1]];
    if (gilt && (a - c > 26 || a + b + c > 560)) for (let j = 1; j < 4; j++) out.data[i - j] = img.data[i - j];
  }
  return out;
}
/** Dry brush: broken hairs of colour dragged along `path` (a polyline), `wide` across. */
export function dry(g, r, path, wide, n, tones, { alpha = [0.15, 0.6], w = [0.5, 2.2], len = [0.08, 0.4] } = {}) {
  const at = (t, o) => {
    const f = Math.max(0, Math.min(0.9999, t)) * (path.length - 1);
    const i = Math.floor(f);
    const [a, b] = [path[i], path[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] + (b[0] - a[0]) * (f - i) - ((b[1] - a[1]) / l) * o, a[1] + (b[1] - a[1]) * (f - i) + ((b[0] - a[0]) / l) * o];
  };
  for (let k = 0; k < n; k++) {
    const o = r.gauss() * wide * 0.5;
    const t0 = r.range(-0.05, 0.95);
    const t1 = t0 + r.range(...len);
    g.strokeStyle = r.pick(tones);
    g.globalAlpha = r.range(...alpha) * (1 - Math.min(0.7, Math.abs(o) / wide));
    g.lineWidth = r.range(...w);
    g.beginPath();
    for (let j = 0; j <= 6; j++) {
      const p = at(t0 + ((t1 - t0) * j) / 6, o + r.range(-0.4, 0.4));
      if (j) g.lineTo(...p);
      else g.moveTo(...p);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** Pulls [tone, width, points] in study pixels less `pad`, cut short or slimmed where a tail would leave the form. */
export function kept(img, list, pad = 0, spill = 1.5) {
  const { width: w, height: h, data } = img;
  const on = (x, y) => y >= 0 && y < h && x + pad >= 0 && x + pad < w && data[((y | 0) * w + ((x + pad) | 0)) * 4 + 3] > 110;
  const near = (x, y) => on(x, y) || on(x - spill, y) || on(x + spill, y) || on(x, y - spill) || on(x, y + spill);
  return list.flatMap(([tone, width, pts, ...rest]) => {
    let [line, lw] = [pts, width];
    for (let k = 0; !fits(line, lw, near); k++) {
      if (k > 5) return [];
      const [a, b] = [line.at(-2), line.at(-1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (k % 2) lw *= 0.8;
      else if (line.length > 2 && l < 8) line = line.slice(0, -1);
      else line = [...line.slice(0, -1), [a[0] + (b[0] - a[0]) * 0.72, a[1] + (b[1] - a[1]) * 0.72]];
    }
    return [[tone, lw, line, ...rest]];
  });
}

const straighten = (p, tol) => {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) || 1;
  let [far, at] = [0, 0];
  for (let i = 1; i < p.length - 1; i++) {
    const d = Math.abs((p[i][0] - a[0]) * dy - (p[i][1] - a[1]) * dx) / l;
    if (d > far) [far, at] = [d, i];
  }
  return far <= tol ? [a, b] : [...straighten(p.slice(0, at + 1), tol).slice(0, -1), ...straighten(p.slice(at), tol)];
};
/**
 * Same bristles, fewer bytes: drop points on straight runs and chain neighbours with relative moves.
 * Brushed coats only lose points: their strokes have an order and a direction.
 */
export function pack(body, tol = 0.75) {
  if (body.startsWith("<g data-brush")) return slim(body, tol);
  // same colour laid within a few strokes of itself becomes one path
  const seen = new Map();
  const paths = [];
  for (const [, stroke, wide, d] of body.matchAll(/<path stroke="([^"]+)" stroke-width="([^"]+)" d="([^"]*)"\/>/g)) {
    const key = `${stroke}|${wide}`;
    const last = seen.get(key);
    if (last && paths.length - last.at < 260 && last.d.length < 1500) last.d += d;
    else {
      const p = { stroke, wide, d, at: paths.length };
      paths.push(p);
      seen.set(key, p);
    }
  }
  const joined = `${body.match(/^<g[^>]*>/)[0]}${paths.map((p) => `<path stroke="${p.stroke}" stroke-width="${p.wide}" d="${p.d}"/>`).join("")}</g>`;
  return joined.replace(/#([0-9a-f])\1([0-9a-f])\2([0-9a-f])\3/g, "#$1$2$3").replace(/ d="([^"]*)"/g, (all, d) => {
    if (d.includes("h0")) return all;
    const left = d.split("M").slice(1).map((s) => {
      const v = s.match(/-?\d+/g).map(Number);
      const p = [[v[0], v[1]]];
      for (let i = 2; i < v.length; i += 2) p.push([p[p.length - 1][0] + v[i], p[p.length - 1][1] + v[i + 1]]);
      return straighten(p, tol);
    });
    let [x, y, out] = [0, 0, ""];
    while (left.length) {
      let [best, k, flip] = [1e9, 0, false];
      left.forEach((p, i) => {
        const [a, b] = [Math.hypot(p[0][0] - x, p[0][1] - y), Math.hypot(p[p.length - 1][0] - x, p[p.length - 1][1] - y)];
        if (Math.min(a, b) < best) [best, k, flip] = [Math.min(a, b), i, b < a];
      });
      const [p] = left.splice(k, 1);
      if (flip) p.reverse();
      p.forEach(([u, v], i) => {
        const [a, b] = [u - x, v - y];
        out += `${i ? (a < 0 ? "" : " ") : "m"}${a}${b < 0 ? "" : " "}${b}`;
        [x, y] = [u, v];
      });
    }
    return ` d="${out}"`;
  });
}
