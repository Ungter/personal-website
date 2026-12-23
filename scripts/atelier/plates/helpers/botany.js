// Petals, blades and stems for the garden plates. Units are plate units.
import { blend, P } from "../../palette.js";
import { noise2 } from "../../painter.js";
import { group, lathe3z, material, place, surface, THREE, tube, V } from "../../studio.js";
import { clamp, lin, smooth } from "./pigment.js";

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
  o.userData.pen = { nu, nv, ...pen };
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
  o.userData.pen = { nu, nv, veins: 13, from: 0.24, to: 0.93, tones: [colours.vein, colours.vein, colours.heart, colours.edge], rim: [colours.edge, colours.heart] };
  return o;
}

/** Pen lines for the bristles, in the study's own pixels. */
export const bristles = (r, fuzz, res, tones) => {
  const by = new Map();
  const q = (v) => Math.round(v * res);
  for (const [x, y, a, b, c, d] of fuzz) {
    const key = `${r.pick(tones)}|${r.pick([0.8, 1, 1.4])}`;
    by.set(key, `${by.get(key) ?? ""}M${q(x)} ${q(y)}q${q(a)} ${q(b)} ${q(c)} ${q(d)}`);
  }
  return `<g fill="none" stroke-linecap="round">${[...by].map(([k, d]) => `<path stroke="${k.split("|")[0]}" stroke-width="${k.split("|")[1]}" d="${d}"/>`).join("")}</g>`;
};

/**
 * Engraver's pass: veins and rims followed along the real surfaces, kept only
 * where nothing stands in front, broken here and there like a scratchy nib.
 */
export function veins(model, r, res) {
  model.updateMatrixWorld(true);
  const solid = [];
  model.traverse((o) => o.isMesh && o.geometry.attributes.position.count > 200 && solid.push(o));
  const ray = new THREE.Raycaster();
  ray.near = 0;
  const down = new THREE.Vector3(0, 0, -1);
  const by = new Map();
  const p = new THREE.Vector3();
  for (const o of solid) {
    const g = o.userData.pen;
    if (!g?.tones) continue;
    const at = (i, j) => p.fromBufferAttribute(o.geometry.attributes.position, i * (g.nv + 1) + j).applyMatrix4(o.matrixWorld);
    const draw = (cells, tone, width) => {
      let run = [];
      const flush = () => {
        const key = `${tone}|${width}`;
        if (run.length > 1) by.set(key, `${by.get(key) ?? ""}M${run[0]}L${run.slice(1).join(" ")}`);
        run = [];
      };
      for (const [i, j] of cells) {
        const c = at(i, j);
        ray.set(new THREE.Vector3(c.x, c.y, 900), down);
        const hit = ray.intersectObjects(solid, false)[0];
        if ((hit && hit.point.z > c.z + 2.5) || r() < 0.04) flush();
        else run.push(`${Math.round(c.x * res)} ${Math.round(-c.y * res)}`);
      }
      flush();
    };
    for (let k = 0; k < g.veins; k++) {
      const j = Math.round(((k + 0.5 + r.gauss() * 0.4) / g.veins) * g.nv);
      const [a, b] = [g.from + r.range(0, 0.16), g.to - r.range(0, 0.3)].map((t) => Math.round(t * g.nu));
      const cells = [];
      for (let i = a; i <= b; i += 5) cells.push([i, Math.max(0, Math.min(g.nv, j))]);
      draw(cells, r.pick(g.tones), r.pick([0.8, 0.8, 1.2, 1.6]));
    }
    if (!g.rim) continue;
    const edge = Array.from({ length: Math.floor(g.nv / 2) + 1 }, (_, j) => [g.nu, j * 2]);
    draw(edge, g.rim[0], 1.4);
    draw(edge.map(([, j]) => [g.nu - 1, j]).filter(() => r() > 0.1), g.rim[1], 0.8);
  }
  // stamens: single touches of the tip of the brush, filaments then pollen
  const dabs = [];
  model.traverse((o) => {
    if (!o.userData.dab) return;
    const { ends, width } = o.userData.dab;
    const [a, z] = ends.map((e) => e.clone().applyMatrix4(o.parent.matrixWorld));
    ray.set(new THREE.Vector3(z.x, z.y, 900), down);
    const hit = ray.intersectObjects(solid, false)[0];
    if (hit && hit.point.z > z.z + 4) return;
    dabs.push({ a, z, width, thick: width > 2, tone: `#${o.material.color.getHexString()}` });
  });
  const pollen = [];
  const coat = (list, tone, width, dx) => {
    const same = new Map();
    for (const e of list) {
      const key = `${tone(e)}|${Math.max(0.6, Math.round(width(e) * res * 2) / 2)}`;
      const at = (p) => `${((p.x + dx) * res).toFixed(1)} ${((dx - p.y) * res).toFixed(1)}`;
      same.set(key, `${same.get(key) ?? ""}M${at(e.a)}L${at(e.z)}`);
    }
    for (const [key, d] of same) pollen.push(`<path stroke="${key.split("|")[0]}" stroke-width="${key.split("|")[1]}" d="${d}"/>`);
  };
  coat(dabs.filter((e) => !e.thick), (e) => e.tone, (e) => e.width, 0);
  const heads = dabs.filter((e) => e.thick);
  for (let k = 0; k < 4; k++) {
    const some = heads.filter((_, q) => q % 4 === k);
    coat(some, () => "#241c3c", (e) => e.width * 1.15, 0.6);
    coat(some, (e) => e.tone, (e) => e.width, 0);
    coat(some.filter(() => r() < 0.45), () => "#f3dca0", (e) => e.width * 0.35, -0.5);
  }
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[...by].map(([k, d]) => `<path stroke="${k.split("|")[0]}" stroke-width="${k.split("|")[1]}" d="${d}"/>`).join("")}${pollen.join("")}</g>`;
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
  const body = surface((u, v) => {
    const [p, d] = [c.getPointAt(u), tan(u)];
    const side = new THREE.Vector3(-d.y, d.x, 0).normalize();
    const up = new THREE.Vector3().crossVectors(d, side);
    const a = v * 6.2832;
    const k = rad(u) * (1 + 0.1 * Math.sin(a * 5));
    return [0, 1, 2].map((q) => p.getComponent(q) + (side.getComponent(q) * Math.cos(a) + up.getComponent(q) * Math.sin(a)) * k);
  }, Math.round(len / 7), 15, bare, (u, v) => {
    const m = n.fbm(u * 9, v * 3, 3);
    return lin(blend(blend(blend(tone[0], tone[1], smooth(-0.2, 0.3, m)), tone[2], smooth(0.05, 0.4, n.fbm(u * 6 + 8, v * 2, 3))), hue, 0.5 * smooth(0.15, 0.45, n.fbm(u * 5 - 5, v * 2, 3))));
  });
  // bristles are too fine for the brush: they go out as pen lines under the paint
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
