import { ACCENT, blend, P, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { ball, expose, grade, group, lathe3z, material, plate3, ring, surface, THREE, tube } from "../studio.js";
import { silhouette } from "./helpers/pulls.js";
import { along, dipper, ribbon, sheaf, swell, tint } from "./helpers/ribbon.js";
import { TAU, arc, board, css, finish, polar, times, wash } from "./wheel-kit.js";

const ROOT = -Math.PI / 2;
/** Outline of the drum end: six lands joined by six scooped flutes. */
const drum = (c, grow = 0) => times(6, (k) => {
  const a = (k / 6) * TAU + ROOT;
  const [fx, fy] = polar(c, c, 372, a + TAU / 12);
  const out = arc(c, c, 330 + grow, a - 0.34, a + 0.34, 9);
  const m = a + TAU / 12 + Math.PI;
  return [...out, ...arc(fx, fy, 74 - grow, m + 0.94, m - 0.94, 7)];
}).flat();

const scaled = (pts, k) => pts.map((p) => p.map((v) => v * k));
/** Puts hand work on top of a finished plate. */
const onto = (out, ...layers) => ({ ...out, svg: out.svg.replace("</svg>", () => layers.map((m) => m.svg()).join("") + "</svg>"), count: out.count + layers.reduce((s, m) => s + m.count, 0) });

export default {
  cylinder() {
    const [C, c, res] = [900, 450, 1.35];
    const r = rng(19);
    const n = noise2(4);
    const steel = material("steel", { color: 0x8f9ccf, roughness: 0.3 });
    const blue = material("steel", { color: 0x5a6ab4, roughness: 0.36 });
    const si = material("silver", { color: 0xd6daea });
    const holes = times(6, (k) => polar(c, c, 196, (k / 6) * TAU + ROOT));
    const pts = drum(c);
    const FACE = 60;
    const face = plate3((s) => pts.forEach(([x, y], i) => s[i ? "l" : "m"](x, y)), 300, steel, {
      bevel: 9, z: FACE - 309,
      holes: [...holes.map(([x, y]) => (s) => s.m(x + 90, y).arc(x, y, 90, 0, TAU)), (s) => s.m(c + 42, c).arc(c, c, 42, 0, TAU)],
    });
    const model = group(
      face,
      holes.map(([x, y], k) => [
        lathe3z(x, y, [[96, FACE], [94, FACE + 4], [90, FACE + 3], [88, FACE - 4], [87, FACE - 40], [82, FACE - 48], [81, -520]], blue),
        ring(x, y, 91.5, 2.6, si, FACE + 3), ring(x, y, 84, 2, si, FACE - 44),
        times(12, (i) => tube(times(14, (j) => { const t = j / 13; return [...polar(x, y, 80, (i / 12) * TAU + t * 1.5 + k), FACE - 50 - t * 500]; }), 4, si, { sides: 6 })),
      ]),
      plate3((s) => times(24, (i) => { const [q, a] = [[50, 0], [72, 0.02], [70, 0.16], [54, 0.4]][i % 4]; const [x, y] = polar(c, c, q, ((Math.floor(i / 4) + a) / 6) * TAU + ROOT); s[i ? "l" : "m"](x, y); }), 9, si, { bevel: 2, z: FACE, holes: [(s) => s.m(c + 40, c).arc(c, c, 40, 0, TAU)] }),
      lathe3z(c, c, [[50, FACE], [49, FACE + 14], [45, FACE + 19], [39, FACE + 18], [34, FACE + 10], [32.5, FACE - 6], [36, FACE - 30]], si),
      ring(c, c, 78, 2.4, si, FACE + 1),
      times(6, (k) => lathe3z(...polar(c, c, 311, (k / 6) * TAU + ROOT), [[8, FACE], [7, FACE + 5], [3, FACE + 7], [0.1, FACE + 7]], si)),
    );
    // A real lens in front of the face, so the chambers and flutes recede toward the bore.
    const far = 1300;
    const cam = new THREE.PerspectiveCamera((2 * Math.atan(c / far) * 180) / Math.PI, 1, 10, 6000);
    cam.position.set(c, -c, far + FACE);
    const lit = grade(expose(model, C, C, { res, camera: cam, key: 1.3, dome: 1.2, rim: 0.9, env: 1.4, keyDir: [-0.7, 0.7, 0.5] }), { contrast: 1.34, amount: 0.5 });
    const b = board(C, C, res);
    const { g } = b;
    b.lay(lit);
    g.globalCompositeOperation = "source-atop";
    // the bores go down into the dark
    for (const [x, y] of holes) {
      const [fx, fy] = [c + (x - c) * 0.72, c + (y - c) * 0.72];
      const q = g.createRadialGradient(fx, fy, 50, x, y, 90);
      for (const [t, a] of [[0, 1], [0.32, 0.9], [0.7, 0.4], [1, 0]]) q.addColorStop(t, css("#04061a", a));
      g.fillStyle = q;
      g.beginPath(); g.arc(x, y, 89, 0, 7); g.fill();
      // closed at the back: nothing of the page shows through a chamber
      g.globalCompositeOperation = "destination-over";
      g.fillStyle = "#050720";
      g.beginPath(); g.arc(x, y, 90, 0, 7); g.fill();
      g.globalCompositeOperation = "source-atop";
      g.globalAlpha = 1;
    }
    // the graver's lines are kept for the brush, and laid when the steel is done
    const cuts = [];
    const cut = (line, w) => cuts.push([line, w]);
    const frond = (x, y, a, L, dir) => { cut(times(9, (j) => { const t = j / 8; const [u, v] = [L * t, dir * L * 0.42 * Math.sin(t * Math.PI) * (1 - t * 0.3)]; return [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v]; }), 2); cut(times(9, (j) => { const t = j / 8; const [u, v] = [L * t, dir * L * 0.1 * Math.sin(t * Math.PI)]; return [x + Math.cos(a) * u - Math.sin(a) * v, y + Math.sin(a) * u + Math.cos(a) * v]; }), 1.4); };
    const vine = (x, y, R, a0, dir, turns = 1.6) => {
      const at = (t) => polar(x, y, R * (1 - 0.88 * t), a0 + dir * turns * TAU * t);
      for (const t of [0.04, 0.17, 0.3]) { const [p, q] = [at(t), at(t + 0.01)]; frond(p[0], p[1], Math.atan2(q[1] - p[1], q[0] - p[0]) - dir * 0.75, R * 0.62, dir); }
      cut(times(90, (i) => at(i / 89)), 2.5);
    };
    g.save();
    g.beginPath(); b.path(drum(c, -5)); holes.forEach(([x, y]) => { g.moveTo(x + 97, y); g.arc(x, y, 97, 0, 7); }); g.moveTo(c + 82, c); g.arc(c, c, 82, 0, 7);
    g.clip("evenodd");
    // turned steel: lights sweep round the centre like the spokes of a fan, broken by tool marks
    const blued = ramp([[0, "#070a22"], [0.26, "#141d52"], [0.48, "#31438f"], [0.66, "#6b7cc0"], [0.82, "#b4bcdc"], [1, "#f4efe2"]]);
    const lobe = (a, m, s) => Math.exp(-((Math.atan2(Math.sin(a - m), Math.cos(a - m)) / s) ** 2));
    wash(b, (x, y) => {
      const [dx, dy] = [x - c, y - c];
      const [R, a] = [Math.hypot(dx, dy), Math.atan2(dy, dx)];
      const [ux, uy] = [dx / (R || 1), dy / (R || 1)];
      const streak = 0.26 * n.fbm(ux * 9 + 4, uy * 9, 4) + 0.12 * n(ux * 40, uy * 40);
      const tool = 0.2 * n(R / 2.6, a * 0.8) + 0.1 * n(R / 9, a * 1.4 + 7);
      const v = 0.2 + 0.72 * lobe(a, -2.25, 0.34) + 0.5 * lobe(a, 0.8, 0.26) + 0.34 * lobe(a, -0.75, 0.17) + 0.26 * lobe(a, 2.3, 0.2) + streak + tool + 0.1 * (R / 330);
      const tint = blend(blued(Math.max(0, Math.min(1, v))), P.violet, Math.max(0, n.fbm(x / 60, y / 60, 3)) * 0.6);
      return blend(tint, P.ochre, Math.max(0, n.fbm(x / 80 + 9, y / 50, 3) - 0.05) * 0.9 * lobe(a, 1.6, 0.9));
    });
    // shade pooled round every opening
    g.save();
    g.shadowColor = "#04061a"; g.shadowBlur = 20 * res; g.shadowOffsetX = 4 * res; g.shadowOffsetY = 6 * res; g.globalAlpha = 0.9; g.fillStyle = "#04061a";
    for (const [x, y] of holes) { g.beginPath(); g.arc(x, y, 96, 0, 7); g.fill(); }
    g.beginPath(); g.arc(c, c, 80, 0, 7); g.fill();
    g.restore();
    for (let k = 0; k < 6; k++) {
      const mid = (k / 6) * TAU + ROOT + TAU / 12;
      const p = (R, a) => polar(c, c, R, mid + a);
      for (const s of [-1, 1]) {
        vine(...p(266 + r.gauss() * 2, s * 0.088), 21, mid - s * 1.2, s);
        cut(times(12, (i) => { const t = i / 11; return p(284 - 82 * t, s * (0.225 * Math.sin(Math.PI * (0.42 + t * 0.58)))); }), 1.9);
        // running scroll out along each land
        cut(arc(c, c, 322, mid + s * 0.24, mid + s * 0.5, 4), 1.5);
        vine(...polar(c, c, 309, mid + s * 0.32), 8.500, mid + 1, s, 1.2); vine(...polar(c, c, 311, mid + s * 0.41), 7, mid + 3, -s, 1.2);
        frond(...polar(c, c, 311, mid + s * 0.44), mid + (s * Math.PI) / 2, 18, s);
      }
      frond(...p(208, 0), mid, 36, 1); frond(...p(208, 0), mid, 36, -1);
      // a lancet between each pair of chambers, hatched on its shadow side
      for (const s of [-1, 1]) cut(times(14, (i) => { const t = i / 13; return p(86 + 74 * t, s * 0.26 * Math.sin(Math.PI * Math.min(1, t + 0.08)) * (1 - t * 0.55)); }), 2.2);
      for (let q = 0; q < 9; q++) cut([p(92 + q * 6, 0.02), p(97 + q * 6, 0.15 * (1 - q / 11))], 1.2, 0.8);
      vine(...p(112, -0.02), 8, mid, 1, 1.1);
    }
    g.restore();
    g.globalAlpha = 1;
    b.grit(0.3);
    // the camera goes through here
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(c, c, 30.5, 0, 7); g.fill();
    g.globalCompositeOperation = "source-over";
    const study = b.out();
    const see = dipper(study);
    const k = res;
    const mid = c * k;
    // a dark ground cut to the drum itself keeps its horns sharp and shows wherever the brush skips
    const under = sheaf();
    under.fill(silhouette(study, 1).sort((a, b) => b.length - a.length)[0], "#0b1030");
    const out = finish(study, {
      w: C, h: C, brush: true, seed: 11, accents: ACCENT.metal, accentRate: 0.18, sigma: 4, quant: 12, edge: 0.62,
      // round the drum, and round each chamber and down into it
      flow: (x, y) => {
        const a = Math.atan2(y - mid, x - mid) + Math.PI / 2;
        let [u, v] = [Math.cos(2 * a), Math.sin(2 * a)];
        for (const [hx, hy] of holes) {
          const [dx, dy] = [x - hx * k, y - hy * k];
          const d = Math.hypot(dx, dy) / k;
          if (d > 132) continue;
          const e = Math.atan2(dy, dx) + Math.PI / 2 + (d < 88 ? 0.42 : 0);
          const w = d < 104 ? 4 : 4 * (1 - (d - 104) / 28);
          u += Math.cos(2 * e) * w;
          v += Math.sin(2 * e) * w;
        }
        return Math.atan2(v, u) / 2;
      },
      flowWeight: 1.4,
      // the chambers are dark and get their light by hand
      detail: (x, y) => (holes.some(([hx, hy]) => Math.hypot(x - hx * k, y - hy * k) < 84 * k) ? 2.6 : 1),
      layers: [
        { w: 44, len: [3, 6], tol: 0, gap: 0.5, jitter: 6, bristles: 1 },
        { w: 25, len: [4, 9], tol: 0, gap: 0.66, jitter: 11, bristles: 4 },
        { w: 13, len: [4, 11], tol: 72, gap: 1.04, jitter: 14, bristles: 3 },
        { w: 6.5, len: [4, 12], tol: 122, gap: 1.3, jitter: 13, bristles: 2 },
        { w: 3.6, len: [4, 12], tol: 176, gap: 1.8, jitter: 10, bristles: 1 },
      ],
    });

    const free = (x, y) => Math.hypot(x - c, y - c) > 84 && Math.hypot(x - c, y - c) < 326 && holes.every(([hx, hy]) => Math.hypot(x - hx, y - hy) > 101) && times(6, (i) => polar(c, c, 372, ((i + 0.5) / 6) * TAU + ROOT)).every(([fx, fy]) => Math.hypot(x - fx, y - fy) > 80);
    const kept = (pts) => { const i = pts.findIndex((p) => !free(...p)); return i < 0 ? pts : pts.slice(0, i); };
    const put = (m, pts, tone, w, o) => pts.length > 1 && m.pull(scaled(pts, k), tone, w * k, o);
    const [turned, bores, shine, glint, etched, rims, crown, dial] = times(8, sheaf);
    // the lathe's own marks, long pulls round the axis, then scratches across them
    for (let i = 0; i < 110; i++) {
      const [R, a] = [r.range(100, 326), r() * TAU];
      const pts = kept(arc(c, c, R, a, a + r.range(0.14, 0.7), 9));
      if (pts.length < 4) continue;
      const base = see(...pts[pts.length >> 1].map((v) => v * k), 4);
      put(turned, pts, tint(blend(base, r.pick(["#e4e6f4", "#0c1236", "#0c1236", "#8c9ae6", "#c8922e", "#6a55a8"]), r.range(0.25, 0.65)), 15), r.range(2, 7));
    }
    for (let i = 0; i < 66; i++) {
      const [x, y] = polar(c, c, r.range(90, 325), r() * TAU);
      const [a, L] = [r() < 0.7 ? 0.7 + r.gauss() * 0.4 : r() * 6, r.range(10, 54)];
      const pts = kept([0, 0.33, 0.66, 1].map((t) => [x + Math.cos(a) * L * t + 6 * t * (1 - t), y + Math.sin(a) * L * t]));
      put(turned, pts, r.pick(["#f3f1f4", "#c9d1f4", "#efe9da", "#080b24", "#080b24"]), r.range(1, 2.4), r.pick([0.5, 0.75, 1]));
    }
    // rifling: one pull for every groove, pressed at the mouth and lost in the dark
    for (const [x, y] of holes) {
      const [fx, fy] = [c + (x - c) * 0.72, c + (y - c) * 0.72];
      along(bores, scaled(arc(x, y, 85, r() * 6, r() * 6 + TAU + 1, 5), k), 12 * k, ["#04061a", "#070a26", "#0a0e30"], r, { long: [90, 210], wobble: 0.6 });
      for (let i = 0; i < 14; i++) {
        const a0 = (i / 14) * TAU + 0.2 + r.gauss() * 0.04;
        const lit = 0.16 + 0.84 * Math.max(0, Math.cos(a0 - 0.75)) ** 1.5;
        const q = (t) => polar(x + (fx - x) * t, y + (fy - y) * t, 85 - 26 * t, a0 + t * 0.9);
        const far = r.range(0.5, 0.95);
        const from = r.range(0, 0.06);
        put(shine, times(8, (j) => q(from + ((far - from) * j) / 7)), tint(blend("#0a0e30", r.pick(["#dfe3f6", "#9aa8e4", "#efe9da", "#c8a05a"]), lit * r.range(0.6, 0.95)), 15), r.range(3.6, 6) * (0.6 + 0.5 * lit));
        if (lit > 0.4) put(glint, times(4, (j) => q(from + 0.02 + j * 0.07)), r.pick(["#f6f2e8", "#dfe3f6"]), r.range(1.4, 2.4));
      }
      for (const [t, al] of [[0.12, 0.6], [0.34, 0.42], [0.66, 0.34], [1, 0.36]]) along(shine, scaled(arc(x + (fx - x) * t, y + (fy - y) * t, 85 - 26 * t, -0.4, 2, 5), k), (3.4 - t) * k, [tint(blend("#0a0e30", "#7f8ed8", al), 15)], r, { long: [60, 150], keep: 0.85 });
    }
    // engraving: the burr that catches the light, then the cut beside it
    const engrave = (m, line, w, tone) => {
      if (line.length > 60) m.fill(ribbon(scaled(line.filter((_, i) => i % 2 === 0), k), swell(w * k * 1.65, { from: 0.25, to: 0.3, press: 0.4, lift: 0.6 }), r, { rough: 0.05 }), tone);
      else m.pull(scaled(line, k), tone, w * k * 1.5);
    };
    for (const [line, w] of cuts) engrave(etched, line.map(([x, y]) => [x + 1.5, y + 1.8]), w, r.pick(["#e8e6f0", "#c3cbee", "#efe9da", "#c9b98e"]));
    const dug = sheaf();
    for (const [line, w] of cuts) engrave(dug, line, w, r.pick(["#060820", "#060820", "#0c1236"]));
    // bluing rubbed through to bright metal at every edge
    const worn = (line, w, rate, o) => {
      along(rims, scaled(line, k), w * 1.7 * k, (x, y) => tint(blend(see(x, y, 2) ?? [40, 50, 100], n(x / 30, y / 30) > 0 ? P.navy : P.periwinkle, 0.35), 15), r, { long: [50, 150], wobble: 0.6, ...o });
      along(crown, scaled(line, k), w * k, (x, y) => {
        const [u, v] = [x / k, y / k];
        const bare = n.fbm(u / 44, v / 44, 3) + rate + 0.12 * n(u / 7, v / 7);
        return bare < 0.02 ? null : n(u / 26 + 5, v / 26) > 0.2 ? "#e6d3a4" : n(u / 20, v / 20 + 4) > 0 ? "#f6f2e8" : "#c5cdf0";
      }, r, { long: [26, 110], bite: [0.02, 0.3], wobble: 0.9, ...o });
    };
    times(6, (i) => {
      const a = (i / 6) * TAU + ROOT;
      const m = a + TAU / 12 + Math.PI;
      worn(arc(c, c, 326, a - 0.34, a + 0.34, 5), 5, 0.24);
      worn(arc(...polar(c, c, 372, a + TAU / 12), 78, m + 0.94, m - 0.94, 5), 5, 0.24);
    });
    for (const [x, y] of holes) { const a = r() * TAU; worn(arc(x, y, 93.5, a, a + TAU + 0.5, 5), 5.2, 0.24, { wobble: 0.35 }); }
    for (const [R, w, rate] of [[79, 2.6, 0.12], [47, 5, 0.26], [36, 3, 0.1]]) { const a = r() * TAU; worn(arc(c, c, R, a, a + TAU + 0.6, 4), w, rate, { long: [30, 90], wobble: 0.3 }); }
    for (let i = 0; i < 70; i++) { const [x, y] = polar(c, c, r.range(88, 322), r() * TAU); if (free(x, y)) put(crown, [[x, y], [x + r.gauss() * 3, y + r.gauss() * 3]], r.pick([P.bone, P.periwinkle, P.midnight, P.ochre]), r.pick([1.2, 1.8, 2.6])); }

    // the dial round it: chalk, pressed where the hand slowed down
    const bone = [P.bone, "#d8d6da", "#b9bfe4", "#f6f1e2"];
    const chalked = (pts, w, o) => along(dial, scaled(pts, k), w * k, bone, r, { fade: [1, 0.85, 0.65], ...o });
    chalked(arc(c, c, 385, 0, TAU, 6), 2.8, { long: [90, 260], wobble: 0.8 });
    chalked(arc(c, c, 385, 1, TAU + 1, 6), 1.8, { long: [30, 150], keep: 0.55, wobble: 1.8 });
    chalked(arc(c, c, 392, 0, TAU, 6), 1.5, { long: [40, 190], keep: 0.66, wobble: 0.8 });
    chalked(arc(c, c, 413, 0.3, TAU - 0.5, 6), 2.1, { long: [40, 200], keep: 0.68, bite: [-0.06, 0.2], wobble: 0.8 });
    times(120, (i) => { const a = (i / 120) * TAU + ROOT; const long = i % 10 === 0 ? 414 : i % 5 === 0 ? 407 : 399; for (let p = i % 10 ? 1 : 2; p > 0; p--) put(dial, [386, (386 + long) / 2, long].map((R) => polar(c, c, R + r.gauss() * 1.5, a + r.gauss() * 0.0016)), r.pick(bone), (i % 10 ? 2.4 : 3.6) * r.range(0.8, 1.3)); });
    times(12, (i) => { const [x, y] = polar(c, c, 403, (i / 12) * TAU + ROOT + TAU / 24); const p = [[x - 4, y], [x, y - 4.6], [x + 4, y], [x, y + 4.6]]; p.forEach((a, j) => put(dial, [a, p[(j + 1) % 4]], r.pick(bone), 2)); });

    // a stray hair must never cross the bore; clipped as one sheet, which is far cheaper than clipping every stroke
    const R = C * res;
    const clip = `<clipPath id="cyl-bore"><path clip-rule="evenodd" d="M0 0H${R}V${R}H0ZM${(c + 29.5) * res} ${c * res}a${29.5 * res} ${29.5 * res} 0 1 0 -${59 * res} 0a${29.5 * res} ${29.5 * res} 0 1 0 ${59 * res} 0Z"/></clipPath>`;
    const based = { ...out, svg: out.svg.replace(/(<svg[^>]*>)/, (head) => head + under.svg()) };
    const done = onto(based, turned, bores, shine, glint, etched, dug, rims, crown, dial);
    return { ...done, svg: done.svg.replace(/(<svg[^>]*>)/, `$1${clip}<g clip-path="url(#cyl-bore)" opacity=".999">`).replace("</svg>", "</g></svg>") };
  },

  elevation() {
    const [w, h, res] = [800, 520, 1.5];
    const [x0, y0, L, D] = [90, 110, 620, 300];
    const [cy, R] = [y0 + D / 2, D / 2];
    const r = rng(27);
    const n = noise2(33);
    const steel = material("steel", { color: 0x6b7cc4, roughness: 0.34 });
    const flutes = [0.94, 0, -0.94];
    // drum on its side, flutes scooped from the right-hand end
    const side = surface((u, v) => {
      const x = x0 + u * L;
      const a = (v - 0.5) * Math.PI;
      let rad = R * (1 - 0.05 * Math.max(0, 1 - u / 0.03) ** 2 - 0.05 * Math.max(0, (u - 0.97) / 0.03) ** 2);
      for (const f of flutes) { const [dx, da] = [Math.max(0, 0.44 - u) * L, (a - f) * R]; const e = Math.hypot(dx, da) / 27; if (e < 1.12) rad -= 26 * Math.sqrt(Math.max(0, 1 - Math.min(1, e) ** 2)) * (1 - 0.1 * u); }
      return [x, cy + Math.sin(a) * rad, Math.cos(a) * rad];
    }, 220, 260, steel);
    const lit = grade(expose(side, w, h, { res, rim: 1, env: 1.35 }), { contrast: 1.35 });
    const b = board(w, h, res);
    const { g } = b;
    b.lay(lit);
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = 1;
    // steel is only where the painter got to: ragged islands, dry at the edge
    const lay = b.out();
    for (let y = 0; y < lay.height; y++) for (let x = 0; x < lay.width; x++) {
      const [px, py] = [x / res, y / res];
      const reach = 0.62 - (px - 300) / 330 + 0.62 * n.fbm(px / 95, py / 26, 4) + 0.2 * n(px / 9, py / 3.4);
      const edge = Math.min(1, Math.max(0, (Math.min(py - y0, y0 + D - py)) / 14)) - 0.5 * n(px / 16, py / 7);
      if (px < 150 + 40 * n.fbm(py / 30, 3, 3) || reach < 0.34 || edge < 0.12) lay.data[(y * lay.width + x) * 4 + 3] = 0;
    }
    const see = dipper(lay);
    const tones = [P.bone, "#d5d8ee", "#aeb8e8", "#f6f1e2"];
    const pale = ["#8c9ae6", "#aeb8e8", "#7684cf"];
    const [smear, metal, net, ruling, drawn, white] = times(6, sheaf);
    const put = (m, pts, tone, wide, o) => m.pull(scaled(pts, res), tone, wide * res, o);
    /** Chalk along a line, gone over \`passes\` times by a hand that never presses twice alike. */
    const line = (m, pts, { w: wide = 1.4, passes = 2, keep = 0.86, wobble = 0.7, long = [26, 120], tones: t = tones, ...o } = {}) => {
      for (let p = 0; p < passes; p++) along(m, scaled(pts, res), wide * res * (p ? 0.8 : 1.25), t, r, { long: long.map((v) => v * res), keep: p ? keep * 0.7 : keep, bite: [-0.02, 0.3], wobble: wobble * (1 + p * 0.6), fade: p ? [1, 0.7, 0.5] : [1, 0.85], ...o });
    };
    // light and tool marks dragged down the length of the drum, only where there is steel
    for (let i = 0; i < 170; i++) {
      const [x, y, l] = [r.range(100, 640), r.range(114, 406), r.range(24, 150)];
      const pts = times(7, (j) => [x + (l * j) / 6, y + r.gauss() * 0.7]);
      const end = pts.findIndex((p) => !see(p[0] * res, p[1] * res, 1));
      const run = end < 0 ? pts : pts.slice(0, end);
      if (run.length < 3) continue;
      const base = see(run[run.length >> 1][0] * res, run[run.length >> 1][1] * res, 3);
      put(metal, run, tint(blend(base, r.pick(["#eef0fb", "#0c1236", "#b9c4f0", "#c8922e", "#6a55a8"]), r.range(0.25, 0.62)), 15), r.range(1.4, 6));
    }
    const [cols, rows] = [14, 9];
    const node = (i, j) => [x0 + 268 + ((L - 268) * i) / cols + n(i * 3.1, j * 2.3) * 11 * (i % cols ? 1 : 0), cy - R * Math.cos((Math.PI * j) / rows) + n(i * 1.7, j * 4.1 + 9) * 7 * (j % rows ? 1 : 0)];
    /** One edge of the net, one pull: set down a little before the node, carried a little past it. */
    const strut = ([ax, ay], [bx, by], tone) => {
      const [p, q] = [r.range(-0.08, 0.04), r.range(0.98, 1.12)];
      const at = (t, o) => [ax + (bx - ax) * t + r.gauss() * o, ay + (by - ay) * t + r.gauss() * o];
      const pts = [at(p, 0.4), at(0.5, 0.7), at(q, 0.4)];
      put(net, r() < 0.4 ? pts.reverse() : pts, r.pick(tone), r.range(1.3, 2.7), r.pick([1, 0.85, 0.7]));
    };
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const [a, q, d, e] = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)];
      const t = (i + j) % 3 ? pale : tones;
      strut(a, q, t);
      strut(a, e, t);
      strut(...((i + j) % 2 ? [a, d] : [q, e]), t);
      // a few faces hatched, each flick lifting off
      if (r() < 0.24) for (let h = 1; h < 7; h++) { const u = h / 7; put(net, [[a[0] + (q[0] - a[0]) * u, a[1] + (q[1] - a[1]) * u], [e[0] + (a[0] - e[0]) * (1 - u), e[1] + (a[1] - e[1]) * (1 - u)]], r.pick(pale), r.range(1, 1.7), 0.7); }
    }
    const outline = [[x0 + 6, y0], [x0 + L - 6, y0], [x0 + L, y0 + 9], [x0 + L, y0 + D - 9], [x0 + L - 6, y0 + D], [x0 + 6, y0 + D], [x0, y0 + D - 9], [x0, y0 + 9], [x0 + 6, y0]];
    const flute = (k) => { const y = cy + k * R * 0.94; const q = 26 * (k ? 0.62 : 1); return [[x0, y - q], [x0 + 262, y - q], ...arc(x0 + 262, y, q, -Math.PI / 2, Math.PI / 2, 4), [x0, y + q]]; };
    // construction lines overshoot, as they do on a real board
    for (const p of [[[40, y0], [772, y0 - 2]], [[40, y0 + D], [772, y0 + D + 2]], [[x0, 44], [x0 + 1, 476]], [[x0 + L, 44], [x0 + L - 1, 476]], [[x0 + 262, 70], [x0 + 262, 448]], [[60, 470], [330, 66]], [[470, 480], [760, 80]]]) line(ruling, p, { w: 1.1, passes: 1, tones: pale, keep: 0.9, long: [70, 260], fade: [0.8, 0.6] });
    line(ruling, arc(x0 + 262, cy, 178, -1.25, 1.2), { w: 1.2, passes: 1, tones: pale, long: [40, 150] });
    line(ruling, arc(x0 + 262, cy, 171, -0.8, 0.5), { w: 1, passes: 1, tones: pale, long: [30, 110], keep: 0.7 });
    times(18, (i) => { const [x, l] = [24 + i * 42, i % 2 ? 6 : 27]; put(ruling, [[x, cy + r.gauss()], [x + l / 2, cy + r.gauss() * 0.5], [x + l, cy + r.gauss()]], r.pick(pale), r.range(1.5, 2.3)); });
    line(drawn, outline, { w: 3.2, passes: 4, wobble: 1.1, keep: 0.94, long: [60, 260] });
    line(drawn, outline.map(([x, y]) => [x + (x > 400 ? 5 : -4), y + (y > 260 ? 4 : -3)]), { w: 1.2, passes: 1, tones: pale, keep: 0.6 });
    for (const k of [-0.81, 0, 0.81]) line(drawn, flute(k), { w: 2.7, passes: 2, wobble: 0.7, keep: 0.98, long: [50, 190] });
    for (const q of [-34, 34]) line(drawn, [[x0 - 24, cy + q], [x0, cy + q]], { w: 2.4, passes: 1, keep: 1 });
    line(drawn, [[x0 - 24, cy - 34], [x0 - 24, cy + 34]], { w: 2.4, keep: 1 });
    // measures: each barb is one flick away from the point
    const barb = (x, y, a) => { for (const o of [0.36, -0.36]) put(drawn, [[x, y], polar(x, y, 7, a + o * 0.9), polar(x, y, 15, a + o)], r.pick(tones), 2.8); };
    const span = (a, b, w) => { const way = Math.atan2(b[1] - a[1], b[0] - a[0]); line(drawn, [a, b], { w, long: [90, 300], keep: 1, passes: 1 }); barb(...a, way); barb(...b, way + Math.PI); };
    span([x0 + 3, 70], [x0 + L - 3, 71], 1.9);
    span([752, y0 + 3], [753, y0 + D - 3], 1.9);
    span([x0 + 2, 446], [x0 + 260, 447], 1.7);
    for (const [x, y, q] of [[708, 452, 34], [92, 452, 28]]) {
      line(drawn, arc(x, y, q, 0.6, TAU + 0.9, 3), { w: 1.6, long: [40, 130], wobble: 0.8, keep: 0.95 });
      put(drawn, [[x - q - 9, y], [x, y + r.gauss()], [x + q + 9, y]], r.pick(pale), 1.4);
      put(drawn, [[x, y - q - 9], [x + r.gauss(), y], [x, y + q + 9]], r.pick(pale), 1.4);
      times(6, (i) => { const a = r() * TAU; for (const b of [0, 3]) put(drawn, arc(...polar(x, y, q * 0.59, (i / 6) * TAU + ROOT), q * 0.26, a + b, a + b + 3.9, 2), r.pick(tones), 1.8); });
    }
    // smudges: the side of a hand dragged through chalk
    for (let i = 0; i < 44; i++) { const [x, y] = [r.range(70, 700), r.pick([y0, y0 + D, cy, 440, 80, r.range(120, 400)]) + r.gauss() * 16]; const l = r.range(40, 130); put(smear, [[x, y], [x + l / 2, y + r.gauss() * 5], [x + l, y + r.gauss() * 9]], r.pick(["#8c9ae6", "#d5d8ee", "#6a78c8"]), r.range(9, 26), r.pick([0.07, 0.1, 0.13])); }
    for (let i = 0; i < 52; i++) { const [x, y] = [r.range(30, 770), r.range(50, 490)]; put(drawn, [[x, y], [x + r.gauss() * 3, y + r.gauss() * 3]], r.pick(tones), r.range(1, 3.2), r.pick([0.4, 0.65, 0.9])); }
    // gouache heightening along the lit shoulder of the drum
    for (let i = 0; i < 9; i++) for (let p = 0; p < 3; p++) {
      const [x, y] = [x0 + 180 + r.range(-40, 60) + i * 14 + p * 30, y0 + 40 + i * 2.2 + r.gauss() * 5];
      const l = r.range(50, 190);
      put(white, times(5, (j) => [x + (l * j) / 4, y + r.gauss() * 0.8]), r.pick([P.chalk, P.bone, "#dfe3f6"]), r.range(2.4, 8) * (p ? 0.7 : 1));
    }
    const out = finish(lay, {
      w, h, brush: true, seed: 6, accentRate: 0.18, edge: 0.3, quant: 12, flow: () => 0, flowWeight: 5,
      layers: [
        { w: 34, len: [3, 6], tol: 0, gap: 0.55, jitter: 12, bristles: 3 },
        { w: 17, len: [4, 11], tol: 34, gap: 0.78, jitter: 14, bristles: 4 },
        { w: 8.5, len: [4, 13], tol: 66, gap: 1.05, jitter: 13, bristles: 2 },
        { w: 4, len: [4, 13], tol: 108, gap: 1.6, jitter: 10, bristles: 1 },
      ],
    });
    const done = onto(out, metal, ruling, white, net, drawn);
    return { ...done, svg: done.svg.replace(/(<svg[^>]*>)/, (head) => head + smear.svg()) };
  },

  seal() {
    const [w, c] = [300, 150];
    const n = noise2(18);
    const drips = [[1.15, 26, 0.17], [2.15, 15, 0.22], [4.3, 11, 0.3], [5.7, 17, 0.2], [0.1, 9, 0.24]];
    const rim = (a) => 116 + 8 * n.fbm(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5, 3) * 1.6 + drips.reduce((s, [d, l, k]) => { const e = Math.atan2(Math.sin(a - d), Math.cos(a - d)); return s + l * Math.exp(-((e / k) ** 2)); }, 0);
    const D = 87;
    const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const height = (x, y, R, edge) => {
      const t = R / edge;
      let z = 30 * Math.sqrt(Math.max(0, 1 - t ** 5)) + 4 * n.fbm(x / 34, y / 34, 3);
      // squeezed-up collar round the die, then the pressed floor
      z += 13 * Math.exp(-(((R - D - 7) / 8) ** 2)) * (1 + 0.5 * n(x / 24, y / 24));
      const floor = 1 - ss(D - 5, D + 2, R);
      z -= 21 * floor;
      z += 3.4 * Math.exp(-(((R - 78) / 1.9) ** 2)) + 2.2 * Math.exp(-(((R - 71) / 1.4) ** 2));
      const a = Math.atan2(y, x);
      if (R > 71 && R < 78) z += 2.6 * Math.max(0, Math.cos(a * 34)) ** 3;
      // the mark: two crossed blades, hollow-ground, swelling to the tips
      const [u, v] = [(x + y) / Math.SQRT2, (x - y) / Math.SQRT2];
      for (const [p, q] of [[u, v], [v, u]]) { const along = Math.abs(p) / 60; if (along < 1.06) { const half = (6.4 + 9 * along ** 1.6) * (1 - ss(0.93, 1.06, along)); const d = Math.abs(q) / (half + 0.01); z += 13 * (1 - ss(0.62, 1.1, d)) - 3.6 * (1 - ss(0, 0.42, d)) * ss(0.12, 0.3, along); } }
      z += 5 * Math.exp(-((R / 9) ** 2));
      if (R < 70 && Math.abs(u) > 17 && Math.abs(v) > 17) z += 1.4 * Math.max(0, n(x / 6, y / 6));
      return z + 0.7 * n(x / 5, y / 5);
    };
    const wax = material("ink", { color: 0x40162c, roughness: 0.46, metalness: 0.08 });
    const model = group(
      surface((u, v) => { const a = u * TAU; const e = rim(a); const R = e * Math.sin((v * Math.PI) / 2) ** 0.9; const [x, y] = [Math.cos(a) * R, Math.sin(a) * R]; return [c + x, c + y, height(x, y, R, e)]; }, 420, 260, wax),
      [[34, 246, 6], [262, 226, 4.6], [250, 40, 3.6]].map(([x, y, q]) => { const d = ball(x, y, q, wax); d.scale.z = 0.6; return d; }),
    );
    const img = grade(expose(model, w, w, { res: 1.8, key: 1.9, dome: 1.4, rim: 1.1, env: 1, keyDir: [-0.22, 0.86, 0.46], cold: 0xa9a0e8 }), { shadow: [22, 8, 26], light: [188, 146, 158], amount: 0.5, contrast: 1.2 });
    const res = 1.8;
    const mid = c * res;
    const r = rng(52);
    const see = dipper(img);
    const out = finish(img, {
      w, h: w, brush: true, seed: 5, accents: [P.plum, P.rose, "#2a1238", "#7c3a52", P.violet], accentRate: 0.22, sigma: 4, quant: 10,
      // round the pressed edge, and pushed about loosely inside the die
      flow: (x, y) => {
        const [dx, dy] = [x - mid, y - mid];
        return Math.hypot(dx, dy) > 70 * res ? Math.atan2(dy, dx) + Math.PI / 2 : n.curl(x / 90, y / 90, 2);
      },
      flowWeight: 1.1,
      detail: (x, y) => (Math.hypot(x - mid, y - mid) < 70 * res ? 1.45 : 1),
      layers: [
        { w: 23, len: [4, 9], tol: 0, gap: 0.66, jitter: 9, bristles: 3 },
        { w: 11, len: [4, 10], tol: 34, gap: 1, jitter: 11, bristles: 2 },
        { w: 5.5, len: [4, 11], tol: 72, gap: 1.4, jitter: 10, bristles: 1 },
        { w: 3, len: [4, 11], tol: 128, gap: 2, jitter: 8, bristles: 1 },
      ],
    }, "", `<path fill="#2a1228" d="M${times(96, (i) => { const a = (i / 96) * TAU; return polar(c, c, rim(a) - 2.5, a).map((v) => v.toFixed(1)).join(" "); }).join("L")}Z"/>`);
    const light = (v) => 0.3 * v[0] + 0.59 * v[1] + 0.11 * v[2];
    // wax pushed round by the brush: long pulls that take the light they lie in and exaggerate it
    const [round, edge, cross, wet] = times(4, sheaf);
    const wax2 = (push) => (x, y) => { const v = see(x, y, 3); return v && tint(v.map((q) => q + (light(v) - 52) * 0.18 + push + r.gauss() * 7), 10); };
    const around = (m, R, wide, o) => { const a0 = r() * TAU; along(m, scaled(times(101, (i) => { const a = a0 + (i / 100) * TAU * 1.04; return polar(c, c, typeof R === "function" ? R(a) : R, a); }), res), wide * res, wax2(0), r, { wobble: 1, ...o }); };
    around(round, (a) => rim(a) - 9, 8, { long: [40, 120], keep: 0.8 });
    around(round, (a) => (rim(a) + D) / 2 + 3, 8, { long: [50, 150], keep: 0.55 });
    around(round, D + 9, 7, { long: [50, 170] });
    around(edge, D + 5, 3.4, { long: [40, 150], keep: 0.8, wobble: 0.6 });
    around(edge, D - 3, 4, { long: [40, 130], keep: 0.5, wobble: 0.8 });
    around(edge, 78, 2.4, { long: [30, 110], keep: 0.8, wobble: 0.4 });
    // the stamp: each blade one loaded pull from the crossing to its tip, then its shaded flank and its lit one
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      const at = (t, o) => [(c + ux * t - uy * o) * res, (c + uy * t + ux * o) * res];
      const lane = (from, to, o0, o1) => times(6, (i) => at(from + ((to - from) * i) / 5, o0 + (o1 - o0) * (i / 5) ** 1.4));
      const flank = light(see(...at(38, 9), 4)) > light(see(...at(38, -9), 4)) ? 1 : -1;
      const tone = (o, push) => { const v = [24, 38, 50].map((t) => see(...at(t, o), 4)).reduce((p, q) => p.map((x, i) => x + q[i] / 3), [0, 0, 0]); return tint(v.map((q, i) => q + push * [1, 0.72, 0.8][i]), 10); };
      // the rounded tip, pushed round the end
      cross.pull([[54, -8.5], [60, -5], [62.5, 0], [60, 5], [54, 8.5]].map(([t, o]) => at(t, o * flank)), tone(0, 14), 7 * res);
      cross.pull(lane(57, 5, flank * -11, flank * -6), tone(-flank * 10, -20), 8 * res);
      cross.pull(lane(60, 3, 0, 0), tone(0, 6), 17 * res);
      wet.pull(lane(60, 14, flank * 7, flank * 3.6), tone(flank * 7, 42), 5 * res);
      wet.pull(lane(54, 24, flank * 8.6, flank * 5), "#d9b3b9", 1.8 * res);
      wet.pull(lane(56, 16, flank * -1.5, 0), tone(0, -24), 3.6 * res);
    }
    cross.pull(scaled([[c - 15, c - 15], [c - 4, c - 3], [c + 7, c + 8], [c + 17, c + 17]], res), "#64303f", 11 * res);
    wet.pull(scaled([[c - 9, c - 13], [c, c - 4], [c + 10, c + 6]], res), "#a8707c", 2.6 * res);
    // wet lights where the wax stands proud
    around(wet, (a) => rim(a) - 15, 3, { long: [16, 70], keep: 0.5, wobble: 2 });
    for (const [a0, a1, d, wide, tone] of [[-2.36, -1.9, 19, 8, "#a87583"], [-2.22, -1.72, 13, 6, "#c4949c"], [-2.16, -1.88, 17, 3.6, "#e8cdcb"], [-1.28, -0.98, 13, 4, "#a36a7c"], [2.86, 3.2, 14, 3.4, "#8d5468"], [-0.62, -0.42, 13, 3, "#8a5670"]]) wet.pull(times(6, (i) => { const a = a0 + ((a1 - a0) * i) / 5; return polar(mid, mid, (rim(a) - d + 2 * Math.sin(i * 1.3)) * res, a); }), tone, wide * res);
    // the spilt drops, a touch each and a light on it
    for (const [x, y, q] of [[34, 246, 6], [262, 226, 4.6], [250, 40, 3.6]]) {
      cross.pull(scaled([[x - q * 0.35, y], [x + q * 0.35, y + 0.4]], res), "#4a1c34", q * 1.9 * res);
      wet.pull(scaled([[x + q * 0.6, y + q * 0.4], [x, y + q * 0.75], [x - q * 0.6, y + q * 0.3]], res), "#1e0a1e", q * 0.5 * res);
      wet.pull(scaled([[x - q * 0.5, y - q * 0.1], [x - q * 0.2, y - q * 0.5], [x + q * 0.35, y - q * 0.5]], res), "#a86f80", q * 0.5 * res);
    }
    for (let i = 0; i < 46; i++) { const [x, y] = polar(c, c, r() ** 0.6 * 108, r() * TAU); wet.pull(scaled([[x, y], [x + r.gauss() * 3, y + r.gauss() * 3]], res), r.pick(["#1a0a22", "#b58494", "#3d2a5e"]), r.range(1.5, 3.5)); }
    return onto(out, round, edge, cross, wet);
  },
};
