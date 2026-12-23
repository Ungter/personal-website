import { ACCENT, plate, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { THREE, ball, box, expose, grade, group, lathe, material, place, ring, spiral, surface, tube, volute } from "../studio.js";
import { easel, edges, silhouette } from "./helpers/pulls.js";

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));

export const silver = Object.assign(material("silver"), { userData: { id: [1, 0] } });
export const gold = Object.assign(material("gold"), { userData: { id: [0, 1] } });

// ── relief: ornament carved into a height field, then into the geometry ───
/** draw() works in pixels; x wraps. Returns a sampler (u, v) → height. */
export function relief(W, H, draw) {
  const d = new Float32Array(W * H);
  const each = (x, y, r, f) => {
    for (let j = Math.max(0, Math.ceil(y - r)); j <= Math.min(H - 1, y + r); j++)
      for (let i = Math.ceil(x - r); i <= x + r; i++) {
        const q = 1 - ((i - x) ** 2 + (j - y) ** 2) / (r * r);
        if (q > 0) f(j * W + (((i % W) + W) % W), q);
      }
  };
  const api = {
    dab: (x, y, r, k = 1) => each(x, y, r, (i, q) => { d[i] = Math.max(d[i], k * Math.sqrt(q)); }),
    cut: (x, y, r, k = 0.5) => each(x, y, r, (i, q) => { d[i] = Math.min(d[i], d[i] * (1 - q) - k * q); }),
    run(pts, rf, k = 1, tool = "dab") {
      const c = new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(p[0], p[1])));
      const n = Math.max(4, Math.ceil(c.getLength() / 1.1));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const p = c.getPointAt(t);
        const r = typeof rf === "function" ? rf(t) : rf;
        api[tool](p.x, p.y, Math.max(1.05, r), k * (tool === "dab" ? 0.55 + 0.45 * Math.sqrt(r / (typeof rf === "function" ? Math.max(rf(0), rf(0.5)) : rf)) : 1));
      }
    },
    scroll: (x, y, r, a0, turns, dir, w, k = 1) => {
      const pts = spiral(x, y, r, r * 0.2, a0, turns, dir, 26);
      api.run(pts, (t) => w * (1 - 0.5 * t), k);
      const e = pts[pts.length - 1];
      api.dab(e[0], e[1], w * 1.35, k * 1.15);
    },
    leaf(x, y, a, len, wid, k = 1, bend = 0.3) {
      const at = (t) => { const b = a + bend * t; return [x + Math.cos(b) * len * t, y + Math.sin(b) * len * t]; };
      for (const s of [-1, 1])
        for (const [t, l] of [[0.12, 0.62], [0.34, 0.8], [0.56, 0.66], [0.76, 0.42]]) {
          const p = at(t);
          const b = a + bend * t + s * (0.95 - 0.4 * t);
          const L = wid * l;
          api.run([p, [p[0] + Math.cos(b) * L * 0.6, p[1] + Math.sin(b) * L * 0.6], [p[0] + Math.cos(b - s * 0.35) * L, p[1] + Math.sin(b - s * 0.35) * L]], (q) => wid * (0.2 - 0.12 * q), k * 0.8);
        }
      api.run([at(0), at(0.5), at(1)], (q) => wid * (0.17 - 0.12 * q), k);
      api.run([at(0.05), at(0.45), at(0.85)], Math.max(1.1, wid * 0.045), 0.1, "cut");
    },
    /** Running vine of alternating scrolls with leaves in the gaps. */
    vine(n, y = H / 2, A = H * 0.34, seed = 5) {
      const r = rng(seed);
      const g = W / n;
      for (let i = 0; i < n; i++) {
        const s = i % 2 ? 1 : -1;
        const x = (i + 0.5) * g + r.range(-0.05, 0.05) * g;
        const R = Math.min(A, g * 0.36) * r.range(0.9, 1.06);
        api.run([[x - g * 0.62, y - s * A * 0.8], [x - g * 0.3, y - s * A * 0.2], [x - R, y + s * R * 0.2], [x, y + s * R], [x + g * 0.4, y + s * A * 0.85]], (t) => A * (0.1 + 0.07 * Math.sin(t * Math.PI)), 0.8);
        api.scroll(x, y, R, s > 0 ? 2.6 : -2.6, 1.35, s > 0 ? -1 : 1, A * 0.15, 0.95);
        api.leaf(x + g * 0.18, y + s * A * 0.75, -s * 0.5, g * 0.46, A * 0.75, 1, -s * 0.6);
        api.leaf(x - g * 0.12, y - s * A * 0.5, -s * 1.9, A * 0.6, A * 0.5, 0.8, s * 0.7);
        api.dab(x + g * 0.42, y - s * A * 0.55, A * 0.13, 0.9);
      }
    },
  };
  draw(api, W, H);
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * W;
    const y = clamp(v) * (H - 1);
    const [i, j] = [Math.floor(x) % W, Math.min(H - 2, Math.floor(y))];
    const [a, b] = [x - Math.floor(x), y - j];
    const k = (i + 1) % W;
    return (d[j * W + i] * (1 - a) + d[j * W + k] * a) * (1 - b) + (d[(j + 1) * W + i] * (1 - a) + d[(j + 1) * W + k] * a) * b;
  };
}

/** Arc-length walk down a profile: t → [x, y, normal x, normal y]. */
function track(profile, smooth) {
  let pts = profile;
  if (smooth) pts = new THREE.SplineCurve(profile.map((p) => new THREE.Vector2(...p))).getPoints(profile.length * 10).map((p) => [p.x, p.y]);
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = at[at.length - 1];
  return (t) => {
    const s = clamp(t) * L;
    let i = 1;
    while (i < pts.length - 1 && at[i] < s) i++;
    const [a, b] = [pts[i - 1], pts[i]];
    const l = at[i] - at[i - 1] || 1;
    const k = (s - at[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
}
/** Turned work with ornament raised out of it. Profile: [radius, y]. */
export function chased(cx, profile, mat, rel, { amp = 4, smooth = true, nu = 420, nv = 70, a0 = -0.25, a1 = Math.PI + 0.25, z = 0, turn = 0 } = {}) {
  const tr = track(profile, smooth);
  return surface((u, v) => {
    const [r, y, nr, ny] = tr(v);
    const a = a0 + (a1 - a0) * u;
    const h = amp * rel(a / TAU + turn, v);
    return [cx + Math.cos(a) * Math.max(0.05, r + nr * h), y + ny * h, z + Math.sin(a) * Math.max(0.05, r + nr * h)];
  }, nu, nv, mat);
}
/** The same facing the viewer. Profile: [radius, height], centre outward. */
export function chasedRing(cx, cy, profile, mat, rel, { amp = 4, smooth = true, nu = 720, nv = 40, z = 0 } = {}) {
  const tr = track(profile, smooth);
  return surface((u, v) => {
    const [r, y, nr, ny] = tr(v);
    const a = u * TAU;
    const h = amp * rel(u, v);
    return [cx + Math.cos(a) * (r - nr * h), cy + Math.sin(a) * (r - nr * h), z + y - ny * h];
  }, nu, nv, mat);
}
/** Oblique view from a little above: discs open into ellipses, x and the axis stay put. */
export const fromAbove = (k, ...kids) => {
  const g = group(...kids);
  g.matrixAutoUpdate = false;
  g.matrix.set(1, 0, 0, 0, 0, 1, -k, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  return g;
};
export const beads = (n, f, r, mat, seed = 3) => { const q = rng(seed); return many(n, (i) => { const [x, y, z = 0] = f((i + q.range(-0.08, 0.08)) / n); return ball(x, y, r * q.range(0.84, 1.12), mat, z); }); };

// ── burnishing: hard irregular lights, inked hollows, ochre underneath ────
const film = (v) => 255 * Math.min(1, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)) ** (1 / 2.2);
const unfilm = Array.from({ length: 256 }, (_, b) => { let [lo, hi] = [0, 1.4]; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (film(m) < b) lo = m; else hi = m; } return lo; });
function survey(model, w, h, mode, res) {
  const kept = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    kept.push([o, o.material]);
    const id = o.material.userData.id ?? [0, 0];
    o.material = new THREE.ShaderMaterial({
      side: o.material.side,
      uniforms: { id: { value: new THREE.Vector2(...id) } },
      vertexShader: "varying vec3 n; varying float z; void main(){ n=normalMatrix*normal; vec4 p=modelMatrix*vec4(position,1.); z=p.z; gl_Position=projectionMatrix*viewMatrix*p; }",
      fragmentShader: mode === "normal" ? "varying vec3 n; varying float z; void main(){ vec3 m=normalize(n)*(gl_FrontFacing?1.:-1.); gl_FragColor=vec4(m*.5+.5,1.); }" : "uniform vec2 id; varying vec3 n; varying float z; void main(){ gl_FragColor=vec4(id,clamp(z/700.+.5,0.,1.),1.); }",
    });
  });
  const img = expose(model, w, h, { passes: 1, res }).data;
  kept.forEach(([o, m]) => { o.material = m; });
  return img;
}
const SILVER = ramp([[0, "#05071a"], [0.16, "#12163a"], [0.32, "#373c5c"], [0.5, "#7b8098"], [0.66, "#bdbec6"], [0.8, "#ebe6da"], [1, "#fffdf4"]]);
const GOLD = ramp([[0, "#080818"], [0.16, "#1f1830"], [0.34, "#5c4030"], [0.52, "#ad8038"], [0.68, "#d9b566"], [0.83, "#f3e4b8"], [1, "#fffaea"]]);
const BOUNCE = ramp([[0, "#241428"], [0.3, "#7c4a1f"], [0.55, "#cf962f"], [0.8, "#f0cf72"], [1, "#fff3c8"]]);
function box3(a, w, h, r) {
  const pass = (s, n, m, sn, sm) => { const o = new Float32Array(s.length); for (let j = 0; j < m; j++) { let c = 0; for (let i = -r; i <= r; i++) c += s[j * sm + clamp(i, 0, n - 1) * sn]; for (let i = 0; i < n; i++) { o[j * sm + i * sn] = c / (2 * r + 1); c += s[j * sm + Math.min(n - 1, i + r + 1) * sn] - s[j * sm + Math.max(0, i - r) * sn]; } } return o; };
  return pass(pass(a, w, h, 1, w), h, w, w, 1);
}
/** Light the model, then restate every metal passage the way a painter would. */
export function burnish(model, W, H, { res = 1.7, seed = 4, lift = 0, bounce = 1, ...light } = {}) {
  const lit = expose(model, W, H, { res, ...light });
  const raw = new Uint8ClampedArray(lit.data);
  const out = grade(lit, { gold: 0.9 });
  const N = survey(model, W, H, "normal", res);
  const I = survey(model, W, H, "id", res);
  const { width: w, height: h } = out;
  const n = noise2(seed);
  const [X, Y, Z, D] = [0, 1, 2, 3].map(() => new Float32Array(w * h));
  for (let i = 0; i < w * h; i++) {
    const on = N[i * 4 + 3] > 8;
    X[i] = on ? unfilm[N[i * 4]] * 2 - 1 : 0;
    Y[i] = on ? unfilm[N[i * 4 + 1]] * 2 - 1 : 0;
    Z[i] = on ? unfilm[N[i * 4 + 2]] * 2 - 1 : 0;
    D[i] = on ? (unfilm[I[i * 4 + 2]] - 0.5) * 700 : -200;
  }
  const near = box3(D, w, h, 4);
  // big light and dark first: a wide average of the lit study steers whole forms
  const cover = new Float32Array(w * h);
  const mass = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { cover[i] = raw[i * 4 + 3] / 255; mass[i] = (cover[i] * (0.3 * raw[i * 4] + 0.59 * raw[i * 4 + 1] + 0.11 * raw[i * 4 + 2])) / 255; }
  const wide = Math.round(7 * res);
  const [cw, mw] = [box3(box3(cover, w, h, wide), w, h, wide), box3(box3(mass, w, h, wide), w, h, wide)];
  const [xs, ys] = [box3(X, w, h, 1), box3(Y, w, h, 1)];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const p = i * 4;
      if (!out.data[p + 3]) continue;
      const [s, g] = [unfilm[I[p]], unfilm[I[p + 1]]];
      const k = clamp(s + g);
      if (k < 0.02) continue;
      const [e, f, a, b] = [Math.min(w - 1, x + 2), Math.max(0, x - 2), Math.min(h - 1, y + 2), Math.max(0, y - 2)];
      const curve = xs[y * w + e] - xs[y * w + f] - (ys[a * w + x] - ys[b * w + x]);
      const wob = n.fbm(x / 62, y / 62, 4);
      const nx = X[i] + wob * 0.34;
      const ny = Y[i] + n.fbm(x / 48 + 40, y / 48, 4) * 0.34;
      const l = (0.3 * raw[p] + 0.59 * raw[p + 1] + 0.11 * raw[p + 2]) / 255;
      const key = nx * -0.5 + ny * 0.58 + Z[i] * 0.66;
      const form = mw[i] / Math.max(0.02, cw[i]);
      let t = 0.08 + 0.46 * step(0.05, 0.8, l) + 0.42 * step(0.42, 0.88, key) + 0.7 * (form - 0.44);
      t += 0.26 * Math.exp(-(((nx - 0.56) / 0.13) ** 2)) - 0.26 * Math.exp(-(((ny + 0.12) / 0.13) ** 2)) * step(0.15, 0.6, Math.hypot(X[i], Y[i]));
      t += clamp(curve * 0.5, -0.5, 0.42) + n(x / 9, y / 9) * 0.06 + wob * 0.12;
      t -= clamp((near[i] - D[i]) / 26, 0, 0.5) + 0.3 * (1 - step(0.02, 0.2, l));
      t = clamp(0.5 + (t - 0.5) * 1.16 + lift);
      t = clamp(t + 0.16 * step(0.3, 0.8, -ny));
      const under = bounce * step(0.12, 0.62, -ny - nx * 0.12 + wob * 0.5) * step(0.02, 0.22, l + 0.06);
      const [cs, cg, cb] = [SILVER(t), GOLD(t), BOUNCE(clamp(t * 0.85 + 0.2))];
      for (let c = 0; c < 3; c++) {
        const m = (cs[c] * s + cg[c] * g) / (s + g);
        out.data[p + c] = out.data[p + c] * (1 - k) + (m + (cb[c] - m) * under * 0.74) * k;
      }
    }
  return out;
}

/** Strokes of one paint and one brush become one path where nothing lies between them: same picture, quicker to draw. */
function gather(svg) {
  const list = [];
  for (const [, tone, width, d] of svg.matchAll(/<path stroke="([^"]+)" stroke-width="([^"]+)" d="([^"]+)"\/>/g)) {
    const n = d.match(/-?[\d.]+/g).map(Number);
    let w = Number(width) < 3 ? Number(width) : Math.round(width);
    let [x, y, x0, y0, x1, y1] = [n[0], n[1], n[0], n[1], n[0], n[1]];
    for (let i = 2; i + 1 < n.length; i += 2) { x += n[i]; y += n[i + 1]; [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)]; }
    // a stroke the form cut short is made slimmer too
    if (w > 2) w = Math.max(1.5, Math.min(w, Math.round((x1 - x0 + y1 - y0) * 0.9) / 2));
    const b = [x0 - w, y0 - w, x1 + w, y1 + w];
    let home = null;
    for (let i = list.length - 1; i >= Math.max(0, list.length - 260); i--) {
      if (list[i].tone === tone && list[i].w === w && list[i].d.length < 24) { home = list[i]; break; }
      if (list[i].boxes.some((o) => o[0] < b[2] && o[2] > b[0] && o[1] < b[3] && o[3] > b[1])) break;
    }
    if (home) { home.d.push(d); home.boxes.push(b); } else list.push({ tone, w, d: [d], boxes: [b] });
  }
  return `<g data-brush="1" fill="none">${list.map((e) => `<path stroke="${e.tone}" stroke-width="${e.w}" d="${e.d.join("")}"/>`).join("")}</g>`;
}
/** The brush keeps a hair's breadth off the outline, which leaves an inked edge showing round every form. */
function shy(img) {
  const { width: w, height: h, data } = img;
  const a = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) a[i] = data[i * 4 + 3] / 255;
  const soft = box3(a, w, h, 2);
  const out = new ImageData(data.slice(), w, h);
  for (let i = 0; i < a.length; i++) if (soft[i] < 0.72) out.data[i * 4 + 3] = 0;
  return out;
}
/** A few loose hairs of light and ink over the paint: polish marks and scratches. */
function scratches({ r, on, work }, n) {
  for (let i = 0; i < n; ) {
    const pts = [[r() * 2400, r() * 2400]];
    if (!on(...pts[0])) { i += 0.05; continue; }
    let a = r.range(-0.9, 0.5);
    for (let s = 0; s < 3; s++) { a += r.gauss() * 0.3; const [x, y] = pts[s]; pts.push([x + Math.cos(a) * r.range(3, 10), y + Math.sin(a) * r.range(2, 8)]); }
    if (pts.every(([x, y], s) => on(x, y) && (!s || on((x + pts[s - 1][0]) / 2, (y + pts[s - 1][1]) / 2)))) work.lay(pts, r.pick(["#d9d6d2", "#0f1433", "#c6a24a"]), r.pick([1, 1.5, 2]));
    i++;
  }
}

function thin(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const L = Math.hypot(dx, dy);
  let [far, at] = [0, 0];
  for (let i = 1; i < pts.length - 1; i++) {
    const d = L ? Math.abs((pts[i][0] - a[0]) * dy - (pts[i][1] - a[1]) * dx) / L : Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  return far <= tol ? [a, b] : [...thin(pts.slice(0, at + 1), tol).slice(0, -1), ...thin(pts.slice(at), tol)];
}
const trail = (pts) => {
  let [px, py] = pts[0];
  let d = "M" + px + " " + py;
  pts.slice(1).forEach(([x, y], i) => { d += (i ? (x - px < 0 ? "" : " ") : "l") + (x - px) + (y - py < 0 ? "" : " ") + (y - py); [px, py] = [x, y]; });
  return d;
};
/** Dark cut-out behind the paint: closes thin parts and leaves an inked contour. */
function contour(img) {
  const { width: w, height: h, data } = img;
  const a = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) a[i] = data[i * 4 + 3] / 255;
  const soft = box3(a, w, h, 1);
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && soft[y * w + x] > 0.3;
  const next = new Map();
  const edge = (x, y, u, v) => { const k = y * (w + 1) + x; if (!next.has(k)) next.set(k, []); next.get(k).push([u, v]); };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      if (!on(x, y - 1)) edge(x, y, x + 1, y);
      if (!on(x + 1, y)) edge(x + 1, y, x + 1, y + 1);
      if (!on(x, y + 1)) edge(x + 1, y + 1, x, y + 1);
      if (!on(x - 1, y)) edge(x, y + 1, x, y);
    }
  let d = "";
  for (const [k, list] of next)
    while (list.length) {
      const loop = [[k % (w + 1), Math.floor(k / (w + 1))]];
      let p = list.pop();
      while (p) { loop.push(p); p = next.get(p[1] * (w + 1) + p[0])?.pop(); }
      if (loop.length < 12) continue;
      // half way along each pixel's side the stairs of a slanting edge fall into line
      for (let i = 0; i < loop.length - 1; i++) loop[i] = [(loop[i][0] + loop[i + 1][0]) / 2, (loop[i][1] + loop[i + 1][1]) / 2];
      loop[loop.length - 1] = loop[0];
      const half = loop.length >> 1;
      d += trail([...thin(loop.slice(0, half + 1), 0.8), ...thin(loop.slice(half), 0.8).slice(1)]) + "z";
    }
  return "<path fill=\"#0b0f2c\" fill-rule=\"evenodd\" d=\"" + d + "\"/>";
}

/** How the light lies on the form: which way each passage runs, and at one size, where it crests (+) or sinks (-). */
function read(img, s, bend = () => null) {
  const { width: w, height: h, data } = img;
  const [m, a] = [new Float32Array(w * h), new Float32Array(w * h)];
  for (let i = 0, p = 0; i < w * h; i++, p += 4) { a[i] = data[p + 3] / 255; m[i] = a[i] * (0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]); }
  const soft = (v) => box3(box3(v, w, h, s), w, h, s);
  const [L, A] = [soft(m), soft(a)];
  for (let i = 0; i < L.length; i++) L[i] /= Math.max(0.02, A[i]);
  const [crest, way, C, S] = [0, 1, 2, 3].map(() => new Float32Array(w * h));
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (a[i] < 0.5) continue;
      const [xx, yy, xy] = [L[i + 1] + L[i - 1] - 2 * L[i], L[i + w] + L[i - w] - 2 * L[i], (L[i + w + 1] + L[i - w - 1] - L[i - w + 1] - L[i + w - 1]) / 4];
      const [mean, root] = [(xx + yy) / 2, Math.hypot((xx - yy) / 2, xy)];
      const turn = 0.5 * Math.atan2(2 * xy, xx - yy);
      const up = root > mean;
      // weighed against the tone it lies in: a glint in shadow counts for as much as one in the light
      crest[i] = ((up ? root - mean : -mean - root) * s * s * 130) / (L[i] + 45);
      way[i] = up ? turn : turn + Math.PI / 2;
      const [gx, gy] = [L[i + 1] - L[i - 1], L[i + w] - L[i - w]];
      C[i] = gy * gy - gx * gx;
      S[i] = -2 * gx * gy;
    }
  const [e, f] = [soft(C), soft(S)];
  return { w, h, crest, way, flow(x, y) { const i = (y | 0) * w + (x | 0); const a = bend(x, y); return 0.5 * Math.atan2(f[i] + (a === null ? 0 : 160 * Math.sin(2 * a)), e[i] + (a === null ? 0 : 160 * Math.cos(2 * a))); } };
}
/** Lines along the crests (sign 1) or the hollows (-1), strongest first, never two in one groove. */
function creases({ w, h, crest, way }, sign, least, apart) {
  const at = (x, y) => (y | 0) * w + (x | 0);
  const v = (x, y) => (x < 2 || y < 2 || x >= w - 2 || y >= h - 2 ? 0 : sign * crest[at(x, y)]);
  const seeds = [];
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const q = v(x, y);
      if (q < least) continue;
      const [nx, ny] = [-Math.sin(way[at(x, y)]) * 1.4, Math.cos(way[at(x, y)]) * 1.4];
      if (q >= v(x + nx + 0.5, y + ny + 0.5) && q >= v(x - nx + 0.5, y - ny + 0.5)) seeds.push([q, x + 0.5, y + 0.5]);
    }
  const taken = new Uint8Array(w * h);
  const lines = [];
  for (const [q, sx, sy] of seeds.sort((m, n) => n[0] - m[0])) {
    if (taken[at(sx, sy)]) continue;
    const arms = [1, -1].map((dir) => {
      const arm = [];
      let [x, y, a] = [sx, sy, way[at(sx, sy)] + (dir < 0 ? Math.PI : 0)];
      for (let k = 0; k < 200; k++) {
        x += Math.cos(a) * 2;
        y += Math.sin(a) * 2;
        const [nx, ny] = [-Math.sin(a), Math.cos(a)];
        const o = [-1, 0, 1].reduce((m, n) => (v(x + nx * n, y + ny * n) > v(x + nx * m, y + ny * m) ? n : m), 0) * 0.7;
        x += nx * o;
        y += ny * o;
        if (v(x, y) < least * 0.4 || taken[at(x, y)]) break;
        let b = way[at(x, y)];
        if (Math.cos(b - a) < 0) b += Math.PI;
        if (Math.cos(b - a) < 0.55) break;
        a += Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.7;
        arm.push([x, y]);
      }
      return arm;
    });
    const line = [...arms[1].reverse(), [sx, sy], ...arms[0]];
    for (const [x, y] of line) for (let j = -apart; j <= apart; j++) for (let i = -apart; i <= apart; i++) if (i * i + j * j <= apart * apart) taken[at(clamp(x + i, 0, w - 1), clamp(y + j, 0, h - 1))] = 1;
    lines.push([q, line]);
  }
  return lines;
}

/**
 * Chased metal by hand. Broad pulls block in the mass along the form; then each
 * hollow is drawn in dark and each crest in thick light, pressed where the
 * ornament springs and lifted down its length. `k` is the size of the brushes.
 */
export const finish = (w, h, img, { extra = "", under = "", bed = "", marks = 16, k = 1, fine = 1, seed = 7, flow, detail = () => 1 } = {}) => {
  const hand = easel(shy(img), { seed, quant: 17, accents: ACCENT.metal, accentRate: 0.14, accentMix: 0.4, punch: 0.2, slack: 0.5 });
  const { r, on } = hand;
  const forms = [2, 1, 6].map((s) => read(img, Math.max(1, Math.round(s * k)), flow));
  const block = (form, { w: wide, len, gap, tol, ...how }) => {
    const size = wide * k;
    const starts = [];
    for (let y = 0; y < img.height; y += size * gap) for (let x = 0; x < img.width; x += size * gap) { const p = [x + r() * size * gap, y + r() * size * gap]; if (on(...p)) starts.push([r(), ...p]); }
    for (const [, sx, sy] of starts.sort((a, b) => a[0] - b[0])) {
      const pts = [[sx, sy]];
      let [x, y, a] = [sx, sy, form.flow(sx, sy) + (r() < 0.3 ? Math.PI : 0)];
      for (let i = Math.round(r.range(...len)); i > 0; i--) {
        x += Math.cos(a) * size * 0.6;
        y += Math.sin(a) * size * 0.6;
        if (!on(x, y)) break;
        pts.push([x, y]);
        let b = form.flow(x, y);
        if (Math.cos(b - a) < 0) b += Math.PI;
        if (Math.cos(b - a) < 0.5) break;
        a = b;
      }
      if (pts.length > 1) hand.stroke(pts, size * Math.min(1, detail(sx, sy)), { tol: tol * detail(sx, sy) * fine, ...how });
    }
  };
  const chase = (form, sign, { w: wide, least, long, tol, ...how }) => {
    for (const [q, line] of creases(form, sign, least * fine, Math.max(2, Math.round(wide * k * 0.55)))) {
      if (line.length < (sign < 0 ? 9 : q > least * 2.5 ? 3 : 7)) continue;
      // the brush is pressed on at the stronger end
      const pull = r() < 0.75 === (line.length - line.findIndex(([x, y]) => sign * form.crest[(y | 0) * form.w + (x | 0)] >= q * 0.9) < line.length / 2) ? line.reverse() : line;
      for (let i = 0; i < pull.length - 3; ) {
        let n = Math.round((r.range(...long) * k) / 2);
        if (pull.length - i - n < 5) n = pull.length - i;
        const part = pull.slice(i, i + n + 1);
        const [sx, sy] = part[0];
        // never wider than a third of its length, or it would read as a dot
        const size = Math.min(wide * k * Math.min(1, detail(sx, sy)) * clamp(0.7 + q / 90, 0.75, 1.5), part.length * 0.62);
        hand.stroke(part, size, { tol: tol * detail(sx, sy) * fine, short: Math.min(4, part.length), least: Math.ceil(size * 1.5), ...how });
        i += Math.max(3, Math.round(n * r.range(0.74, 0.92)));
      }
    }
  };
  block(forms[2], { w: 21, len: [5, 10], gap: 0.72, tol: 0, turn: 150, streaks: 1.4, jitter: 11, gain: -8 });
  block(forms[0], { w: 10.5, len: [6, 13], gap: 0.9, tol: 84, turn: 120, streaks: 0.5, jitter: 11, gain: -8 });
  block(forms[0], { w: 5.5, len: [8, 15], gap: 1.5, tol: 150, turn: 120, jitter: 10, gain: -8 });
  for (const loop of silhouette(img, 1))
    for (const run of edges(loop, 1.7 * k)) for (let i = 0; i < run.length - 2; ) {
      const part = run.slice(i, i + Math.round(r.range(4, 10)));
      const how = { tol: 90 * fine, least: 3, short: 3, turn: 170, jitter: 10, gain: -12 };
      if (!hand.stroke(r() < 0.3 ? part.reverse() : part, 4.4 * k, how)) hand.stroke(part, 2.6 * k, { ...how, spill: 1.2 });
      i += Math.max(2, Math.round(part.length * 0.8));
    }
  // whatever is still bare: beads, tips of leaves, the ends of a curl
  block(forms[1], { w: 4, len: [3, 7], gap: 1, tol: 420, turn: 200, least: 2, jitter: 8, spill: 1.2 });
  chase(forms[0], -1, { w: 4.4, least: 20, long: [24, 84], tol: 46, turn: 330, jitter: 9, gain: -22 });
  chase(forms[0], 1, { w: 4.8, least: 20, long: [24, 84], tol: 46, turn: 250, streaks: 0.15, jitter: 10, gain: 3 });
  chase(forms[1], -1, { w: 2.4, least: 20, long: [18, 60], tol: 88, turn: 330, jitter: 8, gain: -24 });
  chase(forms[1], 1, { w: 2.6, least: 20, long: [18, 60], tol: 88, turn: 260, jitter: 9, gain: 8 });
  scratches(hand, marks);
  return { svg: plate(w, h, img.width / w, under, contour(img), bed, gather(hand.work.svg()), extra), study: img, count: hand.work.count };
};

/** Carved leaf: lobes that lean toward the tip, a raised rib, the end rolling forward. */
export function frond(a, b, width, mat, { z = 0, curl = 0.3, lobes = 5, bend = 0 } = {}) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const [tx, ty] = [dx / len, dy / len];
  return surface((t, v) => {
    const s = v * 2 - 1;
    const q = Math.abs(s);
    const lobe = Math.abs(Math.sin(t * lobes * Math.PI)) ** 0.55;
    const half = (width / 2) * Math.sin(Math.PI * (0.07 + 0.91 * t)) ** 0.62 * (0.66 + 0.34 * lobe) * (1 + 0.12 * Math.sin(t * 9 + a[0] + s));
    const roll = step(0.62, 1, t);
    const along = t * len * (1 - 0.16 * roll * curl * 2) + q * q * width * 0.34 * (1 - t);
    const side = s * half + bend * len * t * t;
    const lift = width * 0.16 * (1 - q * q) + width * 0.09 * Math.max(0, 1 - q * 6) + width * 0.07 * lobe * q + curl * len * 0.5 * t * t - roll * curl * len * 0.35;
    return [a[0] + tx * along - ty * side, a[1] + ty * along + tx * side, z + lift];
  }, 60, 14, mat);
}

// ── ornament ──────────────────────────────────────────────────────────────
const gadroon = (n, twist = 0) => (u, v) => Math.abs(Math.sin((u + twist * v) * n * Math.PI)) ** 0.6 * Math.sin(Math.PI * clamp(v * 1.04 - 0.02)) ** 0.4;
const leaves = (n, W = 900, H = 150) => relief(W, H, (d) => { for (let i = 0; i < n; i++) { d.leaf((i + 0.5) * (W / n), H * 0.98, -Math.PI / 2, H * 0.9, (W / n) * 0.62, 1, 0.05); d.leaf(i * (W / n), H * 0.98, -Math.PI / 2, H * 0.55, (W / n) * 0.4, 0.7, 0); } });
const hanging = (n, W, H) => { const f = leaves(n, W, H); return (u, v) => f(u, 1 - v); };
const vineBand = (n, W, H, seed) => relief(W, H, (d) => d.vine(n, H / 2, H * 0.4, seed));

function stand() {
  const m = 350;
  const flute = (u, v) => Math.abs(Math.sin((u + v * 0.12) * 11 * TAU)) ** 0.7 * step(0, 0.03, v) * step(0, 0.03, 1 - v);
  const fan = (n, r0, y0, r1, y1, w, mat, o = {}) => many(n, (i) => { const a = Math.PI * (0.03 + (i / (n - 1)) * 0.94); const c = Math.cos(a); return frond([m + c * r0, y0], [m + c * r1, y1 + (i % 2) * 3], w * (0.62 + 0.38 * Math.sin(a)), mat, { z: Math.sin(a) * (r0 + r1) * 0.5, curl: 0.25, lobes: 5, ...o }); });
  const helix = (t, r) => { const a = t * TAU * 3.2 + 0.6; return [m + Math.cos(a) * r(t), 590 - 312 * t, Math.sin(a) * r(t)]; };
  const vr = (t) => 27 - 7 * t;
  const q = rng(12);
  return fromAbove(0.16,
    lathe(m, [[0.1, 5], [4, 11], [2.5, 16], [7, 21], [4, 25], [12, 31]], gold),
    [-1, 1].map((s) => [frond([m + s * 6, 34], [m + s * 30, 12], 17, gold, { curl: 0.5 }), volute(m + s * 38, 38, 9, s > 0 ? Math.PI : 0, s, gold, { w: 2.6 })]),
    chased(m, [[10, 29], [22, 38], [30, 50], [32, 60], [30, 71], [22, 82], [11, 91]], silver, gadroon(18, 0.12), { amp: 2.4 }),
    lathe(m, [[11, 88], [20, 94], [23, 99], [20, 104], [12, 107], [17, 112], [17, 116], [9, 121]], gold),
    chased(m, [[9, 119], [11, 134], [20, 154], [29, 174], [31, 190], [24, 206], [14, 216]], silver, gadroon(24, -0.08), { amp: 3.6 }),
    beads(20, (t) => [m + Math.cos(t * Math.PI) * 31, 172, Math.sin(t * Math.PI) * 31], 3, gold),
    lathe(m, [[14, 212], [24, 216], [40, 219], [46, 224], [46, 229], [38, 233], [30, 240], [20, 262], [17, 272]], silver),
    beads(17, (t) => [m + Math.cos(t * Math.PI) * 45, 233, Math.sin(t * Math.PI) * 45], 3.4, gold),
    fan(7, 17, 280, 45, 229, 25, gold, { curl: 0.4 }), fan(6, 18, 288, 32, 252, 22, silver, { curl: 0.35 }),
    [-1, 1].map((s) => volute(m + s * 47, 240, 12, s > 0 ? -1.6 : Math.PI + 1.6, s, gold, { w: 3.6, z: 12 })),
    chased(m, [[17, 270], [18, 402]], silver, relief(120, 132, (d) => { d.run([[-20, 150], [30, 110], [88, 80], [30, 45], [88, 12], [120, -10]], 2.4, 0.8); for (let i = 0; i < 14; i++) d.leaf(18 + (i * 37) % 90, 126 - i * 9, i % 2 ? -0.4 : -2.6, 27, 19, 1, 0.5); }), { amp: 4.5, smooth: false, nu: 260, nv: 220 }),
    chased(m, [[18.500, 420], [20.500, 520], [24, 602]], silver, flute, { amp: 4.5, smooth: false, nu: 400, nv: 90 }),
    chased(m, [[21, 398], [27, 403], [28, 410], [27, 418], [21, 423]], gold, gadroon(26, 0.4), { amp: 2.5 }),
    fan(6, 23, 606, 31, 530, 27, gold, { curl: 0.15, lobes: 6 }),
    tube(many(90, (i) => helix(i / 89, vr)), (t) => 3.3 - 1.4 * t, gold, { sides: 10 }),
    many(30, (i) => { const t = (i + 0.4) / 31; const [x, y, z] = helix(t, vr); const s = i % 2 ? 1 : -1; return z > -6 && t > 0.2 ? frond([x, y, 0], [x + s * q.range(20, 32), y - q.range(12, 30), 0], q.range(17, 23), gold, { z: z + 4, curl: 0.12, lobes: 4, bend: s * 0.2 }) : null; }),
    lathe(m, [[23, 598], [33, 604], [35, 609], [31, 614], [22, 619], [24, 624]], gold),
    chased(m, [[22, 620], [32, 630], [50, 642], [58, 655], [56, 667], [42, 680], [24, 688]], silver, gadroon(26, 0.35), { amp: 5, nv: 80 }),
    beads(30, (t) => [m + Math.cos(t * Math.PI) * 60, 655, Math.sin(t * Math.PI) * 60], 2.6, gold),
    lathe(m, [[22, 684], [32, 689], [34, 694], [28, 699], [20, 704]], gold),
    chased(m, [[19, 700], [24, 714], [40, 734], [70, 752], [104, 762], [118, 768]], silver, hanging(16, 1000, 130), { amp: 8, nv: 90, nu: 560 }),
    fan(8, 24, 706, 108, 768, 44, gold, { curl: 0.08, lobes: 6 }),
    chased(m, [[112, 766], [124, 768], [126, 774], [118, 779], [150, 783], [186, 792], [196, 798]], silver, vineBand(18, 1100, 70, 3), { amp: 5, nu: 900, nv: 60, smooth: false }),
    beads(54, (t) => [m + Math.cos(t * Math.PI) * 122, 773, Math.sin(t * Math.PI) * 122], 3.2, gold, 8),
    lathe(m, [[194, 796], [204, 799], [206, 804], [198, 808]], gold, { seg: 120 }),
    chased(m, [[197, 806], [194, 811], [194, 833], [199, 838]], silver, vineBand(26, 1240, 34, 9), { amp: 6, nu: 1000, nv: 34 }),
    chased(m, [[198, 836], [214, 840], [218, 847], [212, 854], [198, 857], [190, 857]], gold, gadroon(84), { amp: 3.4, nu: 900, nv: 40 }),
    lathe(m, [[190, 856], [150, 857], [2, 857]], silver, { smooth: false }),
    [0.12, 0.5, 0.88].map((f) => { const a = f * Math.PI; const [x, z] = [m + Math.cos(a) * 200, Math.sin(a) * 200]; return [ball(x, 851, 14, silver, z), many(4, (i) => ball(x + (i - 1.5) * 8, 855 + (Math.abs(i - 1.5) < 1 ? 2 : 0), 6.5, gold, z + 11)), frond([x, 862], [x, 826], 34, gold, { z: z + 14, curl: 0.3 })]; }),
    [-1, 1].map((s) => [
      tube([[m + s * 30, 694, 10], [m + s * 58, 676, 14], [m + s * 86, 690, 16], [m + s * 92, 724, 18], [m + s * 116, 754, 22], ...spiral(0, 726, 30, 6, Math.PI / 2, 1.55, -1, 26, 26).map(([x, y, z]) => [m + s * (152 + x), y, z])], (t) => 9 - 5 * t, silver, { sides: 12 }),
      ball(m + s * 152, 726, 6.5, gold, 30), volute(m + s * 62, 704, 17, s > 0 ? -1.2 : Math.PI + 1.2, s, silver, { w: 4, z: 18 }),
      frond([m + s * 98, 744], [m + s * 178, 780], 30, gold, { z: 40, curl: 0.3 }), frond([m + s * 90, 716], [m + s * 124, 676], 24, gold, { z: 26, curl: 0.5 }), frond([m + s * 176, 734], [m + s * 206, 702], 20, gold, { z: 26, curl: 0.4 }),
    ]),
  );
}

function beam() {
  const [cx, cy] = [500, 120];
  const arm = (s) => {
    const X = (x) => cx + s * x;
    const q = rng(s + 5);
    const A = (x, y, x2, y2, w, mat, z = 12, o = {}) => frond([X(x), y], [X(x2), y2 + q.range(-3, 3)], w, mat, { z, curl: 0.3, ...o });
    // a scroll that leaves its rail along the tangent; up = curls upward
    const S = (x0, y0, x, y, r, up, w, mat, z = 8, turns = 1.5) => {
      const pts = [[x0, y0, z - 4], ...spiral(x, y, r, r * 0.2, up ? Math.PI / 2 : -Math.PI / 2, turns, up ? -1 : 1, 40, z)];
      const e = pts[pts.length - 1];
      return [tube(pts.map(([a, b, c]) => [X(a), b, c]), (t) => w * step(-0.02, 0.14, t) * (1.12 - 0.5 * t), mat, { sides: 12 }), ball(X(e[0]), e[1], w * 1.15, mat, z + 2)];
    };
    const top = [[66, 92], [108, 66], [160, 57], [214, 70], [262, 92], [312, 110]];
    const low = [[66, 148], [108, 174], [160, 183], [214, 168], [262, 144], [312, 126]];
    const rail = (pts, k) => [
      tube(pts.map(([x, y]) => [X(x), y, 0]), (t) => (12.500 - 5 * t) * k, silver, { seg: 200, sides: 18 }),
      tube(pts.map(([x, y]) => [X(x), y, 10 * k]), (t) => (4 - 1.6 * t) * k * (1 + 0.28 * Math.sin(t * 190)), gold, { seg: 420, sides: 8 }),
    ];
    const spindle = group(
      chased(0, [[7, 0], [15, 8], [18, 18], [13, 30], [7, 38]], silver, gadroon(18, 0.25), { amp: 3, nu: 240 }),
      lathe(0, [[7, 36], [12, 39], [13, 43], [8, 47]], gold), lathe(0, [[7, 45], [10, 48], [10, 51], [6, 54]], silver),
      chased(0, [[6, 53], [13, 66], [14, 76], [9, 92], [5, 106]], silver, gadroon(14, -0.3), { amp: 2.8, nu: 240 }),
      lathe(0, [[5, 103], [11, 107], [11, 111], [6, 114], [9, 118], [9, 121], [5, 125], [10, 131], [11, 137], [7, 144], [4, 150]], gold),
    );
    spindle.rotation.z = (s * Math.PI) / 2;
    spindle.position.set(X(302), -118, 2);
    return [
      rail(top, 1), rail(low, 0.86), spindle,
      S(84, 82, 146, 109, 28, false, 8.500, silver, 8, 1.8), S(150, 176, 206, 146, 21, true, 7, gold, 10, 1.7), S(214, 72, 246, 107, 13, false, 5, silver, 8), S(214, 166, 262, 130, 9, true, 3.6, silver, 6),
      S(126, 60, 186, 34, 19, true, 6, silver, 6, 1.6), S(126, 180, 186, 206, 19, false, 6, silver, 6, 1.6), S(226, 74, 268, 66, 14, true, 4.6, gold, 6), S(226, 162, 268, 170, 14, false, 4.6, gold, 6),
      A(62, 94, 124, 34, 42, gold, 8), A(62, 146, 124, 206, 42, gold, 8), A(150, 60, 236, 42, 36, gold, 10, { bend: 0.1 * s }), A(150, 180, 236, 198, 36, gold, 10, { bend: -0.1 * s }),
      A(250, 88, 318, 78, 27, silver, 8), A(250, 150, 318, 160, 27, silver, 8), A(290, 104, 362, 92, 24, gold, 8), A(290, 132, 362, 144, 24, gold, 8),
      A(172, 122, 236, 124, 21, gold, 10), A(262, 118, 312, 118, 22, silver, 14),
      A(352, 110, 404, 94, 16, gold, 4), A(352, 126, 404, 142, 16, gold, 4),
      beads(13, (t) => [X(84 + 120 * t), 138 + 17 * Math.sin(t * Math.PI), 10], 4.8, silver, 4),
      ring(X(470), cy - 2, 13, 4.4, silver, 4), ring(X(470), cy - 2, 13, 1.7, gold, 8), A(448, 112, 480, 92, 13, gold, 6), A(448, 124, 480, 144, 13, gold, 6),
    ];
  };
  const rosette = relief(700, 90, (d, W, H) => { for (let i = 0; i < 12; i++) d.leaf((i + 0.5) * (W / 12), 8, Math.PI / 2, H * 0.86, 34, 1, 0.12 * (i % 2 ? 1 : -1)); });
  const hub = group(
    chasedRing(cx, cy, [[2, 26], [18, 24], [40, 18], [50, 12]], silver, (u, v) => rosette(u, v), { amp: 8, z: 14, nv: 70 }),
    many(12, (i) => { const a = (i / 12) * TAU; return frond([cx + Math.cos(a) * 12, cy + Math.sin(a) * 12], [cx + Math.cos(a) * 42, cy + Math.sin(a) * 42], 17, i % 2 ? gold : silver, { z: 42 - (i % 2) * 4, curl: 0.18 }); }),
    chasedRing(cx, cy, [[46, 18], [50, 26], [54, 26], [58, 20]], gold, (u) => Math.abs(Math.sin(u * 40 * Math.PI)), { amp: 2, z: 12 }),
    chasedRing(cx, cy, [[57, 18], [61, 20], [74, 20], [79, 16]], silver, vineBand(10, 420, 26, 7), { amp: 6, z: 12, smooth: false, nu: 900 }),
    chasedRing(cx, cy, [[77, 4], [79, 20], [84, 26], [89, 20], [90, 0]], gold, (u) => Math.abs(Math.sin((u + 0.002) * 44 * Math.PI)) ** 0.6, { amp: 2.6, z: 8, nu: 1000 }),
    beads(44, (t) => [cx + Math.cos(t * TAU) * 59, cy + Math.sin(t * TAU) * 59, 32], 3, silver),
    lathe3z2(cx, cy),
    [-1, 1].flatMap((v) => [0, -1, 1].map((s) => frond([cx + s * 26, cy + v * 84], [cx + s * 58, cy + v * (s ? 104 : 114)], s ? 26 : 30, s ? silver : gold, { z: 6, curl: 0.12 }))),
    [-1, 1].map((s) => [volute(cx + s * 30, 25, 11, s > 0 ? 2 : Math.PI - 2, s, gold, { w: 3.4, z: 8 }), volute(cx + s * 30, 215, 11, s > 0 ? -2 : Math.PI + 2, -s, gold, { w: 3.4, z: 8 })]),
  );
  hub.scale.setScalar(0.92);
  hub.position.set(cx * 0.08, -cy * 0.08, 6);
  return group(arm(-1), arm(1), hub);
  function lathe3z2(x, y) { return [chasedRing(x, y, [[0.1, 22], [8, 20], [14, 12], [16, 2]], gold, gadroon(12), { amp: 2, z: 40, nu: 200 }), ball(x, y, 6, silver, 62)]; }
}

/** The two beaded rings of the hub: a comma of dark below each bead and one or two loaded touches of light on its shoulder. */
function beading(res) {
  const r = rng(31);
  const o = [500 * res, 120 * res];
  const lay = (pts, tone, width) => `<path stroke="${tone}" stroke-width="${width.toFixed(1)}" d="M${pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}"/>`;
  const row = (n, R, size, turn, lights, dark) => many(n, (i) => {
    const a = ((i + turn) / n) * TAU + r.gauss() * 0.008;
    const [x, y, s] = [o[0] + Math.cos(a) * R * res, o[1] + Math.sin(a) * R * res, size * res * r.range(0.88, 1.1)];
    const arc = (k, b, c) => many(4, (j) => { const t = b + ((c - b) * j) / 3; return [x + Math.cos(t) * s * k, y + Math.sin(t) * s * k]; });
    const v = r.gauss() * 0.3;
    // the lamp stands at the upper left: beads on the far side keep more of their own colour
    const lit = clamp(0.62 - 0.38 * Math.cos(a - 0.74));
    return lay(arc(0.95, -0.5 + v, 2.5 + v), r.pick(dark), s * 0.6) + lay([[x - s * 0.5, y + s * 0.3], [x - s * 0.05, y - s * 0.05], [x + s * 0.45, y - s * 0.3]], r.pick(lights.slice(1)), s * 1.35) + (r() < lit ? lay([[x - s * 0.5, y - s * 0.02], [x - s * 0.22, y - s * 0.42], [x + s * 0.2, y - s * 0.44]], lights[0], s * r.range(0.45, 0.7)) : "");
  }).join("");
  return '<g data-brush="1" fill="none">' + row(44, 77.3, 4.7, 0.41, ["#fdf3d2", "#d9b566", "#c99a48", "#e8cd8c"], ["#1a1226", "#2c1c20"]) + row(40, 48, 3.4, 0.5, ["#fbeecb", "#c99a48", "#b98a44", "#dcc088"], ["#141030", "#2c1c20"]) + "</g>";
}

// ── pans ──────────────────────────────────────────────────────────────────
const link = (a, b, r, mat, flat) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const L = Math.hypot(dx, dy, dz) / 2 + r * 0.9;
  const g = ring(0, 0, 1, 0.1, mat);
  g.geometry.dispose();
  g.geometry = new THREE.TorusGeometry(L * 0.62, r, 8, 28);
  g.geometry.scale(0.78, 1.5, 1);
  g.position.set((a[0] + b[0]) / 2, -(a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, -dy, dz).normalize());
  g.rotateY(flat ? 0.25 : 1.2);
  return g;
};
function pan(...load) {
  const c = 180;
  const rim = (a) => [c + Math.cos(a) * 150, 398, Math.sin(a) * 150];
  const chain = (a, seed) => {
    const [x1, y1, z1] = rim(a);
    const q = rng(seed);
    const at = (t) => [c + (x1 - c) * t ** 1.06 + Math.cos(a) * 6 * (1 - t), 78 + (y1 - 84) * t, z1 * t];
    const n = 23;
    return [many(n, (i) => link(at(i / n), at((i + 1) / n), 2.5 * q.range(0.9, 1.12), i % 6 === 3 ? gold : silver, i % 2)), ring(x1, y1 - 2, 8, 2.8, gold, z1), ball(x1, y1 + 8, 6, gold, z1)];
  };
  return fromAbove(0.17,
    ring(c, 20, 12, 4, silver), ring(c, 20, 12, 1.4, gold, 3.6), lathe(c, [[4, 32], [8, 36], [4, 40], [7, 44], [16, 52], [24, 62], [26, 68], [20, 72]], silver),
    chased(c, [[8, 44], [17, 51], [27, 62], [28, 68]], gold, gadroon(16), { amp: 2.6 }), beads(12, (t) => [c + Math.cos(t * Math.PI) * 26, 70, Math.sin(t * Math.PI) * 26], 3, silver),
    [-1, 1].map((s) => volute(c + s * 24, 50, 9, s > 0 ? 2 : Math.PI - 2, s, gold, { w: 2.8, z: 6 })),
    chain(Math.PI * 1.03, 2), chain(-Math.PI * 0.03, 3), chain(-Math.PI * 0.56, 4),
    chased(c, [[154, 400], [140, 424], [104, 446], [50, 458], [2, 460]], silver, gadroon(48), { amp: -3, nu: 700, nv: 40, a0: 0, a1: TAU }),
    chased(c, [[158, 404], [152, 424], [130, 452], [92, 478], [48, 494], [16, 500]], silver, bowl(), { amp: 6, nu: 900, nv: 90 }),
    chased(c, [[150, 398], [156, 393], [164, 396], [166, 402], [160, 408]], gold, gadroon(74, 0.05), { amp: 2.6, nu: 1100, nv: 26, a0: 0, a1: TAU }),
    beads(46, (t) => [c + Math.cos(t * Math.PI) * 159, 412, Math.sin(t * Math.PI) * 159], 2.7, gold),
    many(7, (i) => { const a = Math.PI * (0.08 + i * 0.14); return frond([c + Math.cos(a) * 20, 504], [c + Math.cos(a) * 92, 480], 28, gold, { z: Math.sin(a) * 80, curl: 0.1 }); }),
    lathe(c, [[14, 496], [26, 501], [27, 506], [16, 511], [9, 515], [15, 521], [15, 526], [6, 532], [5, 537], [2, 541], [0.1, 545]], gold), ball(c, 523, 9, silver, 8),
    load,
  );
}
const bowl = () => relief(1000, 112, (d, W, H) => { d.vine(12, 30, 25, 6); for (let i = 0; i < 30; i++) d.leaf((i + 0.5) * (W / 30), H - 2, -Math.PI / 2, 46, 24, 0.9, 0.05); d.run([[-4, 58], [W / 2, 58], [W + 4, 58]], 2.4, 0.7); });

/** Struck disc facing the viewer: relief drawn in a square, rim and milled edge added. */
export function struck(R, draw, mat, { amp = R * 0.06, thick = R * 0.09, nu = 180, nv = 60, size = 260 } = {}) {
  const f = relief(size, size, draw);
  const g = [];
  const pt = (r, a, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  g.push(surface((u, v) => { const [r, a] = [v * R, u * TAU]; const h = f(0.5 + Math.cos(a) * v * 0.499, 0.5 + Math.sin(a) * v * 0.499); return pt(r, a, thick + (v > 0.9 ? amp * 0.9 * step(0.9, 0.93, v) * (1 - 0.6 * step(0.97, 1, v)) : 0) + amp * h * (v < 0.9 ? 1 : 0)); }, nu, nv, mat));
  g.push(surface((u, v) => { const a = u * TAU; return pt(R + 0.012 * R * Math.sign(Math.sin(a * 60)), a, thick * (1.2 - v * 2.2)); }, 480, 2, mat));
  g.push(surface((u, v) => pt(v * R, u * TAU, -thick), 60, 2, mat));
  return group(...g);
}
const minting = [
  (d, S) => { d.leaf(S * 0.5, S * 0.84, -Math.PI / 2, S * 0.62, S * 0.4, 1, 0.05); many(28, (i) => { const a = (i / 28) * TAU; d.dab(S / 2 + Math.cos(a) * S * 0.41, S / 2 + Math.sin(a) * S * 0.41, S * 0.02, 0.8); }); },
  (d, S) => { many(8, (i) => { const a = (i / 8) * TAU; d.run([[S / 2, S / 2], [S / 2 + Math.cos(a) * S * 0.2, S / 2 + Math.sin(a) * S * 0.2], [S / 2 + Math.cos(a) * S * 0.36, S / 2 + Math.sin(a) * S * 0.36]], (t) => S * (0.06 - 0.05 * t), 1); }); d.dab(S / 2, S / 2, S * 0.11, 1.3); many(22, (i) => { const a = (i / 22) * TAU; d.dab(S / 2 + Math.cos(a) * S * 0.41, S / 2 + Math.sin(a) * S * 0.41, S * 0.022, 0.8); }); },
  (d, S) => dollar(d, S * 0.5, S * 0.5, S * 0.27, S * 0.045),
];
function dollar(d, x, y, r, w) {
  const s = [[0.62, -0.62], [0.3, -0.88], [-0.18, -0.9], [-0.58, -0.62], [-0.5, -0.24], [0, -0.02], [0.52, 0.22], [0.62, 0.6], [0.2, 0.9], [-0.3, 0.88], [-0.66, 0.58]].map(([a, b]) => [x + a * r, y + b * r]);
  d.run([[x - r * 0.11, y - r * 1.28], [x - r * 0.11, y], [x - r * 0.11, y + r * 1.28]], w * 0.42, 0.75);
  d.run([[x + r * 0.13, y - r * 1.28], [x + r * 0.13, y], [x + r * 0.13, y + r * 1.28]], w * 0.42, 0.75);
  d.run(s, (t) => w * (0.62 + 0.75 * Math.sin(t * Math.PI) ** 0.8), 1.25);
  d.dab(s[0][0], s[0][1] + w * 0.4, w * 1.15, 1.2);
  d.dab(s[10][0], s[10][1] - w * 0.4, w * 1.15, 1.2);
}
const gem = (r, color) => {
  const mat = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.08, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 1.7 });
  const geo = new THREE.LatheGeometry([[0.01, -0.95], [0.5, -0.45], [1, 0.1], [1, 0.2], [0.8, 0.42], [0.52, 0.56], [0.01, 0.56]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 8);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
const jewels = { stones: [], pearls: [] };
/** Small bright things are drawn by hand: stones into the study, glints, pearls and handwriting over the coats. */
function jewellery(res, img) {
  const r = rng(77);
  const at = (x, y) => (x * res).toFixed(1) + " " + (y * res).toFixed(1);
  const canvas = new OffscreenCanvas(img.width, img.height);
  const g = canvas.getContext("2d");
  g.putImageData(img, 0, 0);
  const facet = (pts, fill, o = 1) => { g.globalAlpha = o; g.fillStyle = fill; g.fill(new Path2D("M" + pts.map((p) => at(...p)).join("L") + "z")); };
  const poly = (pts, fill, o = 1) => "<path fill=\"" + fill + "\" opacity=\"" + o + "\" d=\"M" + pts.map((p) => at(...p)).join("L") + "z\"/>";
  const mix = (hexv, to, k) => "#" + new THREE.Color(hexv).lerp(new THREE.Color(to), k).getHexString();
  const drag = (pts, tone, width) => "<path stroke=\"" + tone + "\" stroke-width=\"" + (res * width * r.range(0.85, 1.25)).toFixed(1) + "\" d=\"M" + pts.map((p) => at(...p)).join("L") + "\"/>";
  const brushed = (body) => "<g data-brush=\"1\" fill=\"none\">" + body + "</g>";
  const cut = jewels.stones.map(([x, y, R, base]) => {
    const turn = r.range(0, 0.7);
    const out = many(8, (i) => { const a = turn + (i / 8) * TAU; const k = R * r.range(0.92, 1.05); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.88]; });
    const top = many(8, (i) => { const a = turn + 0.2 + (i / 8) * TAU; return [x - R * 0.06 + Math.cos(a) * R * 0.54, y - R * 0.1 + Math.sin(a) * R * 0.42]; });
    facet(out.map(([a, b]) => [x + (a - x) * 1.14, y + (b - y) * 1.16]), "#080b24");
    many(8, (i) => {
      const j = (i + 1) % 8;
      const a = turn + ((i + 0.5) / 8) * TAU;
      const l = Math.cos(a + 2.2) * 0.6 + r.range(-0.4, 0.4);
      const tone = l > 0 ? mix(base, "#dfe6ff", l * 0.75) : mix(base, "#070a1e", -l * 0.95);
      facet([out[i], out[j], top[i]], tone);
      facet([out[j], top[j], top[i]], l > 0 ? mix(base, "#ffffff", l * 0.35) : mix(base, "#070a1e", 0.35 - l * 0.4));
    });
    facet(top, mix(base, "#9fb0f0", 0.3));
    facet([top[4], top[5], top[6], top[7]], mix(base, "#ffffff", 0.72), 0.9);
    facet([top[0], top[1], top[2]], mix(base, "#070a1e", 0.45), 0.8);
    // every facet's edge is one flick, a little past the corner
    const round = (l) => many(8, (i) => { const [p, q, o] = [l[i], l[(i + 1) % 8], r.range(0.02, 0.16)]; return i % 2 ? [q, [p[0] + (p[0] - q[0]) * o, p[1] + (p[1] - q[1]) * o]] : [p, [q[0] + (q[0] - p[0]) * o, q[1] + (q[1] - p[1]) * o]]; });
    const [deep, pale] = [mix(base, "#070a1e", 0.72), mix(base, "#ffffff", 0.62)];
    return [
      ...round(out).map((l) => drag(l, "#080b24", 0.95)), ...[1, 2, 3, 7, 0].map((i) => drag([out[i], top[i]], deep, 0.8)),
      ...round(top).map((l) => drag(l, pale, 0.75)), ...[4, 6].map((i) => drag([top[i], out[i]], pale, 0.8)),
      drag([top[4], top[5], top[6]], "#fffdf4", 1.25), drag([top[5], out[5]], "#fffdf4", 1),
    ].join("");
  }).join("");
  const dab = (x, y, a, b, fill) => { const n = 9; return poly(many(n, (i) => { const t = (i / n) * TAU; const k = r.range(0.9, 1.08); return [x + Math.cos(t) * a * k, y + Math.sin(t) * b * k]; }), fill); };
  // a pearl: its shadow side, a turn of light laid round the shoulder, one loaded touch, and gold thrown up from below
  const pearls = jewels.pearls.map(([x, y0, z, R]) => {
    const y = y0 + 0.17 * z;
    const turn = (k, a, b) => many(5, (i) => { const t = a + ((b - a) * i) / 4; return [x + Math.cos(t) * R * k, y + Math.sin(t) * R * k]; });
    const v = r.gauss() * 0.3;
    return dab(x, y, R * 1.06, R * 1.08, "#141a3e") + dab(x - 0.3, y - 0.4, R * 0.86, R * 0.86, r.pick(["#a9a6c4", "#b3a8bb", "#9fa9c6"])) + brushed(
      drag(turn(0.36, 2.7 + v, 5.6 + v), r.pick(["#e6dfd6", "#efe9da", "#e3d3d3"]), R * 0.78) + drag(turn(0.62, 1.7 + v, 0.2 + v), r.pick(["#d9b566", "#c9a27a", "#8088b4"]), R * 0.26)
      + drag([[x - R * 0.48, y - R * 0.12], [x - R * 0.28, y - R * 0.42], [x + R * 0.06, y - R * 0.48]], "#fffdf4", R * 0.42));
  }).join("");
  const ink = many(4, (i) => { let words = ""; for (let x = 264 - i * 1.8; x < (i === 3 ? 278 : 296 - i * 1.8); ) { const n = 3 + Math.floor(r() * 2); words += drag(many(n, (k) => { const u = x + k * 2.6; return [u, 353 + i * 5 + (u - 264) * 0.3 + (k % 2 ? -1.5 : 1.2) * r.range(0.5, 1.2)]; }), "#1a2148", 0.95); x += n * 2.6 + r.range(0.6, 2); } return words; }).join("");
  const extra = brushed(cut) + pearls + brushed(ink);
  return { img: g.getImageData(0, 0, img.width, img.height), extra };
}
/** The banknote is laid in flat first: gaps between strokes on it must show paper, not ink. */
function note({ width, height, data }) {
  const own = data.slice();
  for (let y = 0, p = 0; y < height; y++) for (let x = 0; x < width; x++, p += 4) if (x < 570 || y < 700 || y > 860 || x + y < 1370 || data[p] + data[p + 1] + data[p + 2] < 540) own[p + 3] = 0;
  return "<path fill=\"#d8d2d6\" d=\"" + silhouette(new ImageData(own, width, height), 0.8).map((l) => "M" + l.map((p) => p.join(" ")).join("L") + "z").join("") + "\"/>";
}
function heap() {
  const q = rng(23);
  const c = 180;
  const coin = (x, y, z, r, mat, rx, ry, k = q.pick([0, 1, 2])) => place(struck(r, minting[k], mat, { nu: 90, nv: 26, size: 110, amp: r * 0.11 }), x, y, z, rx, ry, q.range(-0.5, 0.5));
  const hs = [34, 58, 96, 142, 172, 150, 104, 62, 36];
  const bars = hs.map((v, i) => {
    const [w, x] = [15.500, c - 79 + i * 17.600 + q.range(-0.6, 0.6)];
    const y = 392 - v + q.range(-2, 2);
    const b = [box(x, y, w, v + 44, 22, gold, 22, 3), box(x - 1.6, y - 5, w + 3.2, 7, 27, gold, 22, 3), box(x - 0.4, y + 3.5, w + 0.8, 2.6, 25, silver, 22, 1.2), box(x + 4, y + 12, w - 8, v + 20, 27, gold, 22, 3)];
    for (let k = 0; k < v / 9 - 2; k++) if (q() < 0.55) b.push(box(x + 0.6, y + 14 + k * 9, q.range(2, 4.5), 1, 24, silver, 22, 0.4));
    return group(b);
  });
  const lying = many(74, (i) => { const a = q() * TAU; const R = 142 * Math.sqrt(q()); const z = Math.sin(a) * R; return coin(c + Math.cos(a) * R, 414 - (1 - R / 150) * 30 - q() * 9, z, q.range(12, 21), q() < 0.52 ? silver : gold, -1.2 + q.range(-0.35, 0.45), q.range(-0.4, 0.4)); });
  const standing = [[62, 377, 60, 25, silver, 2], [94, 384, 92, 21, gold, 1], [300, 378, 50, 24, gold, 0], [268, 380, 88, 27, silver, 2], [232, 392, 112, 18, gold, 1], [130, 394, 118, 19, silver, 0], [38, 388, 30, 17, gold, 1], [322, 389, 20, 15, silver, 1]].map(([x, y, z, r, mat, k]) => coin(x, y, z, r, mat, -0.25 + q.range(-0.2, 0.15), q.range(-0.6, 0.6), k));
  // x, y on the plate, radius, colour; painted into the study after the render
  jewels.stones = [[58, 397, 9, 0x6d52b4], [97, 401, 13, 0x2f4ae0], [119, 409, 8, 0xc79aa4], [150, 406, 10, 0x2d8396], [218, 408, 10, 0x6d52b4], [240, 399, 14, 0x2f4ae0], [262, 407, 7, 0x2d8396], [309, 391, 10, 0xc79aa4]];
  const nacre = material("petal", { color: 0xfffaf0, roughness: 0.3, metalness: 0, emissive: 0x4a443c });
  jewels.pearls = [];
  const string = many(19, (i) => { const t = i / 18; const a = 1.3 - 0.8 * t; const drop = 34 * Math.sin(t * Math.PI) ** 0.8; const R = 171 - drop * 0.32; const pearl = [c + Math.cos(a) * R, 394 + drop + 3 * Math.sin(t * 5), Math.sin(a) * R, 6.6 * q.range(0.8, 1.1)]; jewels.pearls.push(pearl); return ball(pearl[0], pearl[1], pearl[3], nacre, pearl[2]); });
  const loose = [[92, 402, 128, 6.500], [168, 402, 146, 7], [134, 400, 140, 5.500], [40, 398, 62, 6]].map(([x, y, z, r]) => ball(x, y, r, nacre, z));
  const paper = material("paper");
  const note = group(
    surface((u, v) => [-26 + 52 * u, -36 + 60 * v + 5 * Math.sin(u * 5), 7 * Math.sin(u * 6.500) + 3 * Math.sin(v * 5)], 30, 20, paper),
    surface((u, v) => [-24 + 52 * u, -34 + 26 * v + 5 * Math.sin(u * 5), 9 + 7 * Math.sin(u * 6.500) + 10 * v], 30, 12, paper),
    many(6, (i) => tube([[-19, -4 + i * 5, 10], [-4, -1 + i * 5, 16], [12 - (i % 3) * 5, -6 + i * 5, 12]], 0.9, material("ink"), { sides: 5 })),
  );
  const band = group(ring(0, 0, 12, 3, gold), ring(0, 0, 12, 1, silver, 3), place(gem(7, 0x3a58f0), 0, -16, 0, 0.4), many(5, (i) => ball(Math.cos(i * 1.257) * 6, -14 + Math.sin(i * 1.257) * 3, 1.8, silver, 4)));
  return [bars, lying, standing, string, loose, place(note, 282, 366, 24, -0.2, -0.25, 0.32), place(band, 187, 379, 158, -0.2, 0.35, 0.16)];
}
function sovereign() {
  const face = (d, S) => {
    const c = S / 2;
    dollar(d, c, c, S * 0.215, S * 0.046);
    for (const s of [-1, 1]) {
      const stem = many(9, (i) => { const a = Math.PI / 2 - s * (0.12 + i * 0.3); return [c + Math.cos(a) * S * 0.352, c + Math.sin(a) * S * 0.352]; });
      d.run(stem, S * 0.007, 0.6);
      many(17, (i) => { const a = Math.PI / 2 - s * (0.2 + i * 0.142); const p = [c + Math.cos(a) * S * 0.352, c + Math.sin(a) * S * 0.352]; for (const o of [-1, 1]) { const b = a - s * (Math.PI / 2 - o * 0.62); const L = S * 0.062; d.run([p, [p[0] + Math.cos(b) * L * 0.5, p[1] + Math.sin(b) * L * 0.5], [p[0] + Math.cos(b - s * o * 0.3) * L, p[1] + Math.sin(b - s * o * 0.3) * L]], (t) => S * 0.0135 * Math.sin(Math.PI * (0.18 + 0.78 * t)), 1); d.run([p, [p[0] + Math.cos(b) * L * 0.75, p[1] + Math.sin(b) * L * 0.75]], 1.1, 0.05, "cut"); } if (i % 4 === 2) d.dab(p[0] - Math.cos(a) * S * 0.03, p[1] - Math.sin(a) * S * 0.03, S * 0.009, 1); });
    }
    many(84, (i) => { const a = (i / 84) * TAU; d.dab(c + Math.cos(a) * S * 0.427, c + Math.sin(a) * S * 0.427, S * 0.0125, 0.9); });
    many(5, (i) => { const a = -Math.PI / 2 + (i - 2) * 0.2; const [x, y] = [c + Math.cos(a) * S * 0.335, c + Math.sin(a) * S * 0.335]; if (Math.abs(i - 2) < 2) many(5, (k) => { const b = k * 1.257 - Math.PI / 2; d.run([[x, y], [x + Math.cos(b) * S * 0.018, y + Math.sin(b) * S * 0.018]], (t) => S * 0.007 * (1.2 - t), 0.9); }); });
  };
  const big = place(struck(112, face, gold, { nu: 760, nv: 220, size: 620, amp: 7, thick: 9 }), 180, 284, 24, -0.05, 0.1, -0.06);
  const cradle = [-1, 1].flatMap((s) => [frond([180 + s * 6, 412], [180 + s * 74, 372], 30, gold, { z: 44, curl: 0.15, bend: -0.2 * s }), frond([180 + s * 4, 410], [180 + s * 36, 380], 22, silver, { z: 52, curl: 0.2 })]);
  return [big, cradle, ball(180, 408, 8, silver, 58)];
}

export default {
  "scale-stand": () => finish(700, 930, burnish(stand(), 700, 930, { res: 1.5 }), { k: 1.12 }),
  "scale-beam": () => finish(1000, 240, burnish(beam(), 1000, 240, { res: 1.9 }), { extra: beading(1.9), k: 1.27, fine: 1.12, detail: (x, y) => (Math.hypot(x - 950, y - 228) < 165 ? 0.62 : 1.15) }),
  "pan-many": () => {
    const j = jewellery(2.3, burnish(pan(heap()), 360, 556, { res: 2.3, lift: 0.05, bounce: 0.8 }));
    return finish(360, 556, j.img, { extra: j.extra, bed: note(j.img), k: 1.28, detail: (x, y) => (x > 575 && y > 700 && y < 850 ? 0.85 : y > 850 && y < 990 ? 0.75 : 1) });
  },
  "pan-one": () => finish(360, 556, burnish(pan(sovereign()), 360, 556, { res: 2.1, lift: 0.06 }), { k: 1.2, detail: (x, y) => (Math.hypot(x - 378, y - 590) < 145 ? 0.55 : 0.85), flow: (x, y) => { const q = Math.hypot(x - 378, y - 590); return q > 140 && q < 232 ? Math.atan2(y - 590, x - 378) + Math.PI / 2 : null; } }),
};
