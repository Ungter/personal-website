// 3D side of the atelier: builds a model in plate units (x right, y down, z
// toward the viewer), lights it from ninety directions so shadows and
// occlusion are soft, and returns pixels for the painter.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { noise2, rng } from "./painter.js";

export { THREE };

let renderer;
function gl() {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;
  }
  return renderer;
}

/** Room the metals reflect: a tall cold window, a warm lamp, a dark floor. */
let room;
function reflections() {
  if (room) return room;
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0c1236, side: THREE.BackSide })));
  const card = (x, y, z, w, h, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  card(-22, 20, 20, 9, 26, 0xf4f1ea, 9);
  card(-6, 34, 8, 30, 5, 0xe8ecff, 5);
  card(26, 4, 14, 5, 24, 0x6f86ff, 3.4);
  card(8, -24, 18, 34, 8, 0xd8932c, 2.6);
  card(0, 2, 40, 5, 5, 0xffffff, 2);
  const pm = new THREE.PMREMGenerator(gl());
  room = pm.fromScene(s, 0.03).texture;
  return room;
}

// ── surfaces ──────────────────────────────────────────────────────────────
const maps = new Map();
/** Tarnish, grain and pitting. No surface in the atelier is clean. */
function wear(kind, seed = 3) {
  const key = kind + seed;
  if (maps.has(key)) return maps.get(key);
  const S = 512;
  const c = new OffscreenCanvas(S, S);
  const g = c.getContext("2d");
  const d = g.createImageData(S, S);
  const n = noise2(seed);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const [u, v] = [x / S, y / S];
      let k;
      if (kind === "wood") k = 0.5 + 0.5 * n.fbm(u * 5, v * 46, 4);
      else if (kind === "stone") k = 0.55 + 0.6 * n.fbm(u * 11, v * 11, 5) - 0.5 * Math.max(0, n(u * 38, v * 38) - 0.3);
      else if (kind === "brushed") k = 0.6 + 0.4 * n.fbm(u * 80, v * 4, 3) + 0.25 * n.fbm(u * 5, v * 5, 3);
      else k = 0.62 + 0.5 * n.fbm(u * 7, v * 7, 5) - 0.55 * Math.max(0, n.fbm(u * 22, v * 22, 3) - 0.1);
      const i = (y * S + x) * 4;
      d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.max(0, Math.min(255, k * 255));
      d.data[i + 3] = 255;
    }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  maps.set(key, t);
  return t;
}

export function material(kind, over = {}) {
  const base = {
    gold: { color: 0xe2b765, metalness: 1, roughness: 0.4, map: wear("metal"), bumpMap: wear("metal", 5), bumpScale: 2.4 },
    silver: { color: 0xc9cede, metalness: 1, roughness: 0.34, map: wear("metal", 8), bumpMap: wear("metal", 5), bumpScale: 1.6 },
    iron: { color: 0x3a4270, metalness: 0.85, roughness: 0.5, map: wear("metal", 11), bumpMap: wear("metal", 5), bumpScale: 2.4 },
    steel: { color: 0x7f8dc4, metalness: 1, roughness: 0.32, map: wear("brushed"), bumpMap: wear("brushed", 5), bumpScale: 1 },
    enamel: { color: 0x2338a8, metalness: 0.15, roughness: 0.3, map: wear("metal", 14), bumpMap: wear("metal", 5), bumpScale: 1 },
    stone: { color: 0x8d95bb, metalness: 0, roughness: 0.95, map: wear("stone"), bumpMap: wear("stone"), bumpScale: 5 },
    wood: { color: 0x3b3a5e, metalness: 0, roughness: 0.75, map: wear("wood"), bumpMap: wear("wood"), bumpScale: 3 },
    paper: { color: 0xf0ebdf, metalness: 0, roughness: 1, map: wear("metal", 21) },
    petal: { color: 0xc9d0f0, metalness: 0, roughness: 0.9, side: THREE.DoubleSide },
    leaf: { color: 0x5f73b4, metalness: 0, roughness: 0.85, side: THREE.DoubleSide },
    glow: { color: 0x000000, emissive: 0xf0c766, emissiveIntensity: 1 },
    ink: { color: 0x0c1030, metalness: 0, roughness: 0.9 },
  }[kind];
  if (!base) throw new Error(`No material "${kind}"`);
  return new THREE.MeshStandardMaterial({ ...base, ...over, envMapIntensity: over.envMapIntensity ?? 1 });
}

// ── building blocks, all in plate units ───────────────────────────────────
export const V = (x, y, z = 0) => new THREE.Vector3(x, -y, z);
const mesh = (geo, mat) => {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};
export const add = (parent, ...kids) => {
  kids.flat(9).forEach((k) => k && parent.add(k));
  return parent;
};
export const group = (...kids) => add(new THREE.Group(), ...kids);
export const place = (o, x, y, z = 0, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, -y, z);
  o.rotation.set(rx, ry, -rz);
  return o;
};

export const box = (x, y, w, h, d, mat, z = 0, r = 2) => place(mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 3, h / 3, d / 3)), mat), x + w / 2, y + h / 2, z);
export const ball = (x, y, r, mat, z = 0) => place(mesh(new THREE.SphereGeometry(r, 40, 28), mat), x, y, z);
/** Turned work: `profile` is [radius, y] pairs down the axis at x = cx. */
export function lathe(cx, profile, mat, { smooth = true, seg = 72, z = 0 } = {}) {
  let pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.01, r), -y));
  if (smooth) {
    const c = new THREE.SplineCurve(pts);
    pts = c.getPoints(profile.length * 9).map((p) => new THREE.Vector2(Math.max(0.01, p.x), p.y));
  }
  return place(mesh(new THREE.LatheGeometry(pts.reverse(), seg), mat), cx, 0, z);
}
export function rod(a, b, r, mat, r2 = r) {
  const [p, q] = [V(...a), V(...b)];
  const m = mesh(new THREE.CylinderGeometry(r2, r, p.distanceTo(q), 24), mat);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
  return m;
}
/** Tube with a varying radius, for scrolls, stems, ropes, handles. pts: [x, y, z?]. */
export function tube(pts, radius, mat, { closed = false, seg = pts.length * 6, sides = 14, flat = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed);
  const geo = new THREE.TubeGeometry(curve, seg, 1, sides, closed);
  const pos = geo.attributes.position;
  const rf = typeof radius === "function" ? radius : () => radius;
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(Math.min(1, i / seg));
    const k = rf(i / seg);
    for (let j = 0; j <= sides; j++) {
      const n = i * (sides + 1) + j;
      pos.setXYZ(n, c.x + (pos.getX(n) - c.x) * k, c.y + (pos.getY(n) - c.y) * k, c.z + (pos.getZ(n) - c.z) * k * flat);
    }
  }
  geo.computeVertexNormals();
  return mesh(geo, mat);
}
export function ring(x, y, R, r, mat, z = 0, arc = Math.PI * 2) {
  return place(mesh(new THREE.TorusGeometry(R, r, 20, 160, arc), mat), x, y, z);
}
/** Flat stock cut to an outline. `draw(shape)` works in plate units, y down. */
export function plate3(draw, depth, mat, { bevel = 2, holes = [], z = 0 } = {}) {
  const flip = (fn, target) => {
    const s = target;
    const api = {
      m: (x, y) => (s.moveTo(x, -y), api),
      l: (x, y) => (s.lineTo(x, -y), api),
      q: (a, b, x, y) => (s.quadraticCurveTo(a, -b, x, -y), api),
      c: (a, b, c, d, x, y) => (s.bezierCurveTo(a, -b, c, -d, x, -y), api),
      arc: (x, y, r, a0, a1, ccw = false) => (s.absarc(x, -y, r, -a0, -a1, !ccw), api),
    };
    fn(api);
    return s;
  };
  const shape = flip(draw, new THREE.Shape());
  holes.forEach((h) => shape.holes.push(flip(h, new THREE.Path())));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 48 });
  const m = mesh(geo, mat);
  // uv in plate units is far too dense for the wear maps
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 260, uv.getY(i) / 260);
  m.position.z = z;
  return m;
}
export const spiral = (cx, cy, r0, r1, a0, turns, dir = 1, n = 46, z = 0) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const r = r0 * (r1 / r0) ** t;
    const a = a0 + dir * turns * Math.PI * 2 * t;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
  });
/** Carved scroll with an eye. */
export function volute(cx, cy, r, a0, dir, mat, { turns = 1.4, w = r * 0.2, z = 0 } = {}) {
  const pts = spiral(cx, cy, r, r * 0.16, a0, turns, dir, 46, z);
  const eye = pts[pts.length - 1];
  return group(tube(pts, (t) => w * (1 - 0.55 * t), mat, { sides: 12 }), ball(eye[0], eye[1], w * 1.05, mat, z + w * 0.2));
}
/** Acanthus leaf from a to b: a cupped blade with lobes and a raised midrib. */
export function acanthus(a, b, width, mat, { lobes = 4, cup = 0.5, curl = 0.35, z = 0 } = {}) {
  const [nu, nv] = [46, 16];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const [tx, ty] = [dx / len, dy / len];
  const pos = [];
  const idx = [];
  const uvs = [];
  for (let i = 0; i <= nu; i++) {
    const t = i / nu;
    const env = Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)) ** 0.75;
    const lobe = 0.72 + 0.28 * Math.abs(Math.sin(t * Math.PI * lobes)) ** 0.7;
    for (let j = 0; j <= nv; j++) {
      const s = (j / nv) * 2 - 1;
      const half = (width / 2) * env * lobe;
      const lift = cup * half * (0.9 * Math.abs(s) ** 1.7) + (1 - Math.min(1, Math.abs(s) * 5)) * width * 0.05 + Math.sin(t * Math.PI * lobes * 2 + Math.abs(s) * 2.4) * half * 0.07;
      const roll = curl * len * t * t;
      const along = t * len - roll * t * 0.35;
      const p = V(a[0] + tx * along - ty * s * half, a[1] + ty * along + tx * s * half, z + lift + roll * 0.7);
      pos.push(p.x, p.y, p.z);
      uvs.push(t, j / nv);
      if (i < nu && j < nv) {
        const k = i * (nv + 1) + j;
        idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = mat.clone();
  m.side = THREE.DoubleSide;
  return mesh(geo, m);
}
export function gear3(cx, cy, R, teeth, mat, { spokes = 6, depth = R * 0.16, tooth = R * 0.11, z = 0 } = {}) {
  const T = Math.PI * 2;
  const outline = (s) => {
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * T;
      const k = T / teeth;
      [[0, R - tooth], [0.2, R - tooth], [0.32, R], [0.62, R], [0.74, R - tooth]].forEach(([f, r], j) => {
        const [x, y] = [cx + Math.cos(a + k * f) * r, cy + Math.sin(a + k * f) * r];
        if (i + j === 0) s.m(x, y);
        else s.l(x, y);
      });
    }
  };
  const [ri, rh] = [R * 0.73, R * 0.27];
  const holes = Array.from({ length: spokes }, (_, i) => (s) => {
    const [a0, a1] = [(i / spokes) * T + 0.13, ((i + 1) / spokes) * T - 0.13];
    const N = 12;
    for (let k = 0; k <= N; k++) {
      const a = a0 + ((a1 - a0) * k) / N;
      s[k ? "l" : "m"](cx + Math.cos(a) * ri, cy + Math.sin(a) * ri);
    }
    for (let k = 0; k <= N; k++) {
      const a = a1 - 0.2 + ((a0 + 0.4 - a1) * k) / N;
      s.l(cx + Math.cos(a) * rh, cy + Math.sin(a) * rh);
    }
  });
  return group(
    plate3(outline, depth, mat, { holes, z, bevel: R * 0.015 }),
    ring(cx, cy, R * 0.79, R * 0.018, mat, z + depth + 1),
    lathe3z(cx, cy, [[R * 0.2, 0], [R * 0.2, depth * 0.6], [R * 0.14, depth * 0.9], [R * 0.09, depth * 0.9], [R * 0.07, depth * 0.4], [0.1, depth * 0.4]], mat, z + depth),
  );
}
/** Turned about the viewing axis: profile is [radius, height toward the viewer]. */
export function lathe3z(cx, cy, profile, mat, z = 0, smooth = false) {
  let pts = profile.map(([r, h]) => new THREE.Vector2(Math.max(0.01, r), h));
  if (smooth) pts = new THREE.SplineCurve(pts).getPoints(profile.length * 9);
  const m = mesh(new THREE.LatheGeometry(pts, 120), mat);
  m.material = mat.clone();
  m.material.side = THREE.DoubleSide;
  m.rotation.x = Math.PI / 2;
  m.position.set(cx, -cy, z);
  return m;
}
/** Parametric surface: f(u, v) returns [x, y, z] in plate units; tone(u, v) an optional [r, g, b]. */
export function surface(f, nu, nv, mat, tone) {
  const [pos, uvs, idx, col] = [[], [], [], []];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      const p = V(...f(i / nu, j / nv));
      pos.push(p.x, p.y, p.z);
      uvs.push(i / nu, j / nv);
      if (tone) col.push(...tone(i / nu, j / nv));
      if (i < nu && j < nv) {
        const k = i * (nv + 1) + j;
        idx.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1);
      }
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  if (tone) geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = mat.clone();
  m.side = THREE.DoubleSide;
  if (tone) m.vertexColors = true;
  return mesh(geo, m);
}
export const rgb = (hexv) => {
  const c = new THREE.Color(hexv);
  return [c.r, c.g, c.b];
};

// ── exposure ──────────────────────────────────────────────────────────────
/**
 * Render `model` at w×h. Lamps: a warm key high on the left, a cold dome, an
 * ultramarine rim from the right. `camera` overrides the flat elevation. The
 * study comes back `res` times larger than the plate so fine strokes have room.
 */
export function expose(model, W, H, { res = 1.7, key = 1, dome = 1, rim = 1, env = 1.15, passes = 88, camera, keyDir = [-0.55, 0.75, 0.62], depth = 1400, warm = 0xfff0d6, cold = 0x8ea2f4 } = {}) {
  const [w, h] = [Math.round(W * res), Math.round(H * res)];
  const r = gl();
  r.setPixelRatio(1);
  r.setSize(w, h, false);
  const scene = new THREE.Scene();
  scene.environment = reflections();
  scene.environmentIntensity = env;
  scene.add(model);
  model.updateMatrixWorld(true);
  const cam = camera ?? new THREE.OrthographicCamera(0, W, 0, -H, -depth * 2, depth * 2);
  if (!camera) cam.position.z = 0;
  const bounds = new THREE.Box3().setFromObject(model);
  const c = bounds.getCenter(new THREE.Vector3());
  const R = bounds.getSize(new THREE.Vector3()).length() / 2 + 10;
  const lamp = new THREE.DirectionalLight(0xffffff, 1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: R * 4 });
  lamp.shadow.bias = -0.0012;
  lamp.shadow.normalBias = R * 0.0016;
  lamp.target.position.copy(c);
  scene.add(lamp, lamp.target);

  const opt = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, samples: 4 };
  const one = new THREE.WebGLRenderTarget(w, h, opt);
  const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { t: { value: one.texture }, k: { value: 1 / passes } },
      vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
      fragmentShader: "uniform sampler2D t; uniform float k; varying vec2 v; void main(){ gl_FragColor=texture2D(t,v)*k; }",
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true,
    }),
  );
  const flat = new THREE.Scene();
  flat.add(quad);
  const fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  r.setClearColor(0x000000, 0);
  r.setRenderTarget(sum);
  r.clear();
  const rand = rng(17);
  const k = new THREE.Vector3(...keyDir).normalize();
  const parts = [[0.42, 0], [0.42, 1], [0.16, 2]];
  for (let i = 0; i < passes; i++) {
    const u = (i + 0.5) / passes;
    const kind = u < parts[0][0] ? 0 : u < parts[0][0] + parts[1][0] ? 1 : 2;
    const d = new THREE.Vector3(rand.gauss(), rand.gauss(), rand.gauss());
    if (kind === 0) d.multiplyScalar(0.2).add(k);
    else if (kind === 1) {
      d.normalize();
      d.y = Math.abs(d.y) * 0.9 + 0.05;
      d.z = Math.abs(d.z) + 0.1;
    } else d.multiplyScalar(0.25).add(new THREE.Vector3(1, 0.15, -0.1));
    d.normalize();
    lamp.position.copy(c).addScaledVector(d, R * 2);
    lamp.color.set(kind === 0 ? warm : kind === 1 ? cold : 0x4c66ff);
    lamp.intensity = kind === 0 ? 7.2 * key : kind === 1 ? 2.6 * dome : 7 * rim;
    r.setRenderTarget(one);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(scene, cam);
    r.setRenderTarget(sum);
    r.autoClear = false;
    r.render(flat, fc);
    r.autoClear = true;
  }
  const px = new Float32Array(w * h * 4);
  r.readRenderTargetPixels(sum, 0, 0, w, h, px);
  r.setRenderTarget(null);
  one.dispose();
  sum.dispose();
  // tone: filmic shoulder, then sRGB
  const img = new ImageData(w, h);
  const film = (x) => {
    const v = Math.max(0, x);
    const m = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14);
    return 255 * Math.min(1, m) ** (1 / 2.2);
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [s, t] = [((h - 1 - y) * w + x) * 4, (y * w + x) * 4];
      const a = Math.min(1, px[s + 3]);
      const inv = a > 0.003 ? 1 / a : 0;
      for (let c2 = 0; c2 < 3; c2++) img.data[t + c2] = film(px[s + c2] * inv);
      img.data[t + 3] = a * 255;
    }
  return img;
}

/**
 * Pull a render into the house palette: shadows sink to midnight, lights go to
 * bone, and only strongly warm passages keep their gold.
 */
export function grade(img, { shadow = [10, 13, 42], light = [246, 241, 228], amount = 0.42, contrast = 1.12, gold = 1 } = {}) {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    let [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    const warm = Math.max(0, Math.min(1, (r - b) / 90)) * gold;
    const k = amount * (1 - warm * 0.75);
    const m = l * l * (3 - 2 * l);
    r += (shadow[0] + (light[0] - shadow[0]) * m - r) * k;
    g += (shadow[1] + (light[1] - shadow[1]) * m - g) * k;
    b += (shadow[2] + (light[2] - shadow[2]) * m - b) * k;
    d[i] = (r - 118) * contrast + 118;
    d[i + 1] = (g - 118) * contrast + 118;
    d[i + 2] = (b - 118) * contrast + 118;
  }
  return img;
}

/** 2D sketch pad in plate units. */
export function sketch(w, h, draw) {
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d", { willReadFrequently: true });
  draw(g);
  return g.getImageData(0, 0, w, h);
}
/** Per-pixel field: f(x, y) returns [r, g, b, a?] in 0..255. */
export function field(w, h, f) {
  const img = new ImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [r, g, b, a = 255] = f(x, y);
      const i = (y * w + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = a;
    }
  return img;
}
/** Draw `top` over `under`. */
export function over(under, ...tops) {
  const c = new OffscreenCanvas(under.width, under.height);
  const g = c.getContext("2d", { willReadFrequently: true });
  for (const img of [under, ...tops]) {
    const t = new OffscreenCanvas(img.width, img.height);
    t.getContext("2d").putImageData(img, 0, 0);
    g.drawImage(t, 0, 0);
  }
  return g.getImageData(0, 0, under.width, under.height);
}
