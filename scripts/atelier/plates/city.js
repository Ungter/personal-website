import { ACCENT, blend, P, plate, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { material, over, sketch } from "../studio.js";
import { accentField, alpha, ashlar, css, dialed, exposeRow, follow, kit, paintTile, pulled, raise, recolour, rim, shade, trace } from "./city-kit.js";
import clock from "./city-clock.js";

const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const mats = (over = {}, plain = false) => {
  const map = ashlar(210, 7, 4);
  const stone = (color) => {
    const m = material("stone", { color, ...(plain ? {} : { map }), bumpMap: map, bumpScale: plain ? 1 : 2.4 });
    m.userData.span = 210;
    return m;
  };
  const slate = ashlar(150, 5, 9);
  const roof = material("stone", { color: 0x5662a0, ...(plain ? {} : { map: slate }), bumpMap: slate, bumpScale: plain ? 1.2 : 3, roughness: 0.6 });
  roof.userData.span = 150;
  return {
    wall: stone(0x7f8cc4), trim: stone(0xb4bfe8), roof, iron: material("iron", { roughness: 0.6 }), pot: stone(0x9a86a8), gold: material("gold"),
    lit: [0.3, 0.5, 0.8].map((k) => material("glow", { emissive: 0xf0a83c, emissiveIntensity: k })), dark: material("ink", { color: 0x04061a }), face: material("glow", { emissive: 0xf2d690, emissiveIntensity: 0.75 }),
    glass: material("glow", { emissive: 0x4a68b8, emissiveIntensity: 0.22 }), ...over,
  };
};
const cold = { warm: 0xb9cbff, cold: 0x5f74d8, keyDir: [-0.92, 0.5, 0.3], env: 0.5, dome: 0.5, rim: 0.5, passes: 56 };

/** A plume leaving a stack at (x, y): long pulls that swell as they bend away on the wind, broad and quiet first. */
const plume = (r, x, y, len, tones, dir = 1) => {
  const n = noise2((x * 7) | 0);
  const spine = [];
  for (let [px, py, s] = [x, y, 0]; s <= len; s += 5) {
    const t = s / len;
    spine.push([px, py]);
    [px, py] = [px + dir * (2 + t * 6) + n(s / 40, 3) * 3, py - 4.4 * (1 - t * 0.6) + n(s / 34, 9) * 3];
  }
  const list = [];
  const last = spine.length - 1;
  for (const [count, from, to, lw, a] of [[7, 0, 0.75, [10, 17], 0.24], [12, 0, 0.9, [4, 9], 0.34], [9, 0.05, 0.9, [1.5, 3.5], 0.55]])
    for (let i = 0; i < count; i++) {
      const start = Math.round(r.range(from, to) ** 1.5 * last);
      const stop = Math.min(last, start + Math.max(4, Math.round(last * r.range(0.16, 0.4))));
      const [lane, lead] = [r.gauss(), r.gauss() * 0.5];
      const pts = spine.slice(start, stop + 1).filter((_, k, l) => k % 3 === 0 || k === l.length - 1).map(([px, py], k, l) => { const t = (start + (k / l.length) * (stop - start)) / last; const off = (lane + lead * (k / l.length)) * (2 + t * 24); return [px + off * 0.5, py + off]; });
      list.push([r.pick(tones), r.range(...lw) * (0.55 + (start / last) * 0.9) * Math.min(1, len / 160 + 0.25), pts, a * r.range(0.8, 1.2)]);
    }
  return list;
};
/** Spots of a mask that touch within `gap` px, as boxes in tile units. */
const spots = (f, W, H, pad, level, gap = 2) => {
  const near = new Uint8Array(f.length);
  for (let y = gap; y < H - gap; y++) for (let x = gap; x < W - gap; x++) if (f[y * W + x] > level) for (let v = -gap; v <= gap; v++) for (let u = -gap; u <= gap; u++) near[(y + v) * W + x + u] = 1;
  const out = [];
  for (let s = 0; s < near.length; s++) {
    if (near[s] !== 1) continue;
    const [stack, b] = [[s], { x0: 1e9, y0: 1e9, x1: 0, y1: 0, n: 0 }];
    near[s] = 2;
    while (stack.length) {
      const i = stack.pop();
      const [x, y] = [i % W, (i / W) | 0];
      if (f[i] > level) Object.assign(b, { x0: Math.min(b.x0, x), y0: Math.min(b.y0, y), x1: Math.max(b.x1, x + 1), y1: Math.max(b.y1, y + 1), n: b.n + 1 });
      for (const j of [i - 1, i + 1, i - W, i + W]) if (near[j] === 1) { near[j] = 2; stack.push(j); }
    }
    const mid = (b.x0 + b.x1) / 2 - pad;
    if (mid >= 0 && mid < W - pad * 2) out.push({ x: mid, y0: b.y0, y1: b.y1, w: b.x1 - b.x0, h: b.y1 - b.y0, n: b.n });
  }
  return out;
};
/** A lit rose: petals flicked out from the middle. */
const rose = (r, { x, y0, y1, w, h }, [body, light], bar) => Array.from({ length: 8 }, (_, i) => {
  const at = (a, k) => [x + (Math.cos(a) * w * k) / 2, (y0 + y1) / 2 + (Math.sin(a) * h * k) / 2];
  const a = (i / 8) * Math.PI * 2 + r.gauss() * 0.1;
  return [[r.pick([body, body, light]), w * r.range(0.26, 0.34), [at(a, 1), at(a + 0.05, 0.2)]], [bar, 1.5, [at(a + 0.39, 0.16), at(a + 0.39, 1.06)]]];
}).flat();
/** A lit window: a loaded dab down the pane, met by a short one from the sill. `bar` is the tone of its glazing bars. */
const pane = (r, { x, y0, y1, w, h }, [body, light], bar) => {
  const list = [];
  const n = Math.max(1, Math.round(w / 15));
  for (let i = 0; i < n; i++) {
    const [cx, q] = [x - w / 2 + (w * (i + 0.5)) / n, w / n];
    const s = r.gauss() * q * 0.1;
    list.push([body, q * r.range(0.95, 1.1), [[cx + s, y1 - h * 0.02], [cx - s, y0 + h * 0.1]]]);
    list.push([r() < 0.4 ? light : body, q * r.range(0.9, 1.05), [[cx - s, y0 + h * 0.2], [cx + s, y1 + h * 0.06]]]);
    if (h > 13) list.push([light, q * r.range(0.4, 0.62), [[cx + r.gauss() * q * 0.25, y0 + h * 0.3], [cx + r.gauss() * q * 0.25, y1 - h * 0.06]]]);
  }
  if (h > 30) for (let i = 0; i < 4; i++) { const u = x + r.range(-0.36, 0.36) * w; list.push([i % 2 ? light : "#a26d26", w * r.range(0.07, 0.14), [[u, y0 + h * r.range(0.15, 0.4)], [u + r.gauss() * 1.5, y0 + h * r.range(0.7, 1)]]]); }
  if (bar && w > 6 && h > 8) list.push([bar, r.range(1.2, 2), [[x + r.gauss() * 0.6, y0 - 1], [x + r.gauss() * 0.6, y1 + 2]]], [bar, r.range(1.2, 1.8), [[x - w * 0.55, y0 + h * 0.45 + r.gauss() * 0.6], [x + w * 0.6, y0 + h * 0.45 + r.gauss() * 0.6]]]);
  return list;
};
/** Draw on a pad that repeats every `w` px. */
const wrapped = (W, h, w, pad, draw) =>
  sketch(W, h, (g) => {
    for (const dx of [-w, 0, w]) {
      g.save();
      g.translate(pad + dx, 0);
      draw(g);
      g.restore();
    }
  });

export default {
  ...clock,

  "city-far"() {
    const [w, h, res, pad] = [3000, 420, 1.2, 100];
    const [W, H, PW, PP] = [(w + pad * 2) * res, h * res, w * res, pad * res];
    const layers = [
      { seed: 31, top: "#2d45a8", body: "#4a5fbc", foot: "#a9a2d0", make: (K, r) => {
        const out = [];
        for (let x = 0; x < w; x += r.range(46, 92)) {
          const t = r.range(70, 215);
          const s = r();
          out.push(s < 0.36 ? K.steeple(x, h, r.range(24, 38), t) : s < 0.62 ? K.turret(x, h, r.range(20, 34), t + 30) : s < 0.74 ? K.stack(x, h, 7, t + 20) : K.block(x - 40, h, r.range(70, 120), r.range(130, 200)));
        }
        out.push(K.domed(2220, h, 190, 92), K.domed(640, h, 150, 126));
        return out;
      } },
      { seed: 12, top: "#16246f", body: "#2b3e97", foot: "#b9a8c8", make: (K, r) => [
        K.steeple(70, h, 46, 60), K.nave(190, h, 220, 190), K.turret(330, h, 34, 140), K.block(350, h, 120, 130),
        K.bridge(430, 960, h, 128), K.gasworks(1010, h, 120, 190), K.stack(1096, h, 9, 118), K.stack(1130, h, 8, 146),
        K.steeple(1240, h, 60, 34, { clock: true }), K.block(1270, h, 160, 150), K.turret(1450, h, 40, 110), K.domed(1610, h, 230, 48),
        K.block(1720, h, 130, 128), K.steeple(1880, h, 40, 84), K.steeple(1950, h, 40, 92), K.nave(2070, h, 200, 176), K.turret(2190, h, 36, 128),
        K.block(2200, h, 180, 140), K.stack(2400, h, 9, 126), K.gasworks(2490, h, 110, 170), K.steeple(2600, h, 52, 50), K.block(2620, h, 150, 146), K.turret(2790, h, 42, 116), K.block(2810, h, 190, 120),
      ] },
      { seed: 5, top: "#0b1340", body: "#182468", foot: "#a894bc", make: (K, r) => {
        const out = [K.steeple(410, h, 58, 88), K.turret(462, h, 40, 168), K.steeple(1385, h, 40, 134), K.steeple(1790, h, 66, 66), K.turret(1850, h, 44, 150), K.turret(1738, h, 38, 170), K.steeple(2330, h, 46, 112), K.steeple(2920, h, 60, 72), K.turret(2972, h, 38, 158), K.turret(2874, h, 36, 176)];
        for (let x = 6; x < w - 10; ) {
          const k = r.range(26, 54);
          if (x > 1150 && x < 1290) {
            x = 1290;
            continue;
          }
          if (r() < 0.62) out.push(K.house(x + k / 2, h, k, r.range(88, 142), { p: 0.16 }));
          else out.push(K.block(x, h, k * 1.9, r.range(84, 128), { p: 0.14 }));
          x += k * (out.length % 3 ? 1.2 : 1.75);
        }
        return out;
      } },
    ];
    const n = noise2(9);
    const tile = (f) => (x, y) => { const X = (((x - PP) % PW) + PW) % PW; const t = X / PW; return f(X, y) * (1 - t) + f(X - PW, y) * t; };
    const cloud = tile((x, y) => n.fbm(x / 210, y / 62, 5));
    const fleck = tile((x, y) => n.fbm(x / 26, y / 40, 3));
    // mist: ultramarine air, a blush bank, then the deep blue the page continues
    const mist = ramp([[0, "#26389a"], [0.32, "#5f70cc"], [0.55, "#a9a3d6"], [0.7, "#c9adbe"], [0.82, "#6f70b4"], [0.93, "#1f2c78"], [1, "#111a55"]]);
    const air = (x, y) => { const t = (y / H - 0.42) / 0.58; return mist(Math.max(0, Math.min(1, t + cloud(x, y) * 0.3 * Math.min(1, (1 - t) * 5)))); };
    const parts = [];
    let count = 0;
    let study = sketch(W, H, () => {});
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      if (y < H * 0.4) continue;
      const c = air(x, y);
      study.data.set([...c, 255], i);
    }
    const base = paintTile(study, PP, { brush: true, layers: [{ w: 68, len: [4, 8], tol: 0, gap: 0.6, jitter: 5, bristles: 5 }, { w: 25, len: [5, 13], tol: 24, gap: 0.98, jitter: 8, bristles: 2 }], accents: [P.violet, P.blush, P.cobalt, P.periwinkle, P.teal], accentRate: 0.26, accentMix: 0.3, seed: 5, flow: (x, y) => cloud(x, y) * 0.9, flowWeight: 1.4, quant: 9 });
    parts.push(`<mask id="cfm"><rect width="${PW}" height="${H}" fill="url(#cfg)"/></mask><g mask="url(#cfm)">${base.body}</g><mask id="cfn"><rect width="${PW}" height="${H}" fill="url(#cfd)"/></mask><g mask="url(#cfn)">`);
    count += base.count;
    for (const [i, L] of layers.entries()) {
      const r = rng(L.seed);
      const K = kit(mats(), r);
      const img = exposeRow(L.make(K, r), w, h, { pad, res, bays: 6, ...cold });
      const [ft, fb] = [0.34 + i * 0.07, 0.86];
      const lamps = new Float32Array(W * H);
      recolour(img, (l, x, y, c) => {
        const warm = c[0] > c[2] + 30 && c[0] > 90;
        const t = sm(ft, fb, y / H + cloud(x, y) * 0.07);
        let k = blend(blend(L.top, L.body, sm(0.2, 0.6, y / H)), P.void, Math.max(0, 0.5 - l * 2.2) * 0.7);
        k = blend(k, i === 2 ? P.periwinkle : P.ash, sm(0.24, 0.75, l) * (0.55 - t * 0.3));
        if (fleck(x, y) > 0.18) k = blend(k, P.violet, 0.22);
        if (warm) lamps[y * W + x] = 1; // drawn on afterwards; a brush this broad would smear them
        k = blend(k, air(x, y), t ** 1.5 * 0.97);
        return [...k, c[3]];
      });
      study = over(study, img);
      // what the mist and the next row cover is not worth painting
      const seen = new ImageData(img.data.slice(), W, H);
      for (let y = Math.round(H * 0.64); y < H; y++) for (let x = 0; x < W; x++) if (y / H > 0.75 + i * 0.05 + fleck(x, 0) * 0.16) seen.data[(y * W + x) * 4 + 3] = 0;
      const p = paintTile(seen, PP, {
        brush: true, layers: [{ w: 22, len: [2, 4], tol: 0, gap: 0.84, jitter: 7, bristles: 2 }, { w: 9, len: [3, 9], tol: i === 0 ? 100 : 78, gap: 1.5, jitter: 9, bristles: 1 }], edge: 0.36,
        accents: [P.violet, P.cobalt, P.teal, P.periwinkle, P.blush], accentRate: 0.24, accentMix: 0.24, seed: 7 + i, sigma: 4, flow: (x, y) => Math.PI / 2 + fleck(x, y) * 1.6, flowWeight: 0.4, detail: (x, y) => (y > H * 0.7 ? 2.6 : 1), quant: 12,
      });
      count += p.count;
      parts.push(
        `<linearGradient id="cf${i}" x1="0" y1="0" x2="0" y2="${H}" gradientUnits="userSpaceOnUse"><stop offset=".2" stop-color="${L.top}"/><stop offset=".62" stop-color="${L.body}"/><stop offset=".84" stop-color="${L.foot}" stop-opacity="0"/></linearGradient>`,
        `<path fill="url(#cf${i})" d="${trace(alpha(img), W, H * 0.84, 120, { dx: -PP, eps: 0.8 })}"/>`,
        p.body,
      );
      const pen = rng(60 + i);
      const lit = K.dials[0];
      const line = (sign, level, tone, over) => follow(img, PP, accentField(img, 6, sign, 0.7), level, tone, { bottom: H * 0.72, thick: [1.5, 6], square: (y) => (y > H * 0.5 ? 0.4 : 0.1), ...over }).map((q) => [...q, 0.85]);
      parts.push(
        pulled(K.spires.flatMap((q) => raise(img, PP, res, q, pen, { rows: [[0, 3, 0.55], [0.35, 2, 0.5]], tune: (c, u) => (c[0] > c[2] + 10 ? null : shade(c, (u < 0 ? 12 : -6) + pen.gauss() * 6)) })), PW),
        pulled(line(-1, 14, ["#24388f", "#101a58", "#070c2c"][i], { seed: 2 + i, min: 34, slender: 2, long: [24, 110], floor: 0.44 }), PW, 400),
        pulled(line(1, 19, ["#6f83d6", "#6478cf", "#5b70cc"][i], { seed: 12 + i, min: 24, slender: 1.6, long: [24, 130], floor: 0.42 }), PW, 400),
      );
      if (i) parts.push(pulled(spots(lamps, W, Math.round(H * 0.72), PP, 0.5).filter((q) => q.n > 9 && !(lit && Math.hypot(q.x / res - lit.x, (q.y0 + q.y1) / 2 / res - lit.y) < lit.R * 1.3)).flatMap((q) => pane(pen, q, ...(i === 2 ? [["#c08a30", "#e0b45e"], "#33305e"] : [["#a98a78", "#c8a890"]]))), PW));
      if (lit) parts.push(pulled(dialed(lit, res, pen, ["#8d7486", "#b0937f", "#d0b49c", "#26347c"]), PW));
      // breath of the river: long thin veils over the feet of this row, so that each melts into the next
      const veils = [];
      for (let q = 0; q < 32 + i * 14; q++) {
        const [x, y, long] = [pen() * PW, H * (0.58 + i * 0.055 + pen() ** 1.2 * 0.2), pen.range(110, 420)];
        const [tilt, sway, c] = [pen.gauss() * 7, pen.gauss() * 9, blend(air(x + PP, y), pen.pick(["#c9b4cc", "#8f9be0", "#dcb9bd", L.body]), pen.range(0.1, 0.5))];
        veils.push([css(c, 9), pen.range(5, 26), [[x, y], [x + long * 0.33, y + sway], [x + long * 0.68, y + sway * 0.4 + tilt], [x + long, y + tilt]], pen.range(0.16, 0.42)]);
      }
      parts.push(pulled(veils, PW));
    }
    // currents drawn along the bank and the water, light over dark and dark over light
    const pen = rng(8);
    const currents = Array.from({ length: 200 }, () => {
      const [x, y, long] = [pen() * PW, H * pen.range(0.72, 0.965), pen.range(60, 320)];
      const c = shade(blend(air(x + PP, y + pen.gauss() * H * 0.045), pen.pick([P.violet, P.blush, P.cobalt, P.periwinkle]), pen.range(0, 0.22)), pen.gauss() * 12);
      const [tilt, sway] = [pen.gauss() * 6 + cloud(x + PP, y) * long * 0.2, pen.gauss() * 6];
      return [css(c, 9), pen.range(2, 13), [[x, y], [x + long * 0.35, y + sway], [x + long * 0.7, y + sway * 0.4 + tilt * 0.8], [x + long, y + tilt]], pen.range(0.45, 0.85)];
    });
    const head = `<linearGradient id="cfg" x1="0" y1="0" x2="0" y2="1"><stop offset=".44" stop-color="#000"/><stop offset=".62" stop-color="#999"/><stop offset=".76" stop-color="#fff"/></linearGradient><linearGradient id="cfd" x1="0" y1="0" x2="0" y2="1"><stop offset=".62" stop-color="#fff"/><stop offset=".86" stop-color="#000"/></linearGradient><linearGradient id="cfb" x1="0" y1="0" x2="0" y2="1"><stop offset=".8" stop-color="#111a55" stop-opacity="0"/><stop offset=".985" stop-color="#111a55"/></linearGradient>`;
    return { svg: plate(w, h, res, head, ...parts, `</g>${pulled(currents, PW)}<rect width="${PW}" height="${H}" fill="url(#cfb)"/>`), study, count };
  },

  "city-near"() {
    const [w, h, res, pad] = [3200, 560, 1.25, 100];
    const [W, H, PW, PP] = [(w + pad * 2) * res, h * res, w * res, pad * res];
    const r = rng(77);
    const K = kit(mats(), r);
    const b = h - 10;
    const rows = [
      K.steeple(120, b, 74, 60, { p: 0.4 }), K.nave(300, b, 330, 300, { z: 0, p: 0.5 }), K.turret(478, b, 50, 196), K.block(490, b, 200, 214, { p: 0.4 }),
      K.house(716, b, 62, 190, { z: 20 }), K.house(780, b, 54, 220), K.house(836, b, 60, 178, { z: 24 }), K.glasshouse(1020, b, 330, 236, { z: 60 }), K.block(890, b, 250, 250, { z: -60, p: 0.2 }),
      K.turret(1216, b, 58, 176), K.steeple(1320, b, 92, 22, { clock: true, p: 0.45 }), K.block(1350, b, 210, 210, { p: 0.5 }), K.turret(1580, b, 48, 222),
      K.stack(1640, b, 13, 118, { z: -50 }), K.stack(1694, b, 12, 152, { z: -50 }), K.house(1636, b, 74, 200), K.house(1712, b, 66, 172, { z: 20 }), K.house(1776, b, 56, 214),
      K.domed(1990, b, 350, 70, { z: 0, p: 0.45 }), K.house(2200, b, 62, 184, { z: 26 }), K.block(2180, b, 180, 238, { z: -30 }), K.house(2264, b, 58, 160, { z: 30 }),
      K.steeple(2400, b, 60, 116, { p: 0.4 }), K.nave(2530, b, 230, 236, { p: 0.5 }), K.steeple(2664, b, 60, 128), K.turret(2734, b, 54, 208),
      K.block(2750, b, 220, 206, { p: 0.45 }), K.gasworks(2890, b, 170, 330, { z: -80 }), K.house(2996, b, 66, 212, { z: 18 }), K.house(3060, b, 58, 186), K.turret(3126, b, 54, 230), K.house(3172, b, 58, 160, { z: 30 }), K.block(3100, b, 130, 240, { z: -40 }),
    ];
    for (let x = 0; x < w; x += r.range(54, 100)) rows.push(r() < 0.6 ? K.house(x + 25, b, r.range(44, 64), r.range(66, 112), { z: 100, p: 0.34 }) : K.block(x, b, r.range(80, 120), r.range(54, 90), { z: 96, p: 0.32 }));
    const lit = exposeRow(rows, w, h, { pad, res, bays: 8, ...cold, key: 1.1, dome: 0.62, passes: 64 });
    const n = noise2(23);
    const tile = (f) => (x, y) => { const X = (((x - PP) % PW) + PW) % PW; const t = X / PW; return f(X, y) * (1 - t) + f(X - PW, y) * t; };
    const soot = tile((x, y) => n.fbm(x / 60, y / 130, 4));
    const tint = tile((x, y) => n.fbm(x / 130, y / 90, 3));
    const tone = ramp([[0, "#050717"], [0.1, "#0a1030"], [0.2, "#121c55"], [0.32, "#20338a"], [0.46, "#425bbd"], [0.64, "#93a5e6"], [0.85, "#e2e7f5"]]);
    recolour(lit, (l, x, y, c) => {
      const t = y / H;
      if (c[0] > c[2] + 24 && c[0] > 80) return [...blend(blend(P.ochre, P.gold, sm(0.4, 0.75, l)), P.sienna, Math.max(0, soot(x, y) * 1.6)), c[3]];
      let k = tone(Math.max(0, Math.min(1, (l * 1.15 + soot(x, y) * 0.16 - 0.02) * (1.08 - t * 0.34))));
      k = blend(k, tint(x, y) > 0 ? P.violet : P.teal, Math.min(0.32, Math.abs(tint(x, y)) * 0.8) * (0.4 + l));
      return [...blend(k, P.void, sm(0.84, 0.97, t)), c[3]];
    });
    const veg = wrapped(W, H, PW, PP, (g) => {
      const q = rng(5);
      for (let x = 0; x < PW; x += q.range(3, 8)) {
        const y = H * 0.955 + Math.min(0, n.fbm(x / 70, 4, 3)) * 0 - Math.max(0, Math.sin((x / PW) * Math.PI * 2 * 9 + 2 * Math.sin((x / PW) * Math.PI * 2 * 4))) * q.range(10, 42);
        g.fillStyle = q.pick(["#070a1e", "#090d28", "#0b1133", "#0a1230"]);
        g.beginPath();
        g.ellipse(x, y + 14, q.range(5, 15), q.range(9, 20), q.gauss(), 0, 7);
        g.fill();
      }
      g.fillStyle = P.void;
      g.fillRect(0, H * 0.968, PW + 1, H);
    });
    const air = rng(14);
    const smoke = [[1640, 116, 230], [1694, 150, 200], [596, 280, 110], [1440, 292, 120], [2836, 296, 130], [838, 330, 90], [2260, 262, 110], [3066, 330, 90]].flatMap(([x, y, len]) => plume(air, x * res, y * res, len * res, ["#5768b8", "#8c9ae6", "#6a5fa8", "#a99ac0", "#7f8bd4"]));
    const img = over(lit, veg);
    // lamps are set by hand afterwards; the coats see only the dark they hang in
    const dark = new ImageData(img.data.slice(), W, H);
    for (let i = 0; i < dark.data.length; i += 4) if (img.data[i] > img.data[i + 2] + 8) dark.data.set([20, 28, 74], i);
    const p = paintTile(dark, PP, {
      brush: true, layers: [{ w: 26, len: [2, 5], tol: 0, gap: 0.8, jitter: 8, bristles: 3 }, { w: 11, len: [3, 7], tol: 50, gap: 1.05, jitter: 11, bristles: 2 }, { w: 5.5, len: [3, 8], tol: 92, gap: 1.55, jitter: 9, bristles: 1 }], edge: 0.34,
      accents: ACCENT.night, accentRate: 0.28, accentMix: 0.42, seed: 3, sigma: 3.4, flow: (x, y) => Math.PI / 2 + tint(x, y) * 1.3, flowWeight: 0.35, detail: (x, y) => (y > H * 0.86 ? 2.4 : 1), quant: 12,
    });
    const pen = rng(31);
    const roofs = K.spires.flatMap((s) => raise(img, PP, res, s, pen, { tune: (c, u) => (c[0] > c[2] + 10 ? null : shade(blend(c, pen.pick([P.violet, P.navy, P.teal]), pen.range(0, 0.2)), (u < -0.2 ? 14 : -4) + pen.gauss() * 9)) }));
    const glow = new Float32Array(W * H);
    for (let i = 0; i < glow.length; i++) glow[i] = img.data[i * 4 + 3] > 100 ? img.data[i * 4] - img.data[i * 4 + 2] : -99;
    const dial = K.dials[0];
    const windows = spots(glow, W, H * 0.95, PP, 30).filter((b) => b.n > 9 && Math.hypot(b.x / res - dial.x, (b.y0 + b.y1) / 2 / res - dial.y) > dial.R * 1.3).flatMap((b) => {
      const dusk = sm(0.72, 0.95, b.y1 / H);
      return (b.w > 20 && b.h < b.w * 1.4 ? rose : pane)(pen, b, [pen.pick(["#d0922f", "#dba541", "#c8892c"]), "#f0c766"].map((c) => css(blend(c, "#3a2430", dusk * 0.6), 6)), "#120e22");
    });
    // lights that are not lamps
    const cool = accentField(img, 7, 1, 0.9);
    for (let i = 0; i < cool.length; i++) cool[i] = glow[i] > 4 ? -99 : cool[i] * (1.05 - 0.5 * sm(0.35, 0.95, i / W / H) + 0.6 * soot(i % W, (i / W) | 0));
    const line = (f, level, tone, over) => pulled(follow(img, PP, f, level, tone, { bottom: H * 0.92, square: (y) => (y > H * 0.5 ? 0.4 : 0.1), ...over }), PW, 400);
    const body = [
      pulled(smoke, PW),
      `<path fill="#090e2b" d="${trace(alpha(img), W, H, 120, { dx: -PP })}"/>`,
      p.body,
      pulled(roofs, PW),
      line(accentField(img, 7, -1, 1), 15, "#050719", { seed: 2, min: 40, slender: 2.4, long: [24, 110], thick: [2, 7], floor: 0.44 }),
      `<path fill="#8f5a20" d="${trace(glow, W, H * 0.93, 30, { dx: -PP, min: 6 })}"/>`,
      pulled([...windows, ...dialed(dial, res, pen, ["#a26d26", "#dba541", "#f4d684", "#0b0a1c"])], PW),
      line(cool, 17, "#3a51ae", { seed: 3, min: 40, slender: 2.4, long: [24, 110], thick: [2, 7], floor: 0.44 }),
      line(cool, 36, "#8095e6", { seed: 4, min: 14, long: [30, 150], floor: 0.42, thick: [1.5, 6], load: 0.88 }),
      line(cool, 66, "#dfe6fa", { seed: 5, min: 9, long: [30, 120], floor: 0.42, mix: 0.16, thick: [1.5, 4.5], load: 0.8 }),
    ];
    return { svg: plate(w, h, res, ...body, `<linearGradient id="cng" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#070a1e" stop-opacity="0"/><stop offset=".6" stop-color="#070a1e" stop-opacity=".72"/><stop offset=".96" stop-color="#070a1e"/></linearGradient><path fill="url(#cng)" d="M0 ${H * 0.78}h${PW}V${H}H0z"/>`), study: img, count: p.count };
  },

  "city-etch"() {
    const [w, h, res, pad] = [2600, 380, 1.25, 100];
    const [W, H, PW, PP] = [(w + pad * 2) * res, h * res, w * res, pad * res];
    const n = noise2(41);
    const tile = (f) => (x, y) => { const X = (((x - PP) % PW) + PW) % PW; const t = X / PW; return f(X, y) * (1 - t) + f(X - PW, y) * t; };
    const wash = tile((x, y) => n.fbm(x / 170, y / 90, 4));
    const over2 = { lit: material("ink", { color: 0x3a4a86 }), dark: material("ink", { color: 0x2c3a74 }), glass: material("glow", { emissive: 0xaebbe0, emissiveIntensity: 0.6 }), face: material("glow", { emissive: 0xffffff }), gold: material("stone") };
    // courses of stone would only clutter lines this fine: the walls stay plain, a little darker to make up for the joints
    const quiet = mats({}, true);
    for (const m of [quiet.wall, quiet.trim, quiet.pot, quiet.roof]) m.color.multiplyScalar(0.78);
    Object.assign(over2, { wall: quiet.wall, trim: quiet.trim, pot: quiet.pot, roof: quiet.roof });
    const rows = [
      { seed: 8, tone: [[0, "#6d7fa8"], [0.3, "#90a3c4"], [0.6, "#b3c0d6"], [1, "#d3dae8"]], ink: "#4a5c98", make: (K, r) => {
        const out = [K.steeple(300, h, 48, 30), K.steeple(980, h, 40, 60), K.domed(1240, h, 190, 60), K.steeple(1860, h, 52, 24, { clock: true }), K.steeple(2440, h, 42, 56), K.bridge(1990, 2380, h, 110), K.stack(700, h, 8, 96), K.stack(734, h, 7, 120)];
        for (let x = 0; x < w; x += r.range(66, 116)) out.push(r() < 0.45 ? K.turret(x, h, r.range(26, 38), r.range(90, 170)) : K.block(x, h, r.range(80, 130), r.range(130, 200)));
        return out;
      } },
      { seed: 19, tone: [[0, "#7d8bb4"], [0.18, "#bcc5da"], [0.36, "#e6e8ee"], [0.6, "#f8f6f0"], [1, "#fffdf8"]], ink: "#3f4f86", make: (K, r) => [
        K.steeple(90, h, 56, 62), K.nave(230, h, 230, 210), K.turret(366, h, 40, 128), K.block(384, h, 150, 140), K.house(562, h, 46, 128), K.house(610, h, 44, 150), K.house(656, h, 48, 118),
        K.domed(850, h, 270, 44), K.house(1012, h, 46, 134), K.block(1036, h, 130, 122), K.turret(1186, h, 42, 118), K.steeple(1290, h, 66, 20), K.nave(1420, h, 230, 196), K.turret(1552, h, 40, 140),
        K.glasshouse(1690, h, 220, 160, { z: 30 }), K.block(1580, h, 240, 168, { z: -40 }), K.house(1826, h, 48, 140), K.house(1876, h, 46, 120), K.house(1916, h, 46, 104), K.steeple(1960, h, 50, 84, { clock: true }), K.block(1984, h, 170, 130), K.turret(2170, h, 42, 110),
        K.nave(2290, h, 200, 176), K.steeple(2420, h, 58, 52), K.house(2476, h, 46, 132), K.block(2496, h, 110, 118), K.turret(2590, h, 38, 142),
      ] },
    ];
    const parts = [];
    let study = sketch(W, H, () => {});
    let count = 0;
    for (const [i, L] of rows.entries()) {
      const r = rng(L.seed);
      const K = kit(mats(over2), r);
      const img = exposeRow(L.make(K, r), w, h, { pad, res, bays: 6, passes: 56, warm: 0xffffff, cold: 0xdfe6ff, keyDir: [-0.7, 0.6, 0.6], key: 0.9, dome: 1.1, rim: 0.2, env: 0.5 });
      const tone = ramp(L.tone);
      recolour(img, (l, x, y, c) => {
        let k = tone(Math.max(0, Math.min(1, l * 1.25 + wash(x, y) * 0.3 - 0.1)));
        k = blend(k, wash(x + 400, y) > 0 ? "#c7bfd4" : "#a8bcd6", Math.min(0.4, Math.abs(wash(x + 400, y)) * 0.9));
        return [...blend(k, i ? "#f1f0ee" : "#c5cfe4", sm(0.6, 1, y / H) * 0.5), c[3]];
      });
      study = over(study, img);
      const p = paintTile(img, PP, {
        brush: true, layers: [{ w: 21, len: [2, 6], tol: 0, gap: 0.78, jitter: 7, bristles: 2 }, { w: 8, len: [3, 8], tol: 56, gap: 1.35, jitter: 8, bristles: 1 }], edge: 0.36,
        accents: [P.periwinkle, P.blush, "#b7a9cc", "#9fc0cc", P.chalk], accentRate: 0.2, accentMix: 0.35, seed: 4 + i, sigma: 3, flow: (x, y) => Math.PI / 2 + wash(x, y) * 1.4, flowWeight: 0.4, detail: (x, y) => (y > H * 0.7 ? 2.4 : 1), quant: 12,
      });
      count += p.count;
      const pen = rng(90 + i);
      // the foot is dragged away with a dry brush: flicks of nothing, up into the wash
      const gone = [];
      for (let q = 0; q < 420; q++) {
        const [x, d] = [pen() * PW, pen() ** 0.7];
        const y = H * (0.5 + 0.52 * d + wash(x + PP, H * 0.8) * 0.16);
        gone.push(["#000000", pen.range(2, 5 + d * 9), [[x, y + pen.range(10, 34)], [x + pen.gauss() * 4, y], [x + pen.gauss() * 7, y - pen.range(14, 50)]], pen() < 0.6 ? 1 : 0.5]);
      }
      const ink = (f, level, tone, a, over) => follow(img, PP, f, level, tone, { bottom: H * 0.92, mix: 0.2, square: (y) => (y > H * 0.5 ? 0.5 : 0.1), ...over }).map((q) => [...q, a]);
      parts.push(
        `<mask id="ce${i}"><rect width="${PW}" height="${H}" fill="url(#ceg)"/>${pulled(gone, PW)}</mask><g mask="url(#ce${i})"><path fill="${i ? "#e6e8f0" : "#94a5cf"}" d="${trace(alpha(img), W, H, 120, { dx: -PP })}"/>${p.body}`,
        pulled(ink(accentField(img, 7, 1, 0.7), 14, "#fffdf6", 0.85, { seed: 40 + i, min: 24, slender: 2.2, long: [24, 130], thick: [1.5, 3.6], floor: 0.44 }), PW, 400),
        pulled(ink(accentField(img, 5, -1, 0.6), i ? 14 : 13, L.ink, i ? 0.62 : 0.52, { seed: 50 + i, min: 12, slender: 2, long: [24, 130], thick: [1, 3.5], floor: 0.42, mix: 0.3 }), PW, 400),
        pulled(ink(rim(img), 70, L.ink, 0.72, { seed: 60 + i, min: 5, long: [30, 170], thick: [1, 2.5], floor: 0.5, load: 0.75 }), PW, 400),
        K.dials.length ? pulled(dialed(K.dials[0], res, pen, ["#d5dbe8", "#eef0f4", "#ffffff", "#6674aa"]), PW) : "",
        `</g>`,
      );
    }
    const head = `<linearGradient id="ceg" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#fff"/><stop offset=".8" stop-color="#999"/><stop offset=".98" stop-color="#000"/></linearGradient>`;
    return { svg: plate(w, h, res, head, ...parts), study, count };
  },
};
