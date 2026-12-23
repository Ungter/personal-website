// One bird, three wingbeats. The body is drawn from the same seed each time.
import { P } from "../../palette.js";
import { rng } from "../../painter.js";
import { sketch } from "../../studio.js";
import { pigment } from "./pigment.js";

const [W, H, RES] = [130, 104, 6];
const mix = (a, b, t) => a + (b - a) * t;
const bez = (p, t) => {
  let q = p;
  while (q.length > 1) q = q.slice(1).map((b, i) => [mix(q[i][0], b[0], t), mix(q[i][1], b[1], t)]);
  return q[0];
};

/** A single vane: curved spine, blunt tip, sheen along the leading side. */
function vane(g, r, a, b, width, bow, tones) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) || 1;
  const [nx, ny] = [-dy / l, dx / l];
  const mid = [mix(a[0], b[0], 0.55) + nx * bow, mix(a[1], b[1], 0.55) + ny * bow];
  g.fillStyle = r.pick(tones);
  g.beginPath();
  g.moveTo(...a);
  g.quadraticCurveTo(mid[0] + nx * width, mid[1] + ny * width, ...b);
  g.quadraticCurveTo(mid[0] - nx * width, mid[1] - ny * width, ...a);
  g.fill();
  const lines = [["#8ea2ec", 0.5, 0.62, 0.32], ["#05081c", 0.7, -0.5, 0.4], ["#4a66d6", 0.55, 0.2, 0.5]];
  for (const [c, alpha, side, lw] of lines) {
    g.globalAlpha = alpha * r.range(0.5, 1.2);
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(...a);
    g.quadraticCurveTo(mid[0] + nx * width * side, mid[1] + ny * width * side, mix(a[0], b[0], 0.96), mix(a[1], b[1], 0.96));
    g.stroke();
  }
  g.globalAlpha = 1;
}
function wing(g, r, { lead, trail, count, tones, bow, width }) {
  // flight feathers, body outward, so the long primaries lie on top
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    vane(g, r, bez(lead, 0.04 + 0.8 * t), bez(trail, t).map((v) => v + r.gauss() * 0.7), width * mix(1.25, 0.72, t), bow * mix(0.5, 1, t), tones);
  }
  for (const [reach, n, k] of [[0.52, 15, 0.7], [0.3, 17, 0.55], [0.15, 18, 0.42]])
    for (let i = 0; i < n; i++) {
      const t = (i + r.range(0, 0.6)) / n;
      const [a, b] = [bez(lead, t * 0.86), bez(trail, t)];
      vane(g, r, a, [mix(a[0], b[0], reach * r.range(0.85, 1.1)), mix(a[1], b[1], reach * r.range(0.85, 1.1))], width * k, bow * 0.3, tones);
    }
  g.lineCap = "round";
  for (const [c, lw, o] of [["#0a0f2c", 1.5, 0], ["#4a66d6", 0.5, -0.35], ["#8ea2ec", 0.25, -0.5]]) {
    g.strokeStyle = c;
    g.lineWidth = lw;
    g.beginPath();
    for (let i = 0; i <= 20; i++) {
      const [x, y] = bez(lead, i / 20);
      if (i && c !== "#0a0f2c" && r() < 0.2) g.moveTo(x + o, y + o * 0.4);
      else g.lineTo(x + o, y + o * 0.4);
    }
    g.stroke();
  }
}
const INK = ["#0c1230", "#111a48", "#182660", "#0a0e26", "#22357e", "#1b2150"];
const FAR = ["#141a42", "#1c2456", "#262e68", "#10153a"];
const POSE = {
  up: {
    far: { lead: [[82, 49], [98, 36], [96, 16], [80, 3]], trail: [[72, 50], [74, 34], [72, 18], [78, 2]], count: 14, bow: -1.5, width: 3.6 },
    near: { lead: [[80, 53], [86, 30], [68, 12], [24, 4]], trail: [[56, 57], [52, 40], [42, 24], [20, 4]], count: 17, bow: -2.4, width: 3.8 },
  },
  glide: {
    far: { lead: [[83, 51], [100, 46], [106, 32], [101, 18]], trail: [[73, 53], [82, 44], [88, 32], [99, 17]], count: 14, bow: -0.8, width: 3.4 },
    near: { lead: [[80, 55], [88, 68], [72, 86], [34, 92]], trail: [[56, 58], [54, 66], [46, 78], [29, 92]], count: 17, bow: 1.6, width: 3.8 },
  },
  down: {
    far: { lead: [[84, 54], [102, 66], [100, 84], [84, 97]], trail: [[74, 58], [78, 70], [76, 84], [83, 99]], count: 14, bow: 1.5, width: 3.6 },
    near: { lead: [[80, 54], [88, 76], [70, 94], [28, 100]], trail: [[56, 58], [54, 72], [44, 86], [23, 101]], count: 17, bow: 2.4, width: 3.8 },
  },
};

function body(g) {
  const r = rng(77);
  for (const [tip, w, bow] of [[[5, 47], 2, -2.6], [[13, 54], 2.2, -1], [[24, 60], 3, 0], [[26, 64], 3, 0.6], [[15, 71], 2.2, 1.4], [[8, 80], 2, 3]]) vane(g, r, [55, 58.5], tip, w, bow, INK);
  g.fillStyle = "#0e1436";
  g.beginPath();
  g.moveTo(44, 60);
  g.bezierCurveTo(58, 50, 72, 45, 84, 44.5);
  g.bezierCurveTo(89, 41, 97, 41.5, 100, 46.5);
  g.lineTo(108.500, 49.400);
  g.lineTo(100, 51);
  g.bezierCurveTo(96, 58, 84, 65, 70, 65);
  g.bezierCurveTo(60, 65, 50, 63, 44, 60);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "#c9c4cf";
  g.beginPath();
  g.moveTo(46, 62);
  g.bezierCurveTo(62, 60, 80, 60, 92, 53);
  g.lineTo(98, 70);
  g.lineTo(46, 70);
  g.fill();
  g.fillStyle = "#a9663f";
  g.beginPath();
  g.ellipse(97, 52, 6.500, 3.400, -0.300, 0, 7);
  g.fill();
  g.strokeStyle = "#0b1030";
  g.lineWidth = 1.7;
  g.beginPath();
  g.moveTo(88, 60);
  g.quadraticCurveTo(92, 57, 95, 55);
  g.stroke();
  // short plumage strokes laid along the back and belly
  for (let i = 0; i < 420; i++) {
    const [x, y] = [r.range(46, 100), r.range(42, 66)];
    const belly = y > 61 - (x - 50) * 0.13;
    const throat = Math.hypot((x - 97) / 7, (y - 52.500) / 4) < 1;
    g.globalAlpha = r.range(0.35, 0.9);
    g.strokeStyle = throat ? r.pick(["#c8922e", "#8c4a26", "#dcb9bd", "#b87542"]) : belly ? r.pick(["#efe9da", "#a9a6c4", "#dcb9bd", "#8186b4", "#d8d4dc"]) : r.pick(["#0a0e28", "#1f3182", "#3d57d6", "#141d50", "#0a0e28", "#6d86e6", "#2f7f97"]);
    g.lineWidth = r.range(0.4, 1.1);
    const l = r.range(2, 5);
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x - l * 0.5, y + 0.1, x - l, y + l * 0.3);
    g.stroke();
  }
  g.restore();
  g.globalAlpha = 1;
  g.fillStyle = "#04061a";
  g.beginPath();
  g.arc(96, 46.700, 1.350, 0, 7);
  g.fill();
  g.fillStyle = "#f4efe2";
  g.beginPath();
  g.arc(96.400, 46.300, 0.450, 0, 7);
  g.fill();
}

export function swallow(beat, finish) {
  const pose = POSE[beat];
  const img = sketch(W * RES, H * RES, (g) => {
    g.scale(RES, RES);
    wing(g, rng(5), { ...pose.far, tones: FAR });
    body(g);
    wing(g, rng(9), { ...pose.near, tones: INK });
  });
  return finish(W, H, pigment(img, { seed: 3, tones: [P.cobalt, P.teal, P.violet], amount: 0.34, scale: 60, crisp: 0.5, radius: 9, grain: 14 }), {
    layers: [
      { w: 16, len: [2, 7], tol: 0, gap: 0.9, jitter: 9, bristles: 3 },
      { w: 7, len: [3, 10], tol: 40, gap: 1.2, jitter: 11, bristles: 1 },
      { w: 3, len: [3, 14], tol: 84, gap: 1.9, jitter: 9 },
    ],
    accents: [P.cobalt, P.violet, P.teal, P.periwinkle], accentRate: 0.16, accentMix: 0.4, sigma: 4, seed: 5, specks: 160, speckTones: [P.periwinkle, P.void],
  }, { base: "#10173e" });
}
