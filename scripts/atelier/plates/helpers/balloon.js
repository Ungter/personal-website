// The balloon: painted silk over a real envelope, net, ring, basket, passenger.
import { blend, P } from "../../palette.js";
import { noise2, rng } from "../../painter.js";
import { ball, group, lathe, material, place, ring, rod, sketch, surface, THREE, tube, V } from "../../studio.js";
import { blade, flat, flesh, on as spot } from "./botany.js";
import { clamp, lin, smooth } from "./pigment.js";
import { pulls } from "./pulls.js";

const TAU = Math.PI * 2;
const GORES = 16;
const [CX, CY, R] = [200, 200, 172];

/** u runs crown to mouth. Returns [radius, y]. */
const profile = (u) => {
  if (u < 0.46) {
    const a = (u / 0.46) * (Math.PI / 2);
    return [R * Math.sin(a), CY - R * Math.cos(a)];
  }
  const t = (u - 0.46) / 0.54;
  return [36 + (R - 36) * (0.5 + 0.5 * Math.cos(Math.PI * t ** 1.22)), CY + 226 * t];
};
const on = (u, a, off = 0) => {
  const [r, y] = profile(u);
  return [CX + Math.sin(a) * (r + off), y, Math.cos(a) * (r + off)];
};

/** Embroidered silk, painted flat: x is the angle (180 degrees wide), y runs crown to mouth. */
function silk() {
  const [W, H] = [1920, 1500];
  const gore = W / 8;
  const r = rng(61);
  return sketch(W, H, (g) => {
    const Y = (u) => u * H;
    const [gold, straw, navy, ultra, bone] = ["#b9832f", "#e2c27a", "#141d58", "#2c44b8", "#e9e2d2"];
    for (let i = -1; i < 9; i++) {
      const dark = i % 2 === 0;
      const x = i * gore;
      g.fillStyle = dark ? "#2a40ae" : bone;
      g.fillRect(x, 0, gore + 1, H);
      // woven stripes and sprigs inside the gore
      for (let k = 1; k < 6; k++) {
        g.fillStyle = dark ? (k % 2 ? "#1d2f92" : "#4a62d0") : k % 2 ? "#c9c6d2" : "#d9b9b4";
        g.globalAlpha = 0.55;
        g.fillRect(x + (gore * k) / 6 - 5, 0, k === 3 ? 16 : 8, H);
      }
      g.globalAlpha = 1;
      for (const [u, s] of [[0.15, 0.5], [0.22, 0.74], [0.3, 0.95], [0.73, 0.9], [0.81, 0.8], [0.88, 0.7]]) sprig(g, x + gore / 2, Y(u), 58 * s, dark ? straw : ultra, dark ? bone : navy);
      // seam: tape, then two rows of stitches
      g.fillStyle = dark ? navy : "#8d8fb4";
      g.fillRect(x - 9, 0, 18, H);
      g.strokeStyle = straw;
      g.lineWidth = 4;
      for (const o of [-13, 13]) {
        g.setLineDash([15, 10]);
        g.beginPath();
        g.moveTo(x + o, 0);
        g.lineTo(x + o, H);
        g.stroke();
      }
      g.setLineDash([]);
    }
    // crown rosette, belt of medallions, valance, mouth
    band(g, W, Y(0), Y(0.085), navy, straw);
    band(g, W, Y(0.395), Y(0.6), "#17216a", gold);
    band(g, W, Y(0.94), H, "#7a4c26", straw);
    for (let x = 0; x < W; x += 30) {
      g.fillStyle = x % 60 ? gold : "#4a62d0";
      g.beginPath();
      g.arc(x, Y(0.412), 8, 0, 7);
      g.arc(x + 15, Y(0.584), 8, 0, 7);
      g.fill();
    }
    for (let i = 0; i <= 8; i++) {
      medallion(g, i * gore + gore / 2 - gore, Y(0.497), 92, i, r);
      scroll(g, i * gore, Y(0.497), 52, straw, "#8c9ae6");
    }
    for (let i = -1; i < 9; i++)
      for (const [o, drop, c, edge] of [[0, 118, "#b98a92", straw], [0.5, 84, "#e6dcc8", gold]]) {
        const [a, b, y] = [(i + o) * gore, (i + o + 1) * gore, Y(0.6)];
        for (let k = 0; k < 7; k++) {
          const f = 1 - k / 7;
          g.fillStyle = k % 2 ? c : blendHex(c, "#3d2a5e", 0.35);
          g.beginPath();
          g.moveTo(a, y);
          g.quadraticCurveTo((a + b) / 2, y + drop * 2 * f, b, y);
          g.fill();
        }
        g.strokeStyle = edge;
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(a, y);
        g.quadraticCurveTo((a + b) / 2, y + drop * 2, b, y);
        g.stroke();
        for (let k = 1; k < 16; k++) {
          const t = k / 16;
          const [x, yy] = [a + (b - a) * t, y + 4 * drop * t * (1 - t)];
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(x, yy);
          g.lineTo(x + r.gauss() * 4, yy + 22);
          g.stroke();
        }
        g.fillStyle = gold;
        g.beginPath();
        g.ellipse(a, y + 34, 11, 34, 0, 0, 7);
        g.fill();
      }
    // patches, darns and rubbed places
    for (let i = 0; i < 9; i++) {
      const [x, y, s] = [r() * W, r.range(0.1, 0.92) * H, r.range(24, 52)];
      g.save();
      g.translate(x, y);
      g.rotate(r.gauss());
      g.globalAlpha = 0.75;
      g.fillStyle = r.pick(["#8c86b0", "#c8a87c", "#3f58c0", "#d9cfc4"]);
      g.fillRect(-s, -s * 0.7, s * 2, s * 1.4);
      g.globalAlpha = 1;
      g.strokeStyle = navy;
      g.lineWidth = 4;
      g.setLineDash([9, 8]);
      g.strokeRect(-s, -s * 0.7, s * 2, s * 1.4);
      g.restore();
    }
  });
}
const blendHex = (a, b, t) => `rgb(${blend(a, b, t).map(Math.round).join(",")})`;
function band(g, W, a, b, tone, edge) {
  g.fillStyle = tone;
  g.fillRect(0, a, W, b - a);
  g.fillStyle = edge;
  for (const y of [a, b - 10]) g.fillRect(0, y, W, 10);
  g.fillStyle = "#8c9ae6";
  for (const y of [a + 16, b - 20]) g.fillRect(0, y, W, 4);
}
function sprig(g, x, y, s, a, b) {
  for (let i = 0; i < 8; i++) {
    g.save();
    g.translate(x, y);
    g.rotate((i / 8) * TAU);
    g.fillStyle = i % 2 ? a : b;
    g.beginPath();
    g.ellipse(0, -s * 0.52, s * (i % 2 ? 0.1 : 0.17), s * (i % 2 ? 0.34 : 0.46), 0, 0, 7);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#c8922e";
  g.beginPath();
  g.arc(x, y, s * 0.17, 0, 7);
  g.fill();
}
function scroll(g, x, y, s, a, b) {
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.strokeStyle = sy > 0 ? a : b;
    g.lineWidth = 7;
    g.beginPath();
    for (let i = 0; i <= 30; i++) {
      const t = (i / 30) * 7;
      const k = s * 0.62 * (1 - i / 36);
      g.lineTo(x + sx * (s * 0.1 + Math.cos(t + 3.1) * k * 0.6 + s * 0.3), y + sy * (s * 0.7 + Math.sin(t + 3.1) * k));
    }
    g.stroke();
  }
}
function medallion(g, x, y, s, i, r) {
  const disc = (k, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x, y, s * k * 0.94, s * k * 1.12, 0, 0, 7);
    g.fill();
  };
  disc(1.12, "#6e4a26");
  disc(1.05, "#d9ab55");
  disc(0.92, "#7a5228");
  disc(0.86, ["#d9c9c4", "#101850", "#8da3d8"][((i % 3) + 3) % 3]);
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * TAU;
    g.fillStyle = "#f0dca8";
    g.beginPath();
    g.arc(x + Math.cos(a) * s * 0.92, y + Math.sin(a) * s * 1.1, 5, 0, 7);
    g.fill();
  }
  const kind = ((i % 3) + 3) % 3;
  if (kind === 1) {
    g.fillStyle = "#f0e6c8";
    g.beginPath();
    g.arc(x, y, s * 0.52, 0.7, 5.2);
    g.arc(x + s * 0.26, y - s * 0.08, s * 0.42, 5, 1, true);
    g.fill();
    for (let k = 0; k < 9; k++) g.fillRect(x + r.range(-0.6, 0.6) * s, y + r.range(-0.8, 0.8) * s, 7, 7);
  } else {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      const l = s * (k % 2 ? 0.5 : 0.76);
      g.fillStyle = kind ? (k % 2 ? "#f6f0e0" : "#2338a8") : k % 2 ? "#a8702c" : "#2c44b8";
      g.beginPath();
      g.moveTo(x + Math.cos(a - 0.19) * s * 0.2, y + Math.sin(a - 0.19) * s * 0.2);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 1.1);
      g.lineTo(x + Math.cos(a + 0.19) * s * 0.2, y + Math.sin(a + 0.19) * s * 0.2);
      g.fill();
    }
    g.fillStyle = "#e2c27a";
    g.beginPath();
    g.arc(x, y, s * 0.24, 0, 7);
    g.fill();
  }
}

const span = Math.PI * 1.08;
/**
 * The silk by hand: long pulls down every gore, then each thing embroidered on
 * it in the strokes it was sewn with. Lines are given on the flat cloth of
 * `silk()` and land on the envelope, so their colour and light are the study's.
 */
export function embroider(b, f) {
  const { r } = b;
  const [cw, ch] = [1920, 1500];
  const gore = cw / 8;
  const land = ([x, y]) => spot(f, y / ch, ((x / cw - 0.5) * Math.PI) / span + 0.5);
  const sew = (pts, width, how = {}) => {
    const k = pts.length >> 1;
    const [m, n] = [pts[Math.max(0, k - 1)], pts[Math.min(pts.length - 1, k + 1)]];
    const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
    const [ox, oy] = [(-(n[1] - m[1]) / l) * width * 0.5, ((n[0] - m[0]) / l) * width * 0.5];
    const [p, q] = [land([pts[k][0] + ox, pts[k][1] + oy]), land([pts[k][0] - ox, pts[k][1] - oy])];
    const wide = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (wide > 0.8) b.stroke(f, pts.map(land), wide, { turn: 400, jitter: 9, least: 1.2, ...how });
  };
  const line = (x0, y0, x1, y1, n = 5) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  const arc = (x, y, rx, ry, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });

  b.coat(f, { w: 20, len: [5, 10], gap: 0.66, tol: 30, turn: 120, streaks: 1, jitter: 9 });
  b.coat(f, { w: 9, len: [5, 12], gap: 0.95, tol: 78, turn: 115, streaks: 0.4, jitter: 11 });
  b.mend(f, [11, 6]);
  // seams, and the thread down either side of them
  for (let i = 0; i <= 8; i++)
    for (const [y0, y1] of [[0.09, 0.39], [0.62, 0.93]])
      for (let k = 0; k < 2; k++) {
        const [a, z] = [y0 + ((y1 - y0) * k) / 2, y0 + ((y1 - y0) * (k + 1.25)) / 2].map((v) => Math.min(y1, v) * ch);
        sew(line(i * gore, a, i * gore, z), 26, { tint: "#141d58", mix: 0.55 });
        for (const o of [-16, 16]) if (r() < 0.7) sew(line(i * gore + o, a + r() * 60, i * gore + o, z - r() * 90), 9, { gain: 14, least: 5 });
      }
  // sprigs: a pull for every petal
  for (let i = 0; i < 8; i++)
    for (const [u, s] of [[0.15, 0.5], [0.22, 0.74], [0.3, 0.95], [0.73, 0.9], [0.81, 0.8], [0.88, 0.7]]) {
      const [x, y, k] = [(i + 0.5) * gore, u * ch, 58 * s];
      for (let j = 0; j < 8; j++) {
        const [a, reach] = [(j / 8) * TAU - Math.PI / 2, k * (j % 2 ? 0.88 : 1.04)];
        sew(line(x + Math.cos(a) * k * 0.1, y + Math.sin(a) * k * 0.1, x + Math.cos(a) * reach, y + Math.sin(a) * reach, 3), k * (j % 2 ? 0.34 : 0.48), { tint: i % 2 ? (j % 2 ? "#2c44b8" : "#141d58") : j % 2 ? "#e2c27a" : "#e9e2d2", mix: 0.62 });
      }
      sew(line(x - k * 0.14, y, x + k * 0.14, y, 1), k * 0.3, { tint: "#c8922e", mix: 0.5 });
    }
  // the belt
  for (const [y, w] of [[0.41, 52], [0.45, 80], [0.5, 90], [0.55, 80], [0.585, 50]]) for (let x = -20; x < cw; x += r.range(150, 230)) sew(line(x, y * ch, x + r.range(200, 320), y * ch), w, { tint: r.pick(["#17216a", "#101850", "#1d2f92"]), mix: 0.5, streaks: 0.5 });
  for (const [y, w, gain] of [[0.395, 18, 10], [0.6, 18, 6], [0.41, 5, 0], [0.587, 5, 0]]) for (let x = -20; x < cw; x += r.range(190, 280)) if (w > 9 || r() < 0.6) sew(line(x, y * ch, x + r.range(170, 270), y * ch), w, { gain, least: 4, tint: w > 9 ? "#c8922e" : "#8c9ae6", mix: 0.35 });
  for (let i = 0; i < 8; i++) {
    const [x, y, s] = [(i + 0.5) * gore, 0.497 * ch, 92];
    const kind = ((i + 1) % 3 + 3) % 3;
    for (let k = -2; k <= 2; k++) sew(line(x + k * s * 0.32, y - s * (0.92 - Math.abs(k) * 0.16), x + k * s * 0.32 + r.gauss() * 6, y + s * (0.92 - Math.abs(k) * 0.16)), s * 0.44, { streaks: 0.6 });
    if (kind === 1) {
      sew(arc(x - s * 0.02, y, s * 0.4, s * 0.42, 5.1, 1.1), s * 0.26, { tint: "#f0e6c8", mix: 0.4 });
      for (let k = 0; k < 4; k++) sew([[x + r.range(0, 0.6) * s, y + r.range(-0.7, 0.7) * s]].flatMap(([a, c]) => [[a, c], [a + 6, c + 9]]), 11, { tint: "#f0e6c8", mix: 0.7 });
    } else {
      for (let k = 0; k < 16; k++) {
        const [a, l] = [(k / 16) * TAU, s * (k % 2 ? 0.52 : 0.8)];
        sew(line(x + Math.cos(a) * s * 0.18, y + Math.sin(a) * s * 0.18, x + Math.cos(a) * l, y + Math.sin(a) * l * 1.1, 2), s * 0.13, { tint: kind ? (k % 2 ? "#f6f0e0" : "#2338a8") : k % 2 ? "#a8702c" : "#2c44b8", mix: 0.5, least: 2 });
      }
      sew(line(x - 10, y - 6, x + 12, y + 6, 1), s * 0.46, { tint: "#e2c27a", mix: 0.5 });
    }
    // the frame in four pulls, dark under gold
    const turn = r.range(0, TAU);
    for (let k = 0; k < 3; k++) sew(arc(x, y, s * 1.1, s * 1.3, turn + k * 2.1, turn + k * 2.1 + 2.3), s * 0.13, { tint: "#4a2f22", mix: 0.5, least: 4 });
    for (let k = 0; k < 4; k++) sew(arc(x, y, s * 0.95, s * 1.12, turn + k * 1.57, turn + k * 1.57 + r.range(1.75, 2.2)), s * r.range(0.16, 0.26), { tint: k % 2 ? "#d9ab55" : "#e8c98a", mix: 0.4, streaks: 0.6, least: 3 });
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) sew(arc((i + 1) * gore + sx * 22, y + sy * 36, 15, 28, sx > 0 ? 3.1 : 0, sx > 0 ? 3.1 + sy * 4.4 : -sy * 4.4), 10, { tint: sy > 0 ? "#e2c27a" : "#8c9ae6", mix: 0.5, least: 3 });
  }
  // the valance: every fold hangs from one tassel to the next
  for (const [o, drop, edge] of [[0, 118, "#e2c27a"], [0.5, 84, "#c8922e"]])
    for (let i = -1; i < 8; i++) {
      const [a, y] = [(i + o) * gore, 0.6 * ch];
      const hang = (d) => Array.from({ length: 9 }, (_, k) => { const t = 0.03 + (0.94 * k) / 8; return [a + gore * t, y + 4 * d * t * (1 - t) + 4]; });
      for (const k of [0.3, 0.62, 0.94]) sew(r() < 0.5 ? hang(drop * k) : hang(drop * k).reverse(), drop * 0.38, { streaks: 0.4, jitter: 13, turn: 170 });
      sew(r() < 0.6 ? hang(drop) : hang(drop).reverse(), r.range(10, 17), { tint: edge, mix: 0.6, least: 4 });
      for (let k = 1; k < 7; k++) { const t = (k + r.range(-0.3, 0.3)) / 7; const v = y + 4 * drop * t * (1 - t); sew(line(a + gore * t, v, a + gore * t + r.gauss() * 6, v + r.range(20, 34), 2), 9, { tint: edge, mix: 0.4, least: 2 }); }
      sew(line(a, y + 4, a + r.gauss() * 4, y + 70, 3), 26, { tint: "#c8922e", mix: 0.4 });
    }
  // gathers at the mouth
  for (let x = 0; x < cw; x += r.range(22, 46)) sew(line(x, 0.94 * ch, x + r.gauss() * 8, ch * r.range(0.98, 1), 3), r.range(16, 34), { jitter: 16 });
}

function envelope() {
  const cloth = silk();
  const n = noise2(71);
  const angle = (v) => (v - 0.5) * span;
  const o = surface((u, v) => {
    const a = angle(v);
    const [r, y] = profile(u);
    const seam = Math.abs(Math.cos((a * GORES) / 2));
    const low = smooth(0.6, 1, u);
    const crease = 0.02 * n.fbm(a * 3, u * 3, 3) + 0.03 * low * Math.sin(a * 26 + 5 * n(u * 4, a * 2)) + 0.014 * smooth(0.45, 0.15, u) * n(a * 14, u * 5) - 0.02 * smooth(0.25, 0, seam) * (1 + n(u * 14, a * 2));
    const k = r * (1 + 0.045 * seam ** 0.7 + crease);
    return [CX + Math.sin(a) * k, y + 2 * n(a * 3, u * 6), Math.cos(a) * k];
  }, 380, 560, flesh({ map: null, roughness: 0.62, envMapIntensity: 0.4 }), (u, v) => {
    const a = angle(v);
    const x = clamp((a / Math.PI + 0.5) * cloth.width + 3 * n(u * 30, a * 12), 0, cloth.width - 1) | 0;
    const y = clamp(u * cloth.height, 0, cloth.height - 1) | 0;
    const i = (y * cloth.width + x) * 4;
    let c = [cloth.data[i], cloth.data[i + 1], cloth.data[i + 2]];
    // sun-bleached crown, soot and damp toward the mouth
    c = blend(c, "#cfd3e4", 0.34 * smooth(0, 0.35, n.fbm(a * 2.4 + 5, u * 5, 4)) * smooth(0.7, 0, u));
    c = blend(c, "#4a3f78", 0.36 * smooth(0.05, 0.42, n.fbm(a * 3 - 5, u * 4, 4)));
    c = blend(c, "#3a2438", 0.2 * smooth(0.86, 1, u));
    c = blend(c, "#e0a44e", 0.42 * smooth(0.6, 0.98, u) * smooth(1.5, 0.1, Math.abs(a - 0.1)));
    const fill = 1 + 0.75 * smooth(0.55, 0.8, u);
    return lin(c.map((q) => fill * q * (0.86 + 0.34 * n(a * 60, u * 90) * 0.5)));
  });
  o.userData.pen = { kind: "silk", nu: 380, nv: 560 };
  return o;
}

function net(ropes) {
  const rope = flat(0xa99a86);
  const cord = flat(0x4a4672);
  const parts = [];
  const line = (f, r, m) => parts.push(tube(Array.from({ length: 22 }, (_, i) => f(i / 21)), r, m, { sides: 6, seg: 66 }));
  for (let i = -8; i <= 8; i++) {
    const a = ((i * TAU) / GORES);
    if (Math.abs(a) > 1.65) continue;
    line((t) => on(0.02 + 0.38 * t, a, 5), 0.85, rope);
    if (Math.abs(a) < 1.5) {
      const run = (g) => Array.from({ length: 11 }, (_, k) => g(k / 10));
      ropes.push([...run((t) => on(0.02 + 0.38 * t, a, 6)), 1.2]);
      for (const s of [-1, 1]) ropes.push([...run((t) => on(0.1 + 0.3 * t, clamp(a + s * t * 2 * (TAU / GORES), -1.55, 1.55), 7)), 0.9]);
    }
    for (const s of [-1, 1]) line((t) => on(0.1 + 0.3 * t, a + s * t * 2 * (TAU / GORES), 6), 0.6, cord);
    const [x, y, z] = on(0.605, a, 6);
    const foot = [CX + Math.sin(a) * 28, 454, Math.cos(a) * 28];
    if (Math.abs(a) < 1.6) ropes.push([[x, y, z], foot, 1.6]);
    parts.push(rod([x, y, z], foot, 0.85, rope), ball(x, y, 3.2, material("gold"), z));
  }
  return parts;
}

function car() {
  const gold = material("gold");
  const canes = [flat(0x9a7038), flat(0xb98a4a), flat(0x7c5630), flat(0xc9a468), flat(0x6a5570)];
  const r = rng(88);
  const n = noise2(4);
  const wall = (y) => 33 + 5 * Math.sin(((y - 506) / 48) * 1.3) - 5 * ((y - 506) / 48) ** 2;
  const at = (a, y, off = 0) => {
    // rounded oblong plan
    const [c, s] = [Math.sin(a), Math.cos(a)];
    const k = (wall(y) + off) / (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (1 / 3.2);
    return [CX + c * k, y, s * k * 0.8];
  };
  const weave = Array.from({ length: 13 }, (_, i) => {
    const y = 510 + i * 3.4;
    return tube(Array.from({ length: 60 }, (_, k) => {
      const a = (k / 60) * TAU;
      return at(a, y + n(a * 3, i) * 0.8, 1.5 * Math.sin(a * 15 + i * Math.PI));
    }), 1.9 * r.range(0.85, 1.15), r.pick(canes), { closed: true, sides: 7, seg: 240 });
  });
  const stakes = Array.from({ length: 30 }, (_, i) => rod(at((i / 30) * TAU, 507, 0), at((i / 30) * TAU + r.gauss() * 0.02, 553, 0), 1.1, r.pick(canes)));
  const rim = [507, 511, 553].flatMap((y, i) => [0, Math.PI].map((ph) => tube(Array.from({ length: 80 }, (_, k) => {
    const a = (k / 80) * TAU;
    const [x, yy, z] = at(a, y, 2 + Math.cos(a * 22 + ph) * 1.4);
    return [x, yy + Math.sin(a * 22 + ph) * 1.6, z];
  }), i === 1 ? 1.4 : 2.2, i === 1 ? gold : flat(0x5a3a3a), { closed: true, sides: 7, seg: 320 })));
  const lines = [-0.75, -0.3, 0.3, 0.75, 2.5, -2.5].map((a) => rod([CX + Math.sin(a * 1.6) * 28, 454, Math.cos(a) * 20], at(a, 507, 1), 1, flat(0xb4a48c)));
  const bag = (a, y, k) => {
    const [x, , z] = at(a, 515, 8);
    return group(rod(at(a, 508, 3), [x, y, z], 0.7, flat(0x4a4672)), lathe(x, [[1.5, y - 2], [3, y + 1], [2, y + 3], [6 * k, y + 8], [7.4 * k, y + 15], [6 * k, y + 20], [1, y + 21]], flat(r.pick([0x8f86a4, 0xb4a184, 0x6a6f9c])), { z, seg: 24 }), ring(x, y + 3, 2.6, 0.7, gold, z));
  };
  const bags = [[-1.15, 522, 1], [-0.62, 528, 0.9], [-0.16, 524, 1.05], [0.42, 530, 0.95], [0.9, 521, 1], [1.3, 527, 0.85]].map((b) => bag(...b));
  const rug = blade([[176, 508, 46], [177, 520, 48], [178, 534, 47], [177, 546, 45]], () => 9, { cup: 0.05, wave: 0.14, waves: 2, nu: 40, nv: 24, tone: (u, s) => (Math.abs(s) > 0.8 || u > 0.92 ? blend(P.ochre, P.straw, 0.3) : Math.abs(((u * 4) % 1) - 0.5) + Math.abs(s) * 0.5 < 0.32 ? blend(P.bone, P.blush, 0.4) : blend(P.ultramarine, P.plum, u)) });
  const flag = group(rod([231, 512, 10], [247, 462, 12], 1.1, gold), ball(247.500, 460.500, 2.2, gold, 12), blade([[246, 466, 12], [262, 462, 20], [280, 470, 8], [300, 462, 14]], (t) => 8 * (1 - t * 0.72), { cup: 0, wave: 0.5, waves: 1.4, nu: 44, nv: 14, tone: (u, s) => (Math.abs(s) < 0.26 ? blend(P.bone, P.straw, 0.3) : s < 0 ? blend(P.cobalt, P.navy, 0.3) : blend(P.ochre, P.sienna, 0.3)) }));
  const coat = flat(0x141a44);
  const gent = group(
    lathe(191, [[2, 486], [7, 492], [11, 500], [12, 516]], coat, { seg: 24 }),
    ball(191, 483, 5.2, flat(0xd8b6a4), 2),
    lathe(191, [[5.400, 465], [5.100, 471], [4.900, 477.500], [8.600, 478.500], [8.600, 479.600], [1, 479.600]], flat(0x0d1236), { smooth: false, seg: 28, z: 1 }),
    ring(191, 477, 5.1, 0.7, gold),
    rod([197, 492, 9], [203, 484, 14], 2, coat), rod([196, 483, 9], [214, 477, 15], 1.5, gold, 2.4),
    blade([[188, 489, 8], [181, 494, 6], [172, 490, 2], [166, 496, 0]], (t) => 2.6 - t, { cup: 0.1, wave: 0.4, nu: 20, nv: 6, tone: () => blend(P.blush, P.rose, 0.4) }),
  );
  const hook = group(tube([[166, 512, 30], [156, 530, 34], [158, 552, 34], [154, 562, 34]], 0.8, flat(0x9a8c78), { sides: 6 }), rod([154, 560, 34], [153, 571, 34], 1.2, gold), [-1, 1].map((s) => tube([[153, 571, 34], [153 + s * 5, 572, 34], [153 + s * 8, 566, 34]], (t) => 1.3 - t * 0.7, gold, { sides: 8 })));
  const burner = group(lathe(CX, [[1, 436], [4, 440], [13, 444], [15, 450], [9, 455], [3, 458]], gold, { seg: 32 }), place(ring(0, 0, 28, 2.4, gold), CX, 454, 0, Math.PI / 2 + 0.16), ball(CX, 438, 6, flat(0xffe6a0), 6));
  return group(weave, stakes, rim, lines, bags, rug, flag, gent, hook, burner);
}

export function air() {
  const tilt = new THREE.Group();
  const ropes = [];
  tilt.add(group(envelope(), net(ropes)));
  // seen a little from below, so the belts bow upward
  const pivot = new THREE.Group();
  tilt.position.set(-CX, CY, 0);
  pivot.add(tilt);
  pivot.position.set(CX, -CY, 0);
  pivot.rotation.x = -0.13;
  const warm = (g) => {
    g.globalCompositeOperation = "source-atop";
    const glow = (x, y, r, c) => {
      const f = g.createRadialGradient(x, y, 0, x, y, r);
      c.forEach(([t, v]) => f.addColorStop(t, v));
      g.fillStyle = f;
      g.fillRect(0, 0, 400, 580);
    };
    glow(196, 436, 124, [[0, "rgba(255,206,120,.85)"], [0.25, "rgba(226,150,66,.55)"], [0.6, "rgba(200,120,60,.2)"], [1, "rgba(200,120,60,0)"]]);
    glow(200, 432, 16, [[0, "rgba(255,246,214,1)"], [1, "rgba(255,214,130,0)"]]);
  };
  const model = group(pivot);
  model.updateMatrixWorld(true);
  // cordage: a slack dark pull for every rope, and light caught here and there along it
  const cords = (res) => {
    const r = rng(19);
    const work = pulls();
    const beads = [];
    for (const rope of ropes) {
      const width = rope.at(-1) * res;
      const pts = rope.slice(0, -1).map((p) => V(...p).applyMatrix4(tilt.children[0].matrixWorld)).map((p) => [p.x * res, -p.y * res]);
      const at = (t) => { const k = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1))); const s = t * (pts.length - 1) - k; return [0, 1].map((c) => pts[k][c] + (pts[k + 1][c] - pts[k][c]) * s); };
      const run = (a, z, o) => Array.from({ length: 6 }, (_, i) => at(a + ((z - a) * i) / 5).map((v) => v + o));
      const way = r() < 0.5 && pts.length > 2 ? (t) => 1 - t : (t) => t;
      for (const [a, z] of [[0, 0.62], [0.42, 1]]) work.lay(run(way(a), way(z), 0.6), "#1b1c4c", width * r.range(1.1, 1.5));
      for (let t = r.range(0, 0.1); t < 0.92; ) {
        const z = Math.min(1, t + r.range(0.2, 0.45));
        work.lay(run(way(t), way(z), -0.3), width > 1.5 ? r.pick(["#d8c39a", "#e6d6b4", "#b99a68"]) : r.pick(["#8f86a4", "#a9a2c0"]), width * r.range(0.6, 0.95));
        t = z + r.range(-0.03, 0.1);
      }
      if (pts.length === 2) beads.push(pts[0]);
    }
    for (const [x, y] of beads) {
      work.lay([[x + 0.8, y - 2], [x + 0.8, y + 4]], "#3a2438", 8);
      work.lay([[x, y - 2.5], [x, y + 2.5]], "#c8922e", 7);
      work.lay([[x - 1.5, y - 2], [x - 0.5, y]], "#f6e2ae", 3);
    }
    // below the ring: the car's own lines, the flagstaff and the grapnel rope
    const spars = [
      ...[-0.75, -0.3, 0.3, 0.75].map((a) => [[CX + Math.sin(a * 1.6) * 28, 454], [CX + Math.sin(a) * 33, 508], "#cdbb98", 2]),
      [[231, 512], [246.5, 463], "#c8922e", 2.4], [[166, 512], [156, 530], [158, 552], [154, 562], "#9a8c78", 1.6], [[154, 560], [153, 571], "#c8922e", 2.6],
      [[153, 571], [158, 572], [161, 566], "#c8922e", 2], [[153, 571], [148, 572], [145, 566], "#c8922e", 2],
    ];
    for (const spar of spars) {
      const [tone, width] = spar.slice(-2);
      const pts = spar.slice(0, -2).map((q) => q.map((v) => v * res));
      const run = pts.length > 2 ? pts : [0, 0.5, 1].map((t) => [0, 1].map((c) => pts[0][c] + (pts[1][c] - pts[0][c]) * t));
      work.lay(run.map(([x, y]) => [x + 0.8, y + 0.5]), "#3a2a4e", width * res * 1.3);
      work.lay([...run].reverse(), tone, width * res * 0.9);
    }
    return work.svg();
  };
  return { model, silk: tilt.children[0].children[0], warm, cords, basket: car() };
}
