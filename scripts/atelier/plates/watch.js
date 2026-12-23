import { P } from "../palette.js";
import { rng } from "../painter.js";
import { ball, group, lathe, material, ring, spiral, tube, volute } from "../studio.js";
import { beads, burnish, chased, chasedRing, finish, frond, gold, relief, silver } from "./scales.js";

const TAU = Math.PI * 2;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i, n));
const gadroon = (n, twist = 0) => (u, v) => Math.abs(Math.sin((u + twist * v) * n * Math.PI)) ** 0.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, v))) ** 0.4;

function watch() {
  const [cx, cy] = [500, 700];
  const at = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const track = relief(2540, 20, (d, W) => {
    for (let i = 0; i < 60; i++) {
      const five = i % 5 === 0;
      const x = (i / 60) * W;
      if (five) d.run([[x, 3], [x, 17]], 5, 1);
      else d.run([[x, 7], [x, 17]], 2.2, 0.8);
      for (let k = 1; k < 4; k++) d.dab(x + (k * W) / 240, 15, 1.7, 0.6);
    }
  });
  const vine = relief(2800, 42, (d, W, H) => {
    d.vine(44, H / 2, H * 0.42, 11);
    d.run([[-4, 2], [W / 2, 2], [W + 4, 2]], 1.8, 0.9);
    d.run([[-4, H - 3], [W / 2, H - 3], [W + 4, H - 3]], 1.8, 0.9);
  });
  // cartouche riding on the ring at angle a
  const boss = (a, k = 1) => {
    const [x, y] = at(a, 440);
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    const g = (r, t) => [cx + ux * r - uy * t, cy + uy * r + ux * t];
    return [
      [-1, 1].flatMap((s) => [frond(g(438, s * 10), g(446, s * 104 * k), 34, gold, { z: 24, curl: 0.16, lobes: 6, bend: -0.12 * s }), frond(g(446, s * 12), g(462, s * 62 * k), 24, silver, { z: 26, curl: 0.2 }), volute(...g(444, s * 34 * k), 13, a + (s > 0 ? -0.8 : 0.8) + Math.PI, s, silver, { w: 4, z: 38 })]),
      frond(g(446, 0), g(410, 0), 26, gold, { z: 32, curl: 0.1 }), frond(g(438, 0), g(470, 0), 30, silver, { z: 34, curl: 0.12 }),
      chasedRing(x, y, [[0.1, 15], [8, 14], [14, 9], [17, 0]], silver, gadroon(14), { amp: 2.4, nu: 200, z: 38 }), ball(x, y, 6, gold, 54), beads(16, (t) => [x + Math.cos(t * TAU) * 19, y + Math.sin(t * TAU) * 19, 40], 2.8, gold),
    ];
  };
  const bow = spiral(500, 118, 82, 82, Math.PI * 0.8, 0.7, 1, 60).map(([x, y]) => [500 + (x - 500) * 1.12, 118 + (y - 118) * 0.95, 0]);
  return group(
    chasedRing(cx, cy, [[404, -14], [405, 2], [408, 6], [411, 4]], gold, () => 0, { nu: 700, nv: 16, smooth: false }),
    chasedRing(cx, cy, [[410, 3], [412, 8], [428, 14], [430, 12]], silver, track, { amp: 3.4, nu: 2600, nv: 24, smooth: false }),
    chasedRing(cx, cy, [[428, 10], [430, 17], [433, 19], [436, 14]], gold, (u) => Math.abs(Math.sin((u + 0.0004) * 190 * Math.PI)), { amp: 1.8, nu: 2400, nv: 12 }),
    chasedRing(cx, cy, [[435, 12], [439, 18], [446, 20], [453, 17], [456, 10]], silver, vine, { amp: 6.500, nu: 2800, nv: 44 }),
    chasedRing(cx, cy, [[454, 8], [457, 15], [460, 15], [463, 8], [464, -12]], gold, (u) => Math.abs(Math.sin((u + 0.05 * Math.sin(u * 9) * 0.02) * 150 * Math.PI)) ** 0.5, { amp: 1.6, nu: 2000, nv: 18 }),
    boss(Math.PI / 2, 1.1), boss(0, 0.8), boss(Math.PI, 0.8), 
    [-1, 1].map((s) => [
      tube([[500 + s * 34, 214, 10], [500 + s * 74, 206, 14], [500 + s * 112, 224, 18], [500 + s * 158, 260, 20], ...spiral(0, 240, 32, 6, Math.PI / 2, 1.5, -1, 26, 20).map(([x, y, z]) => [500 + s * (204 + x), y, z])], (t) => 10.500 - 6 * t, silver, { sides: 14 }),
      ball(500 + s * 204, 240, 8, gold, 24), volute(500 + s * 92, 244, 18, s > 0 ? -1.4 : Math.PI + 1.4, s, silver, { w: 5, z: 22 }),
      frond([500 + s * 40, 236], [500 + s * 168, 276], 44, gold, { z: 26, curl: 0.12, lobes: 6 }), frond([500 + s * 196, 268], [500 + s * 296, 330], 38, gold, { z: 26, curl: 0.12, lobes: 6 }), frond([500 + s * 100, 214], [500 + s * 146, 176], 28, gold, { z: 16, curl: 0.4 }), frond([500 + s * 218, 236], [500 + s * 252, 206], 22, silver, { z: 18, curl: 0.4 }),
      beads(7, (t) => [500 + s * (120 + 74 * t), 282 + 22 * t * t, 34], 4, silver, 6),
    ]),
    tube(bow, (t) => (8 + 6 * Math.sin(Math.PI * t)) * (1 + 0.05 * Math.sin(t * 330)), silver, { seg: 520, sides: 20 }),
    tube(bow.map(([x, y]) => [500 + (x - 500) * 1.0, y, 11]), (t) => 1.6 + 2.4 * Math.sin(Math.PI * t), gold, { seg: 300, sides: 8 }),
    [0.5, 0.32, 0.68].map((f) => { const p = bow[Math.round(f * 60)]; const c = bow[Math.round(f * 60) - 8]; const e = bow[Math.round(f * 60) + 8]; return [frond(p, c, 24, gold, { z: 15, curl: 0.05 }), frond(p, e, 24, gold, { z: 15, curl: 0.05 }), ball(p[0], p[1], 7, silver, 18)]; }),
    [-1, 1].map((s) => [ball(500 + s * 74, 166, 15, silver, 4), ring(500 + s * 74, 166, 13, 2.6, gold, 10), ball(500 + s * 74, 166, 5, gold, 19)]),
    lathe(500, [[2, 88], [7, 92], [10, 98], [6, 104], [16, 108], [30, 111], [36, 117]], gold),
    chased(500, [[34, 114], [44, 119], [48, 130], [48, 152], [43, 163], [34, 168]], silver, gadroon(44), { amp: 5, nu: 520, nv: 50 }),
    chased(500, [[50, 137], [53, 141], [50, 145]], gold, gadroon(50, 0.3), { amp: 1.5, nu: 400, nv: 14 }),
    lathe(500, [[34, 165], [42, 169], [43, 174], [34, 178], [28, 182]], gold),
    chased(500, [[27, 180], [30, 190], [40, 206], [56, 220], [70, 236], [74, 248]], silver, relief(560, 76, (d, W, H) => { for (let i = 0; i < 12; i++) d.leaf((i + 0.5) * (W / 12), 2, Math.PI / 2, H * 0.94, 32, 1, 0.04); }), { amp: 6, nu: 480 }),
    beads(17, (t) => [500 + Math.cos(t * Math.PI) * 32, 187, Math.sin(t * Math.PI) * 32], 3.4, gold),
    frond([500, 208], [500, 292], 48, gold, { z: 62, curl: 0.08, lobes: 6 }), ball(500, 208, 8, silver, 72),
  );
}

const LENS = { c: 230, R: 176 };
function lens() {
  const { c } = LENS;
  const wood = material("wood", { color: 0x74504f, roughness: 0.34, envMapIntensity: 2.2 });
  const ivory = material("petal", { color: 0xe9dcc0, roughness: 0.5 });
  const handle = group(
    lathe(0, [[9, 200], [20, 206], [22, 212], [14, 218]], gold),
    chased(0, [[13, 216], [20, 226], [21, 238], [16, 252], [15, 262]], silver, relief(280, 50, (d, W, H) => { for (let i = 0; i < 9; i++) d.leaf((i + 0.5) * (W / 9), 2, Math.PI / 2, H * 0.92, 24, 1, 0.05); }), { amp: 4 }),
    lathe(0, [[15, 260], [22, 264], [23, 269], [17, 273], [20, 277], [20, 281], [14, 285]], gold),
    lathe(0, [[14, 283], [18, 286], [18, 292], [14, 295]], ivory),
    chased(0, [[13, 294], [18, 312], [23, 340], [24, 366], [20, 392], [14, 408]], wood, gadroon(16, 0.42), { amp: 3.4, nu: 300, nv: 120 }),
    lathe(0, [[14, 405], [20, 409], [20, 415], [14, 418]], ivory),
    lathe(0, [[14, 416], [22, 420], [24, 426], [16, 431]], gold),
    chased(0, [[15, 429], [24, 440], [27, 456], [22, 472], [12, 482]], silver, gadroon(20, 0.3), { amp: 3, nu: 300 }),
    beads(15, (t) => [Math.cos(t * Math.PI) * 28, 456, Math.sin(t * Math.PI) * 28], 2.6, gold),
    lathe(0, [[12, 480], [17, 484], [17, 488], [9, 492], [11, 497], [8, 503], [2, 509]], gold),
    [-1, 1].map((s) => [frond([s * 6, 240], [s * 46, 197], 26, gold, { z: 20, curl: 0.15 }), frond([s * 8, 262], [s * 30, 232], 18, silver, { z: 16, curl: 0.4 }), volute(s * 33, 226, 12, s > 0 ? 1.4 : Math.PI - 1.4, -s, silver, { w: 3.8, z: 10 })]),
    frond([0, 246], [0, 196], 26, gold, { z: 24, curl: 0.1 }),
  );
  handle.position.set(c, -c, 0);
  handle.rotation.z = Math.PI / 4;
  const vine = relief(1230, 24, (d, W, H) => d.vine(30, H / 2, H * 0.44, 5));
  const crest = (a) => { const g = (r, t) => [c + Math.cos(a) * r - Math.sin(a) * t, c + Math.sin(a) * r + Math.cos(a) * t]; return [[-1, 1].map((s) => frond(g(194, s * 4), g(200, s * 54), 24, gold, { z: 18, curl: 0.12, bend: -0.12 * s })), chasedRing(...g(195, 0), [[0.1, 9], [6, 8], [10, 0]], silver, gadroon(10), { amp: 1.8, nu: 120, z: 24 }), ball(...g(195, 0), 3.4, gold, 33)]; };
  return group(
    chasedRing(c, c, [[177.500, -6], [178.500, 4], [181, 7], [184, 4]], gold, () => 0, { nu: 500, nv: 14 }),
    chasedRing(c, c, [[182, 4], [184, 9], [187, 10], [190, 6]], silver, (u) => Math.abs(Math.sin(u * 120 * Math.PI)), { amp: 1.4, nu: 1100, nv: 12 }),
    chasedRing(c, c, [[188, 5], [192, 11], [197, 12], [202, 9], [204, 3]], silver, vine, { amp: 4.6, nu: 1500, nv: 32 }),
    chasedRing(c, c, [[202, 2], [204, 9], [207, 9], [209, -8]], gold, (u) => Math.abs(Math.sin(u * 104 * Math.PI)) ** 0.5, { amp: 1.4, nu: 1200, nv: 14 }),
    crest(-Math.PI * 0.75), crest(-Math.PI * 0.25), crest(Math.PI * 0.75),
    handle,
  );
}
/** Dry brushed arcs hugging the rim; the middle of the glass stays empty. */
function glints(res) {
  const r = rng(44);
  const { c, R } = LENS;
  const arc = (rad, a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) / 0.07)); return "M" + many(n + 1, (i) => { const t = a + ((b - a) * i) / n; return ((c + Math.cos(t) * rad) * res).toFixed(1) + " " + ((c + Math.sin(t) * rad) * res).toFixed(1); }).join("L"); };
  const pass = (n, a, b, r0, r1, tone, alpha) => many(n, () => { const m = r.range(a, b); const l = r.range(0.06, 0.34) * (r() < 0.4 ? -1 : 1); return "<path stroke=\"" + tone + "\" stroke-width=\"" + r.range(1.6, 6).toFixed(1) + "\" opacity=\"" + (alpha * r.range(0.4, 1)).toFixed(2) + "\" d=\"" + arc(r.range(r0, r1), m - l, m + l) + "\"/>"; }).join("");
  return "<g data-brush=\"1\" fill=\"none\">" + pass(46, -3, -1.75, R - 24, R - 3, P.chalk, 0.4) + pass(26, -2.6, -2, R - 44, R - 28, P.chalk, 0.2) + pass(34, 0.1, 1.5, R - 15, R - 3, P.periwinkle, 0.42) + pass(14, 0.5, 1.1, R - 20, R - 8, P.gold, 0.3) + pass(44, 0, TAU, R - 7, R, P.midnight, 0.34) + "</g>";
}

export default {
  watch: () => finish(1000, 1180, burnish(watch(), 1000, 1180, { res: 1.45 }), { k: 1.15, fine: 1.08 }),
  lens: () => finish(640, 640, burnish(lens(), 640, 640, { res: 1.9, lift: 0.05 }), { k: 1.3, under: glints(1.9) }),
};
