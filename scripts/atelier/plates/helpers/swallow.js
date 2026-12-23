// One bird, three wingbeats, every feather one pull of the brush. The body is laid
// from the same seed each time and takes nothing from the wings around it, so it
// is the same stroke for stroke in all three.
import { blend, P, plate } from "../../palette.js";
import { rng } from "../../painter.js";
import { fits, pulls } from "./pulls.js";

const [W, H, RES] = [130, 104, 6];
const mix = (a, b, t) => a + (b - a) * t;
const bez = (p, t) => {
  let q = p;
  while (q.length > 1) q = q.slice(1).map((b, i) => [mix(q[i][0], b[0], t), mix(q[i][1], b[1], t)]);
  return q[0];
};
const hex = (c) => `#${c.map((v) => (Math.max(0, Math.min(15, Math.round(v / 17))) * 17).toString(16).padStart(2, "0")).join("")}`;
const curve = (pts, from = 0, to = 1, n = 6) => Array.from({ length: n + 1 }, (_, i) => bez(pts, mix(from, to, i / n)));
/** Lays a pull given in plate units, `side` units off its own line. */
const lay = (work, pts, tone, width, side = 0) => work.lay(pts.map(([x, y], i) => {
  const [m, n] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]];
  const l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1;
  return [(x - ((n[1] - m[1]) / l) * side) * RES, (y + ((n[0] - m[0]) / l) * side) * RES];
}), typeof tone === "string" ? tone : hex(tone), width * RES);

const INK = ["#0c1230", "#111a48", "#182660", "#0a0e26", "#22357e", "#1b2150"];
const FAR = ["#141a42", "#1c2456", "#262e68", "#10153a"];
const SHEEN = [P.cobalt, P.cobalt, P.teal, P.violet, "#2a45b8"];

/** One vane: pressed at the wing, lifted at the tip, with sheen on its leading side and shade on the other. */
function vane(work, r, a, b, width, bow, tones, { sheen = 1, lit = 0 } = {}) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy) || 1;
  // the brush touches down just inside the arm
  const foot = [a[0] + (dx / l) * width * 0.24, a[1] + (dy / l) * width * 0.24];
  const spine = [foot, [mix(a[0], b[0], 0.55) - (dy / l) * bow, mix(a[1], b[1], 0.55) + (dx / l) * bow], b];
  const base = blend(r.pick(tones), r.pick(SHEEN), lit + r.range(0, 0.42));
  lay(work, curve(spine), base, width);
  if (r() < 0.75 * sheen) lay(work, curve(spine, r.range(0.04, 0.3), r.range(0.62, 0.95), 4), blend(base, r.pick(["#8ea2ec", "#4a66d6", "#4a66d6"]), r.range(0.4, 0.8)), width * r.range(0.12, 0.26), width * r.range(0.14, 0.3));
  if (r() < 0.6 * sheen) lay(work, curve(spine, r.range(0, 0.3), r.range(0.6, 0.9), 4), blend(base, "#05081c", 0.8), width * r.range(0.12, 0.24), -width * r.range(0.16, 0.32));
}

function wing(work, r, { lead, trail, count, tones, bow, width }) {
  // the flesh of the arm, so no light shows between the feathers' feet
  for (const [from, to] of [[0, 0.5], [0.34, 0.8]]) lay(work, curve(lead, from, to).map((p, i, l) => { const q = bez(trail, mix(from, to, i / (l.length - 1))); return [mix(p[0], q[0], 0.1), mix(p[1], q[1], 0.1)]; }), tones[0], 4.5);
  // flight feathers, body outward, so the long primaries lie on top
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    vane(work, r, bez(lead, 0.04 + 0.8 * t), bez(trail, t).map((v) => v + r.gauss() * 0.6), width * mix(1.62, 1, t), bow * mix(0.5, 1, t), tones, { sheen: 1.2 });
  }
  // coverts in three rows, each lying over the last and catching more light
  for (const [reach, n, k, lit] of [[0.56, 13, 1.02, 0.04], [0.34, 14, 0.84, 0.12], [0.18, 14, 0.66, 0.2]])
    for (let i = 0; i < n; i++) {
      const t = (i + r.range(0, 0.6)) / n;
      const [a, b] = [bez(lead, t * 0.88), bez(trail, t)];
      const far = reach * r.range(0.85, 1.15);
      vane(work, r, a, [mix(a[0], b[0], far), mix(a[1], b[1], far)], width * k, bow * 0.3, tones, { sheen: 0.7, lit });
    }
  // the arm: one dark pull from the shoulder to the wrist, one on to the tip, then the light along it
  lay(work, curve(lead, 0, 0.62), "#0a0f2c", 1.9);
  lay(work, curve(lead, 0.42, 1), "#0a0f2c", 1.7);
  for (const [from, to, tone, w] of [[0.04, 0.38, "#4a66d6", 0.9], [0.4, 0.66, "#8ea2ec", 0.6], [0.7, 0.93, "#4a66d6", 0.7]]) lay(work, curve(lead, from, to), tone, w * r.range(0.9, 1.3), -0.25);
}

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


const BODY = new Path2D("M44 60C58 50 72 45 84 44.5C89 41 97 41.5 100 46.5L108.5 49.4L100 51C96 58 84 65 70 65C60 65 50 63 44 60Z");
function body(work) {
  const r = rng(77);
  const g = new OffscreenCanvas(W, H).getContext("2d");
  const solid = (x, y) => g.isPointInPath(BODY, x / RES, y / RES);
  const near = (x, y) => [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, b]) => solid(x + a, y + b));
  const put = (pts, tone, width) => {
    const px = pts.map((p) => p.map((v) => v * RES));
    for (let k = width * RES; k > 2; k *= 0.85) if (fits(px, k, near)) return work.lay(px, typeof tone === "string" ? tone : hex(tone), k);
  };
  // tail streamers, a pull each
  for (const [tip, w, bow] of [[[5, 47], 2.5, -2.6], [[13, 54], 2.8, -1], [[24, 60], 3.8, 0], [[26, 64], 3.8, 0.6], [[15, 71], 2.8, 1.4], [[8, 80], 2.5, 3]]) vane(work, r, [56, 58.5], tip, w, bow, INK, { sheen: 1.4 });
  /** A line from the head toward the tail, `s` of the way from the back to the belly. */
  const lane = (s, from, to) => Array.from({ length: 7 }, (_, i) => {
    const x = mix(from, to, i / 6);
    let [top, end] = [40, 67];
    while (top < 67 && !g.isPointInPath(BODY, x, top)) top += 0.25;
    while (end > 40 && !g.isPointInPath(BODY, x, end)) end -= 0.25;
    return [x, mix(top, end, s)];
  });
  for (const [s, from, to, tone, w] of [
    [0.8, 91, 47, "#b9b4cc", 5], [0.62, 97, 45, "#1b2150", 5.5], [0.44, 99, 46, "#111a48", 6], [0.22, 99, 48, "#0c1230", 5.5], [0.3, 82, 45, "#182660", 5], [0.09, 98, 62, "#111a48", 3], [0.6, 70, 44.5, "#0c1230", 4],
    [0.9, 90, 52, "#d8d4dc", 3.4], [0.76, 84, 50, "#c9c4cf", 3.6], [0.94, 80, 48, "#efe9da", 3.4], [0.9, 72, 50, "#d8d4dc", 2.6],
  ]) put(lane(s, from, to), tone, w);
  // plumage: short flicks lying back along the bird
  for (let i = 0; i < 190; i++) {
    const [x, s] = [r.range(48, 99), r.range(0.03, 0.97)];
    const [, y] = lane(s, x, x)[0];
    const belly = y > 61 - (x - 50) * 0.13;
    if (Math.hypot((x - 97) / 8, (y - 52.5) / 5) < 1) continue;
    const tone = belly ? r.pick(["#efe9da", "#a9a6c4", "#dcb9bd", "#8186b4", "#d8d4dc", "#efe9da"]) : r.pick(["#0a0e28", "#1f3182", "#3d57d6", "#141d50", "#0a0e28", "#2a3f9c", "#2f5f97", "#6d86e6"]);
    put(lane(s, x, Math.max(44.5, x - r.range(4, 10))), tone, r.range(0.6, belly ? 1.8 : 2.2));
  }
  for (const [x, y, dx, dy, tone, w] of [[101, 50.5, -9, 5.5, "#8c4a26", 3.4], [99, 52, -8, 5, "#a9663f", 2.6], [100, 50, -6, 2, "#b87542", 1.3], [97, 54.5, -6, 3, "#dcb9bd", 1.6], [98, 51.5, -7, 3.5, "#c99a86", 1.1], [93, 56.5, -5, 4, "#0b1030", 1.8]]) put([[x, y], [x + dx * 0.5, y + dy * 0.45], [x + dx, y + dy]], tone, w);
  // crown and beak
  put([[100, 47], [95, 43.8], [88, 44.5], [82, 46.5]], "#0a0e28", 2.6);
  put([[97.5, 45], [93, 43.6], [87, 45]], "#3d57d6", 0.9);
  put([[98.5, 48.3], [103, 48.6], [108.3, 49.4]], "#0a0e28", 2.8);
  put([[99, 47.7], [104, 48.6]], "#5b6cc0", 0.7);
  work.lay([[96 * RES, 46.7 * RES]], "#04061a", 2.7 * RES);
  work.lay([[96.5 * RES, 46.2 * RES]], "#f4efe2", 0.95 * RES);
}

export function swallow(beat) {
  const pose = POSE[beat];
  const work = pulls();
  wing(work, rng(5), { ...pose.far, tones: FAR });
  body(work);
  wing(work, rng(9), { ...pose.near, tones: INK });
  return { svg: plate(W, H, RES, work.svg()), count: work.count };
}
