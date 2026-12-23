import { ACCENT, P, blend, plate, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { acanthus, ball, box, expose, grade, group, lathe, lathe3z, material, place, plate3, ring, rgb, rod, spiral, surface, THREE, tube, volute } from "../studio.js";
import { CX, CY, TAU, arc, archPts, board, chalk, cord, css, finish, gondola, polar, ruled, stroke, times, wash, wrought } from "./wheel-kit.js";

const [W, H, RES] = [460, 700, 1.4];
const shot = (model, over = {}, tone = {}) => grade(expose(model, W, H, { res: RES, rim: 0.55, cold: 0xb4bfe8, ...over }), { contrast: 1.3, amount: 0.5, ...tone });

/**
 * One carriage: cut paper behind, a painted scene in the arch, the carved frame,
 * then whatever climbs out over it.
 */
function carriage({ frame, behind, wall, mid, front, vectors = "", under = "", seed = 3, accents = ACCENT.metal, focus = [] }) {
  const b = board(W, H, RES);
  const { g } = b;
  behind?.(b);
  g.save();
  b.path(archPts(174, 592));
  g.clip();
  wall(b);
  for (const m of mid ?? []) typeof m === "function" ? m(b) : b.lay(shot(m), { shadow: [9, 13, 12, 0.75] });
  // the frame's own shade falls into the picture
  b.path(archPts(174, 592));
  g.shadowBlur = 26 * RES;
  g.shadowOffsetX = 5 * RES;
  g.shadowOffsetY = 9 * RES;
  g.shadowColor = css("#04061a", 0.95);
  g.lineWidth = 9;
  g.strokeStyle = "#070a1e";
  g.stroke();
  g.restore();
  b.lay(shot(gondola(frame)), { shadow: [3, 5, 6, 0.6] });
  for (const m of front ?? []) typeof m === "function" ? m(b) : b.lay(shot(m), { shadow: [7, 10, 9, 0.7] });
  b.grit(0.28);
  const n = noise2(seed);
  // spend the fine strokes on the subject, not on every bead of the frame
  const detail = (sx, sy) => {
    const [x, y] = [sx / RES, sy / RES];
    let k = 1.3;
    for (const [fx, fy, R, t] of focus) if (Math.hypot(x - fx, y - fy) < R) k = Math.min(k, t);
    return k;
  };
  return finish(b, { brush: true, bed: "#23285a", seed, accents, accentRate: 0.17, flow: (x, y) => n.curl(x / 260, y / 260, 2), flowWeight: 0.25, detail, specks: 260, speckTones: [P.bone, P.ochre, P.midnight, P.periwinkle] }, vectors, under);
}

/** Paper disc with cut rays, half hidden behind the frame. */
const disc = (b, x, y, R, color, ray, seed) =>
  b.paper(times(40, (i) => polar(x, y, R, (i / 40) * TAU)), color, {
    seed, edge: ray,
    inner: (g, r) => {
      g.strokeStyle = ray;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        g.globalAlpha = r.range(0.3, 0.9);
        g.lineWidth = r.range(0.5, 1.6);
        g.beginPath();
        g.moveTo(...polar(x, y, R * r.range(0.45, 0.62), a));
        g.lineTo(...polar(x, y, R * r.range(0.8, 0.94), a));
        g.stroke();
      }
    },
  });

/** Klimt's trick: uneven gold tiles, some with an eye or a spiral in them. */
function tesserae(g, r, x0, y0, w, h, tones, size = [8, 19]) {
  for (let y = y0; y < y0 + h; ) {
    const th = r.range(size[0] * 0.8, size[1] * 0.8);
    for (let x = x0 + r.range(-8, 0); x < x0 + w; ) {
      const tw = r.range(...size);
      g.fillStyle = r.pick(tones);
      g.fillRect(x + 0.7, y + 0.7 + r.gauss(), tw - 1.6, th - 1.6);
      const k = r();
      g.strokeStyle = g.fillStyle === "#34408f" ? P.straw : "#2a1c30";
      g.lineWidth = 1.2;
      g.beginPath();
      if (k < 0.14) g.arc(x + tw / 2, y + th / 2, Math.min(tw, th) * 0.27, 0, 7);
      else if (k < 0.24) { g.moveTo(x + 2, y + th - 2); g.lineTo(x + tw / 2, y + 2); g.lineTo(x + tw - 2, y + th - 2); }
      else if (k < 0.3) for (let q = 3; q < th - 2; q += 3.4) { g.moveTo(x + 2, y + q); g.lineTo(x + tw - 2, y + q); }
      g.stroke();
      x += tw;
    }
    y += th;
  }
}
const polyline = (g, pts, color, lw, a = 1) => {
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = color;
  g.lineWidth = lw;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.restore();
};
/** A struck coin about the origin, face to the viewer. */
function coin(x, y, z, R, rx, ry, mat, sign = 6) {
  const c = group(
    lathe3z(0, 0, [[0.1, 3], [R * 0.72, 3], [R * 0.76, 4.6], [R * 0.93, 4.6], [R, 3], [R, -3], [R * 0.93, -4.6], [0.1, -3]], mat),
    times(28, (i) => ball(...polar(0, 0, R * 0.67, (i / 28) * TAU), R * 0.035, mat, 3)),
    times(sign, (i) => acanthus([0, 0], polar(0, 0, R * 0.56, (i / sign) * TAU - Math.PI / 2), R * 0.34, mat, { z: 3, curl: 0, lobes: 2 })),
    ball(0, 0, R * 0.13, mat, 4),
  );
  return place(c, x, y, z, rx, ry, 0.3);
}
const glowing = (color) => new THREE.MeshBasicMaterial({ color });

export default {
  wheel() {
    const [C, c] = [1800, 900];
    const r = rng(3);
    // half-metal, so the lamp and not the room decides the lights: it has to look right at any turn
    const si = material("silver", { color: 0xaab2d4, metalness: 0.66, roughness: 0.36 });
    const st = material("steel", { color: 0x5d6bb0, metalness: 0.6, roughness: 0.45 });
    const ir = material("iron", { color: 0x303a7c, metalness: 0.6 });
    const go = material("gold", { color: 0xc9994a, metalness: 0.7, roughness: 0.38 });
    const lamp = glowing(0xffcf6a);
    const at = (R, deg, z = 0) => [...polar(c, c, R, ((deg - 90) * Math.PI) / 180), z];
    const vol = (R, deg, size, start, dir, mat, over = {}) => { const [x, y] = at(R, deg); return volute(x, y, size, ((deg - 90) * Math.PI) / 180 + start, dir, mat, { w: size * 0.15, turns: 1.5, ...over }); };
    // Bars, hoops and scrolls are painted along their length by `wrought`; everything
    // else is an ornament that stands on them and goes to `paint`.
    const [bars, runs] = [[], []];
    /** The wheel is painted as one half and laid down twice: keep the bars of that half. */
    const CUT = 0.17;
    const bar = (mesh, pts, R, z, long) => {
      const n = pts.length;
      const mean = pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
      if ((mean[0] - c) * Math.sin(CUT) - (mean[1] - c) * Math.cos(CUT) > 0) runs.push({ pts, r: R, z, long });
      bars.push(mesh);
      return mesh;
    };
    const hoop = (R, q, mat, z, long = [150, 330]) => {
      runs.push({ pts: arc(c, c, R, CUT - Math.PI - 0.02, CUT + 0.02, 5), r: q, z, long });
      const m = ring(c, c, R, q, mat, z);
      bars.push(m);
      return m;
    };
    const strut = (a, b, q, mat, long = [90, 150]) => bar(rod(a, b, q, mat), [a, b], q, a[2], long);
    /** Leaves and beads get their own strokes over the painted ground. */
    const top = [];
    const mine = ([x, y]) => (x - c) * Math.sin(CUT) - (y - c) * Math.cos(CUT) > 0;
    const leaf = (a, b, width, mat, o = {}) => {
      const tip = 1 - 0.33 * (o.curl ?? 0.35);
      if (mine([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) top.push({ leaf: true, pts: [a, [a[0] + (b[0] - a[0]) * tip, a[1] + (b[1] - a[1]) * tip]], r: (t) => (width / 2) * 0.88 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)) ** 0.75, z: o.z ?? 0 });
      return acanthus(a, b, width, mat, o);
    };
    const knob = ([x, y], q, mat, z) => {
      if (mine([x, y])) top.push({ dot: true, pts: [[x, y]], r: q, z: z + q });
      const m = ball(x, y, q, mat, z);
      if (q < 10) bars.push(m);
      return m;
    };
    /** A small ring: drawn round, in a few short pulls. */
    const eyelet = ([x, y], R, q, mat, z) => {
      if (mine([x, y])) top.push({ pts: arc(x, y, R, 0.4, TAU + 0.9, 2), r: q * 1.15, z, long: [14, 22], plain: true });
      const m = ring(x, y, R, q, mat, z);
      bars.push(m);
      return m;
    };
    const collar = (R, q, mat, z) => { top.push({ pts: arc(c, c, R, CUT - Math.PI - 0.07, CUT + 0.05, 3), r: q, z, long: [40, 74] }); return ring(c, c, R, q, mat, z); };
    const parts = [
      hoop(868, 8.5, si, 10), hoop(856, 2.6, go, 16), hoop(800, 7.5, si, 10), hoop(811, 2.4, go, 16), hoop(834, 2.6, st, 4),
      hoop(470, 4.6, si, 6), hoop(458, 2, go, 6), hoop(640, 3, st, 0), hoop(262, 5, si, 8), hoop(250, 1.8, go, 8),
      times(100, (i) => { const [a, m, b] = [i * 3.6, (i + 0.5) * 3.6, (i + 1) * 3.6]; return [strut(at(864, a, 4), at(804, m, 4), 2.6, st), strut(at(804, m, 0), at(864, b, 0), 2.6, ir), i % 2 ? knob(at(834, m), 4.6, go, 8) : eyelet(at(834, m), 6.4, 1.8, si, 8)]; }),
      times(60, (i) => { const big = i % 6 === 0; const R = big ? 9 : 6; const p = at(883 - R, i * 6); return [knob(p, R, lamp, 22), eyelet(p, R + 0.8, 1.5, go, 20), leaf(at(848, i * 6), at(870, i * 6), 13, go, { z: 18, curl: 0.2, lobes: 2 })]; }),
    ];
    for (let k = 0; k < 10; k++) {
      const d = k * 36;
      const A = (R, w, z = 0) => { const [x, y] = polar(c, c, R, ((d - 90) * Math.PI) / 180); const q = (d * Math.PI) / 180; return [x + Math.cos(q) * w, y + Math.sin(q) * w, z]; };
      const half = (R) => 9 + (R - 130) * 0.021;
      for (const s of [-1, 1]) { const rail = [[130, 9], [300, half(300)], [470, half(470)], [800, half(800)]].map(([R, x]) => A(R, s * x, 6)); parts.push(bar(tube(rail, 5.4, si, { seg: 60, sides: 10 }), rail, 5.4, 6, [130, 260])); }
      times(17, (i) => { const [R0, R1] = [160 + i * 37, 197 + i * 37]; if (Math.abs((R0 + R1) / 2 - 470) < 60) return; const s = i % 2 ? 1 : -1; parts.push(strut(A(R0, -s * half(R0), 2), A(R1, s * half(R1), 2), 2, st), strut(A(R0, s * half(R0), -4), A(R1, -s * half(R1), -4), 1.7, ir)); });
      // turned knops and leaves on the spoke
      for (const [R, q] of [[300, 11], [470, 21], [640, 13], [775, 12]]) parts.push(knob(A(R, 0), q, si, 14), ring(...A(R, 0).slice(0, 2), q * 1.18, 2.4, go, 16), knob(A(R, 0), q * 0.4, go, 14 + q));
      for (const [R, L, w, m] of [[488, 86, 36, si], [452, -86, 36, si], [652, 52, 25, go], [628, -52, 25, go], [310, 44, 22, si], [764, -46, 24, si]]) parts.push(leaf(A(R, 0), A(R + L, 0), w, m, { z: 14, curl: 0.15, lobes: 5 }));
      // wrought scrolls: a stem leaves its root, sweeps out and winds into an eye. Points are [R, across].
      const wind = (axis, s, root, ctrl, eye, q, dir, w, mat, z = 6) => {
        const start = [eye[0], eye[1] - q * (dir[1] ?? 1)];
        const lead = [start[0] - dir[0] * q * 1.5, start[1]];
        const stem = times(9, (i) => { const t = i / 9; const u = 1 - t; return [0, 1].map((k) => u ** 3 * root[k] + 3 * u * u * t * ctrl[k] + 3 * u * t * t * lead[k] + t ** 3 * start[k]); });
        const coil = times(30, (i) => { const t = i / 29; const a = t * TAU * 1.45; const R = q * (1 - 0.86 * t ** 0.85); return [eye[0] + Math.sin(a) * R * dir[0], eye[1] - Math.cos(a) * R * (dir[1] ?? 1)]; });
        const g = (axis * Math.PI) / 180;
        const world = ([R, x]) => { const [px, py] = polar(c, c, R, g - Math.PI / 2); return [px + Math.cos(g) * x * s, py + Math.sin(g) * x * s, z]; };
        const all = [...stem, ...coil].map(world);
        const [ex, ey] = all[all.length - 1];
        const thin = (t) => w * (1.1 - 0.55 * t);
        return [bar(tube(all, thin, mat, { seg: 90, sides: 8 }), all, thin, z, [q * 2, q * 3.4]), knob([ex, ey], w * 1.15, mat === go ? si : go, z + 2)];
      };
      for (const s of [-1, 1]) {
        const e = k % 5 < 2 ? 2 : -3;
        parts.push(
          leaf(A(478, s * 12), A(540, s * 44), 24, go, { z: 14, curl: 0.3 }), leaf(A(462, s * 12), A(406, s * 40), 24, go, { z: 14, curl: 0.3 }),
          wind(d, s, [482, 14], [560, 44], [600, 118 + e], 47, [1], 6.4, si), wind(d, s, [548, 36], [600, 62], [668 + e, 64], 24, [1, -1], 4.4, go, 4),
          wind(d, s, [794, 20], [730, 30], [708, 116 + e], 44, [-1], 6.2, si), wind(d, s, [726, 48], [700, 40], [664, 146], 20, [-1], 4, st, 2),
          wind(d, s, [276, 12], [330, 30], [384, 76 + e], 29, [1], 5.2, si), wind(d, s, [464, 14], [430, 20], [424, 56], 17, [-1], 4, go),
          wind(d + 18, s, [474, 2], [500, 4], [530, 26], 17, [1], 4, st), wind(d + 18, s, [794, 2], [770, 6], [744, 38], 25, [-1], 4.8, go),
          leaf(A(566, s * 62), A(626, s * 52), 20, si, { z: 12, curl: 0.3 }), leaf(A(716, s * 74), A(764, s * 94), 20, go, { z: 12, curl: 0.3 }), leaf(A(346, s * 44), A(396, s * 34), 17, go, { z: 12, curl: 0.3 }),
          ((l) => bar(tube(l, 4, si, { sides: 8 }), l, 4, 0, [80, 120]))([at(168, d + s * 6), at(210, d + s * 13), at(250, d + s * 16)]),
        );
      }
      const m = d + 18;
      parts.push(
        leaf(at(480, m), at(590, m), 34, si, { z: 10, curl: 0.15, lobes: 5 }), leaf(at(790, m), at(716, m), 30, go, { z: 10, curl: 0.15, lobes: 4 }), leaf(at(262, m), at(350, m), 28, si, { z: 10, curl: 0.15, lobes: 5 }), leaf(at(462, m), at(398, m), 22, go, { z: 10, curl: 0.15 }),
        knob(at(608, m), 9, go, 10), knob(at(700, m), 6, si, 10), knob(at(362, m), 7, go, 10), knob(at(470, m), 11, si, 10), ring(...at(470, m).slice(0, 2), 13, 2, go, 10),
        strut(at(616, m), at(692, m), 2.4, st),
      );
    }
    // hub: a dished boss with gadroons, two rows of leaves and a glass eye
    parts.push(
      lathe3z(c, c, [[160, 0], [160, 14], [152, 20], [146, 14], [138, 14], [126, 26], [104, 34], [98, 30], [84, 30], [70, 44], [56, 60], [46, 62], [40, 54], [30, 54]], si, 4),
      collar(160, 5, go, 14), collar(142, 3, go, 22), ring(c, c, 100, 3.4, go, 38), collar(42, 4, go, 66),
      times(40, (i) => knob(polar(c, c, 151, (i / 40) * TAU), 4.6, i % 2 ? si : go, 24)),
      times(20, (i) => leaf(polar(c, c, 60, ((i + 0.5) / 20) * TAU), polar(c, c, 134, ((i + 0.5) / 20) * TAU), 25, si, { z: 40, curl: 0.1, lobes: 5, cup: 0.7 })),
      times(20, (i) => leaf(polar(c, c, 58, (i / 20) * TAU), polar(c, c, 106, (i / 20) * TAU), 17, go, { z: 58, curl: 0.1, lobes: 4, cup: 0.7 })),
      times(10, (i) => leaf(polar(c, c, 150, ((i + 0.5) / 10) * TAU), polar(c, c, 196, ((i + 0.5) / 10) * TAU), 30, go, { z: 12, curl: 0.2, lobes: 4 })),
      ball(c, c, 34, material("enamel", { color: 0x2f49b8 }), 42), times(10, (i) => knob(polar(c, c, 49, (i / 10) * TAU), 4, si, 70)), times(8, (i) => rod([...polar(c, c, 10, (i / 8) * TAU), 76], [...polar(c, c, 33, (i / 8) * TAU), 62], 2, go)), ball(c, c, 9, go, 74),
    );
    const model = group(parts);
    const img = grade(expose(model, C, C, { res: 1, keyDir: [-0.12, 0.2, 1], key: 0.85, dome: 0.7, rim: 0.2, env: 1, cold: 0xb4bfe8 }), { contrast: 1.45, amount: 0.5 });
    // The wheel turns, so its light may not have a side: fold the study onto its own
    // half turn, paint one half, and lay it down twice.
    const d = img.data;
    const N = C * C;
    for (let i = 0; i < N / 2; i++) {
      const [p, q] = [i * 4, (N - 1 - i) * 4];
      const al = Math.max(d[p + 3], d[q + 3]);
      const [wp, wq] = [d[p + 3], d[q + 3]].map((v) => v / (d[p + 3] + d[q + 3] || 1));
      for (let k = 0; k < 3; k++) { const v = d[p + k] * wp + d[q + k] * wq; d[p + k] = d[q + k] = (v - 116) * 1.34 + 116; }
      // gold is a glint here, not a colour scheme
      const l = 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2];
      for (let k = 0; k < 3; k++) d[p + k] = d[q + k] = d[p + k] + (l - d[p + k]) * (d[p] > d[p + 2] ? 0.3 : 0.12);
      d[p + 3] = d[q + 3] = al;
    }
    const whole = new ImageData(new Uint8ClampedArray(d), C, C);
    for (const m of bars) m.visible = false;
    const hide = expose(model, C, C, { res: 1, passes: 1 });
    const iron = wrought(whole, runs, { hide, seed: 9 });
    const crown = wrought(whole, top, { seed: 21 });
    // dark glass behind the hub's spokes, so the eye never shows the sky
    const pupil = `<g data-brush="1" fill="none">${times(6, (i) => { const [o, l] = [3 + i * 5.6, Math.sqrt(37 ** 2 - (3 + i * 5.6) ** 2)]; const m = [c + Math.sin(CUT) * o, c - Math.cos(CUT) * o]; return stroke([-1, 0, 1].map((s) => [m[0] + Math.cos(CUT) * l * s, m[1] + Math.sin(CUT) * l * s]), i % 2 ? "#0c1040" : "#141c58", 15); }).join("")}</g>`;
    const [nx, ny] = [Math.sin(CUT), -Math.cos(CUT)];
    for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const i = (y * C + x) * 4 + 3; d[i] = (x - c) * nx + (y - c) * ny < -7 ? 0 : Math.min(d[i], hide.data[i]); }
    const { body, count } = paint(img, {
      brush: true, accents: ACCENT.metal, accentMix: 0.4, quant: 17, seed: 3, accentRate: 0.16, sigma: 3, edge: 0.35,
      layers: [
        { w: 13, len: [4, 9], tol: 0, gap: 0.75, jitter: 13, bristles: 3 },
        { w: 7, len: [5, 13], tol: 105, gap: 1.05, jitter: 14, bristles: 2 },
        { w: 4.2, len: [5, 14], tol: 175, gap: 1.5, jitter: 12 },
        { w: 2.6, len: [5, 14], tol: 290, gap: 2.5, jitter: 7 },
      ],
      detail: (x, y) => (Math.hypot(x - c, y - c) < 200 ? 0.85 : 1.6),
      specks: 400, speckTones: [P.bone, P.ochre, P.midnight],
    });
    return { svg: plate(C, C, 1, `<g id="wheel-half">${iron.body}${pupil}${body}${crown.body}</g><use href="#wheel-half" transform="rotate(180 ${c} ${c})"/>`), study: whole, count: count + iron.count + crown.count };
  },

  lantern() {
    const [w, h, m] = [280, 420, 140];
    const n = noise2(5);
    const [go, si, ir] = [material("gold", { color: 0xc89648 }), material("silver", { color: 0xd6daea }), material("iron", { color: 0x39427a })];
    const hot = ramp([[0, "#4a2416"], [0.3, "#a4571c"], [0.55, "#dc962c"], [0.8, "#f8d776"], [1, "#fffbe8"]]);
    const glass = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const six = (R, y, a0 = 0) => times(6, (i) => { const a = a0 + ((i + 0.5) / 6) * TAU; return [m + Math.sin(a) * R, y, Math.cos(a) * R * 0.8]; });
    const [hi, lo] = [six(46, 168), six(68, 300)];
    const panes = times(6, (i) => {
      const [p, q, s, t] = [hi[i], hi[(i + 1) % 6], lo[i], lo[(i + 1) % 6]];
      const f = (u, v) => [0, 1, 2].map((d) => (p[d] + (q[d] - p[d]) * u) * (1 - v) + (s[d] + (t[d] - s[d]) * u) * v);
      return surface(f, 24, 34, glass, (u, v) => {
        const [x, y] = f(u, v);
        const flame = Math.exp(-(((x - m) / 13) ** 2 + ((y - 250) / 30) ** 2));
        const halo = Math.exp(-(((x - m) / 48) ** 2 + ((y - 246) / 54) ** 2));
        return rgb(css(hot(Math.min(1, 0.2 + 0.52 * halo + 0.46 * flame + 0.34 * n.fbm(x / 13, y / 19 + i, 4)))).replace(/,[\d.]+\)$/, ")").replace("rgba", "rgb"));
      });
    });
    const face = (i, z = 3) => { const [s, t] = [lo[i], lo[(i + 1) % 6]]; const [p, q] = [hi[i], hi[(i + 1) % 6]]; const mid = (a, b, k) => a.map((v, d) => v + (b[d] - v) * k); const g = (u, v) => { const o = mid(mid(p, q, u), mid(s, t, u), v); return [o[0], o[1], o[2] + z]; }; return g; };
    const front = [5, 0, 1, 4].filter((i) => lo[i][2] + lo[(i + 1) % 6][2] > 0);
    const LEAD = [[[0.5, 0.06], [0.9, 0.42], [0.5, 0.8], [0.1, 0.42], [0.5, 0.06]], [[0.1, 0.42], [0.04, 0.2]], [[0.9, 0.42], [0.96, 0.2]], [[0.5, 0.8], [0.5, 0.98]], [[0.03, 0.96], [0.2, 0.78], [0.5, 0.8], [0.8, 0.78], [0.97, 0.96]], [[0.5, 0.06], [0.5, 0]]];
    const ARM = (s) => [[m + s * 62, 166, 10], [m + s * 88, 180, 10], [m + s * 84, 214, 10], [m + s * 74, 232, 10]];
    const HOOK = [[140, 54, 0], [140, 44, 0], [148, 39, 0], [154, 28, 0], [148, 14, 0], [136, 11, 0], [127, 18, 0], [127, 27, 0]];
    const model = group(
      panes,
      hi.map((p, i) => [rod(p, lo[i], 3.4, si), ball(p[0], p[1], 5.4, go, p[2]), ball(lo[i][0], lo[i][1], 6, go, lo[i][2]), rod(p, hi[(i + 1) % 6], 3, si), rod(lo[i], lo[(i + 1) % 6], 3.6, si)]),
      // leading: a lozenge and tendrils over every near pane
      front.map((i) => { const g = face(i); return LEAD.map((l) => tube(l.map(([u, v]) => g(u, v)), 1.5, ir, { sides: 6 })); }),
      // roof: two ogee tiers, pierced, with a crown of leaves
      lathe(m, [[3, 52], [10, 56], [12, 62], [7, 68], [9, 74], [20, 80], [27, 92], [23, 100], [21, 106]], si), lathe(m, [[20, 104], [28, 106], [29, 110], [28, 113], [20, 114]], go),
      lathe(m, [[21, 112], [24, 122], [36, 138], [56, 150], [66, 158], [66, 166], [56, 170], [40, 170]], si),
      times(14, (i) => { const a = -1.45 + (i / 13) * 2.9; return [acanthus([m + Math.sin(a) * 25, 116], [m + Math.sin(a) * 58, 152], 15, i % 2 ? go : si, { z: Math.cos(a) * 44 + 14, curl: 0.15, lobes: 4 }), ball(m + Math.sin(a) * 66, 162, 3.2, go, Math.cos(a) * 66)]; }),
      times(7, (i) => { const a = -1.2 + i * 0.4; return [ball(m + Math.sin(a) * 25, 90, 4, glowing(0xffbe52), Math.cos(a) * 24), ring(m + Math.sin(a) * 26, 90, 4.6, 1.3, go, Math.cos(a) * 26)]; }),
      times(9, (i) => { const a = -1.4 + i * 0.35; return acanthus([m + Math.sin(a) * 62, 158], [m + Math.sin(a) * 78, 138 + Math.abs(a) * 6], 15, i % 2 ? si : go, { z: Math.cos(a) * 60, curl: 0.4, lobes: 3 }); }),
      // base
      lathe(m, [[52, 298], [76, 302], [80, 307], [76, 312], [60, 316], [56, 322], [64, 328], [52, 342], [30, 352], [17, 358], [13, 364], [18, 370], [12, 378], [5, 384], [7, 390], [3, 398], [1, 406]], si), lathe(m, [[70, 300], [81, 304], [82, 307], [81, 310], [70, 313]], go), lathe(m, [[10, 366], [19, 368], [20, 371], [18, 374], [10, 376]], go),
      times(17, (i) => { const a = -1.5 + (i / 16) * 3; return [ball(m + Math.sin(a) * 61, 322, 3.4, i % 2 ? go : si, Math.cos(a) * 61), acanthus([m + Math.sin(a) * 60, 330], [m + Math.sin(a) * 20, 356], 14, i % 2 ? si : go, { z: Math.cos(a) * 50 + 10, curl: 0, lobes: 4 })]; }),
      [-1, 1].map((s) => [volute(m + s * 84, 322, 13, s > 0 ? Math.PI : 0, -s, si, { w: 3, z: 10 }), rod([m + s * 86, 334, 10], [m + s * 87, 344, 10], 1, go), lathe(m + s * 87, [[1, 342], [4, 348], [6, 356], [3, 362], [1, 368]], go, { z: 10 }), tube(ARM(s), (t) => 3.4 - t * 1.6, si), volute(m + s * 78, 240, 9, s > 0 ? -1.4 : Math.PI + 1.4, s, go, { w: 2.2, z: 10 })]),
      // hook and ring
      tube(HOOK, (t) => 4 - t * 2, si, { seg: 80 }), ball(127, 28, 3, go),
    );
    const res = 1.7;
    const study = grade(expose(model, w, h, { res, rim: 0.6, cold: 0xb4bfe8 }), { contrast: 1.26, amount: 0.4, gold: 1 });
    // the thin ironwork is drawn last, each bar along its own length
    const bent = (pts) => (pts.length < 3 ? pts : new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))).getSpacedPoints(pts.length * 8).map((p) => [p.x, p.y]));
    const line = (pts, r, long, z = 0) => ({ pts: bent(pts).map(([x, y]) => [x * res, y * res]), r: typeof r === "function" ? (t) => r(t) * res : r * res, long, z });
    const iron = wrought(study, [
      ...front.flatMap((i) => { const g = face(i); return LEAD.map((l) => line(l.map(([u, v]) => g(u, v)), 1.5, [40, 90])); }),
      ...[0, 1, 4, 5].map((i) => line([hi[i], lo[i]], 3.4, [90, 170], 1)).filter((_, i) => hi[[0, 1, 4, 5][i]][2] > 0),
      line(HOOK, (t) => 4 - t * 2, [40, 70], 2),
      ...[-1, 1].flatMap((s) => [line(ARM(s), (t) => 3.4 - t * 1.6, [50, 90], 2), line(spiral(m + s * 78, 240, 9, 1.4, s > 0 ? -1.4 : Math.PI + 1.4, 1.4, s), (t) => 2.2 * (1 - 0.55 * t), [16, 30], 2), line(spiral(m + s * 84, 322, 13, 2, s > 0 ? Math.PI : 0, 1.4, -s), (t) => 3 * (1 - 0.55 * t), [20, 36], 2), { ...line([[m + s * 87, 341], [m + s * 87, 369]], (t) => 6.6 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), [], 3), leaf: true }]),
    ], { seed: 12 });
    // the flame's own white, so that nothing darker can show through it
    const glow = `<g data-brush="1" fill="none">${times(6, (i) => stroke([[m - 14 + i * 6, 288 - Math.abs(i - 2.5) * 6], [m - 13 + i * 5.4, 214 + Math.abs(i - 2.5) * 9]], i % 5 ? "#fdf3cf" : "#f6d77c", 13)).join("")}</g>`;
    const out = finish(study, {
      w, h, brush: true, bed: "#c98a2c", seed: 5, accents: ACCENT.gold, accentRate: 0.14, specks: 90, speckTones: [P.straw, P.umber, P.midnight],
      layers: [{ w: 22, len: [3, 7], tol: 0, gap: 0.72, jitter: 12, bristles: 2 }, { w: 10, len: [4, 10], tol: 74, gap: 1, jitter: 14, bristles: 2 }, { w: 5.4, len: [4, 11], tol: 88, gap: 1.1, jitter: 11 }, { w: 3.2, len: [4, 12], tol: 128, gap: 1.4, jitter: 8 }],
    }, "", glow);
    return { ...out, svg: out.svg.replace("</svg>", `${iron.body}</svg>`), count: out.count + iron.count };
  },

  "card-sweeper"() {
    const r = rng(12);
    const n = noise2(23);
    const [go, si] = [material("gold", { metalness: 0.7, color: 0xe2b050 }), material("silver", { color: 0xd6daea, metalness: 0.75 })];
    const clay = ["#7a4a50", "#95604e", "#62405a", "#a97c62", "#4c3860", "#8a5a5e"].map((c) => material("stone", { color: c, bumpScale: 3 }));
    const potClay = ["#e0b09a", "#ecc6a0", "#cf9fa2"].map((c) => material("stone", { color: c, bumpScale: 4 }));
    const slates = ["#3b4680", "#57609c", "#2a3268", "#6f6a9e", "#46406f"].map((c) => material("stone", { color: c, bumpScale: 3 }));
    const mortar = material("stone", { color: 0x2a2146 });
    const stack = [box(146, 474, 168, 130, 40, mortar)];
    for (let k = 0; k < 9; k++)
      for (let x = 144 - (k % 2) * 13, i = 0; x < 314; i++) {
        const w = r.range(23, 29);
        const [a, z] = [Math.max(144, x), Math.min(316, x + w)];
        if (z - a > 6) stack.push(place(box(-(z - a) / 2 + 0.8, -6.3, z - a - 1.6, 12.6, 42, r.pick(clay), 0, 2), (a + z) / 2, 484 + k * 14, 3 + r.gauss() * 1.6, 0, 0, r.gauss() * 0.012));
        x += w;
      }
    [[138, 462, 184, 9], [142, 452, 176, 10], [150, 470, 160, 7]].forEach(([x, y, w, h], j) => { for (let q = x; q < x + w - 4; ) { const l = Math.min(r.range(24, 40), x + w - q); stack.push(box(q, y + r.gauss(), l - 1.4, h, 52 + j * 6, r.pick(clay), 4, 2)); q += l; } });
    const pot = (x, top, R, c) =>
      lathe(x, [[R + 6, 454], [R + 6, 448], [R + 2, 444], [R - 1, 430], [R - 3, top + 20], [R - 2, top + 16], [R + 3, top + 13], [R + 3, top + 9], [R - 1, top + 6], [R + 4, top + 2], [R + 4, top - 3], [R - 1, top - 4], [R - 4, top + 6], [2, top + 8]], c, { smooth: false, z: 18 });
    const [bx, by] = [238, 226];
    const bristle = material("ink", { color: 0x1b1c3c, roughness: 0.5 });
    const straw = material("wood", { color: 0x8a6a3c });
    const brush = group(
      cord([[230, 420, 30], [231, 340, 32], [234, 290, 34], [bx, by + 10, 36]], 5, material("wood", { color: 0x7a5a34 }), { pitch: 7, k: 0.7 }),
      times(300, (i) => {
        // tufts, not an even fan
        const a = (Math.floor(r() * 26) / 26) * TAU + r.gauss() * 0.13;
        const lift = r.range(-0.75, 0.9);
        const L = r.range(56, 106) * Math.cos(lift * 0.6);
        const k = r.gauss() * 0.16 + 0.1;
        const p = (d, bend, sag) => [bx + Math.cos(a + bend) * d, by + Math.sin(a + bend) * d * 0.94 + sag, 40 + lift * d * 0.5];
        return tube([p(8, 0, 0), p(L * 0.5, k * 0.3, -2), p(L, k, 5)], (t) => 2.1 - t * 1, i % 9 === 0 ? straw : i % 31 === 0 ? si : bristle, { sides: 5, seg: 12 });
      }),
      lathe3z(bx, by, [[0.1, 26], [7, 25], [10, 20], [17, 18], [20, 12], [20, 4], [26, 0]], si, 40),
      lathe3z(bx, by, [[7, 27], [9, 29], [11, 25]], go, 40),
      ball(bx, by, 6, go, 66),
    );
    const coins = [[116, 236, 26, 0.7, 0.5], [352, 178, 31, -0.5, -0.6], [366, 330, 22, 0.9, 0.3], [98, 372, 20, -0.9, 0.5], [304, 118, 19, 0.6, -0.9], [160, 142, 17, -0.4, 0.8], [312, 392, 16, 1.0, -0.2], [172, 330, 13, 0.3, 1.0], [410, 252, 15, 0.8, 0.7], [50, 292, 14, -0.9, -0.5], [408, 96, 13, 0.2, 0.9]];
    return carriage({
      seed: 8, accents: ACCENT.night, focus: [[238, 226, 100, 0.8], [230, 430, 88, 0.6], [116, 236, 34, 0.6], [352, 178, 40, 0.6], [366, 330, 30, 0.6], [98, 372, 28, 0.6]],
      frame: { crest: "pediment", post: "spool", band: "egg", seed: 5, lean: 4 },
      behind: (b) => {
        disc(b, 392, 146, 50, "#b9707a", "#f0d6c4", 2);
        b.paper([[18, 150], [92, 84], [120, 190], [26, 240]], "#2a3da8", { seed: 4, edge: P.straw });
        b.paper([[400, 380], [452, 396], [444, 540], [400, 540]], "#e2dccb", { seed: 9 });
      },
      wall: (b) => {
        const air = ramp([[0, "#141c58"], [0.24, "#3a3f94"], [0.45, "#7d68a6"], [0.64, "#c98f98"], [0.8, "#e4b995"], [1, "#d29a48"]]);
        wash(b, (x, y) => {
          const v = (y - 120) / 380 + 0.2 * n.fbm(x / 110 + n.fbm(x / 60, y / 40, 3), y / 34, 4);
          const c = air(Math.max(0, Math.min(1, v)));
          const f = Math.max(0, n.fbm(x / 80 + 4, y / 22 + n.fbm(x / 50, y / 50, 2), 4) - 0.08);
          return blend(c, y < 330 ? "#efd9c6" : "#5a477f", f * 1.7);
        });
        const { g } = b;
        // three receding rows of roofs, each darker and sharper
        [[436, "#a78bb0", 9, 30], [476, "#514a8a", 7, 40], [522, "#10143c", 6, 46]].forEach(([y0, c, k, amp], j) => {
          g.fillStyle = c;
          for (let i = -1; i < k + 1; i++) {
            const [x, w] = [56 + (i * 350) / k + r.gauss() * 8, 350 / k + 14];
            const y = y0 - r() * amp;
            b.path([[x, 600], [x, y], [x + w * 0.5, y - w * r.range(0.3, 0.7)], [x + w, y], [x + w, 600]]);
            g.fill();
            if (r() < 0.75) { g.fillRect(x + w * 0.62, y - w * 0.62, 8, 26); g.fillRect(x + w * 0.62 - 2, y - w * 0.62, 12, 3); g.fillRect(x + w * 0.62 + 1, y - w * 0.62 - 7, 2.6, 8); g.fillRect(x + w * 0.62 + 5, y - w * 0.62 - 6, 2.6, 8); }
            if (j === 0 && i % 4 === 1) { b.path([[x + 4, y], [x + 10, y - 74], [x + 16, y]]); g.fill(); }
            g.fillStyle = "#edbd62";
            for (let q = 0; q < 3; q++) if (r() < 0.4 + j * 0.2) g.fillRect(x + 6 + q * 13, y + 12 + r() * 20, 5, 8);
            g.fillStyle = c;
          }
          for (let i = 0; i < 26; i++) polyline(g, [[r.range(60, 400), y0 + r.range(-6, 50)], [r.range(60, 400), y0 + r.range(-6, 50)]].map(([x, y], q, l) => [q ? l[0][0] + r.range(8, 30) : x, q ? l[0][1] + r.gauss() * 3 : y]), j === 2 ? "#4a5098" : "#c9a9b8", 1.6, 0.5);
        });
        // soot
        for (let i = 0; i < 420; i++) {
          const t = 0.2 + 0.8 * r() ** 0.8;
          const [x, y] = [232 + r.gauss() * (14 + 150 * (t - 0.2)) + 34 * Math.sin(t * 6), 440 - t * 330 + r.gauss() * 14];
          const R = r.range(5, 13 + 20 * t);
          g.globalAlpha = 0.1 + 0.24 * (1 - t);
          g.fillStyle = r.pick(["#161638", "#2a2452", "#3f3a78", "#0c1030", "#6d5a8c"]);
          g.beginPath();
          g.arc(x, y, R, 0, 7);
          g.fill();
          if (i % 3 === 0) { g.globalAlpha = 0.4; b.spiral(x, y, R * 0.8, r() * 6, 0.9, r() < 0.5 ? 1 : -1, r.pick(["#8a78ae", "#c99aa2", "#4a4a94"]), 1.5); }
        }
        g.globalAlpha = 1;
      },
      mid: [],
      front: [
        (b) => b.lay(shot(group(
          stack, pot(178, 414, 15, potClay[0]), pot(230, 398, 18, potClay[1]), pot(284, 420, 14, potClay[2]),
          // slates running down either side, a ladder, a cat's-eye of a skylight
          [-1, 1].map((s) => times(6, (k) => times(6 + k, (q) => {
            const [x, y] = [230 + s * (96 + q * 17 + (k % 2) * 8), 520 + k * 14 + q * 5.5];
            return x < 58 || x > 402 ? null : place(box(-8.5, -9, 17 + r.gauss(), 18, 4, r.pick(slates), 0, 1), x, y, 4 + k * 3, -0.5, 0, s * 0.31 + r.gauss() * 0.04);
          }).filter(Boolean))),
          [0, 13].map((d) => rod([344 + d, 470, 34], [330 + d, 596, 40], 1.8, si)), times(9, (k) => rod([343.500 - k * 1.5, 480 + k * 13, 36], [356.500 - k * 1.5, 480 + k * 13, 36], 1.4, si)),
        ), { key: 1.6, dome: 1.5 }), { shadow: [4, 6, 9, 0.7] }),
        (b) => { const { g } = b; for (let i = 0; i < 260; i++) { const a = r() * TAU; const d = r.range(70, 190); g.globalAlpha = r.range(0.4, 1); g.fillStyle = r.pick(["#0c1030", "#1c1c48", "#e6bd4c", "#0c1030"]); const [x, y] = [bx + Math.cos(a) * d, by + Math.sin(a) * d * 0.9]; if (x < 66 || x > 394 || y < 130) continue; g.beginPath(); g.arc(x, y, r.range(0.7, 2.6), 0, 7); g.fill(); } g.globalAlpha = 1; },
        group(brush, coins.map(([x, y, R, a, c2], i) => coin(x, y, 60 + (i % 3) * 12, R, a, c2, i % 4 === 3 ? si : go, 5 + (i % 3)))),
      ],
      vectors: ruled(arc(238, 226, 118, 2.4, 5.6), { seed: 3, w: 1.2 }) + ruled([[448, 366], [456, 388], [450, 556]], { seed: 5 }) + ruled([[12, 146], [92, 74], [130, 96]], { seed: 6, w: 1.2 }),
    });
  },

  "card-mainstreet"() {
    const r = rng(31);
    const n = noise2(14);
    const [go, si, ink] = [material("gold"), material("silver"), material("ink")];
    const tops = [96, 140, 126, 186, 226, 284];
    const walls = ["#5b6596", "#8a5c74", "#a08a5c", "#43508f", "#97a0c8", "#4a3a6c"];
    const lit = [glowing(0xf4c658), glowing(0xd98f2c), glowing(0xf6dd96)];
    const pane = material("steel", { color: 0x26347c });
    const trim = material("stone", { color: 0xd8d6dc, bumpScale: 2 });
    const slate = material("stone", { color: 0x2b3266 });
    let x = 64;
    const roofs = [];
    const terrace = tops.map((h, i) => {
      const w = [54, 50, 60, 52, 58, 62][i];
      const y = 584 - h;
      const m = material("stone", { color: walls[i], bumpScale: 4 });
      const z = [0, 9, -4, 6, -2, 11][i];
      const p = [box(x, y, w, h + 14, 50, m, z, 1)];
      const f = z + 25;
      for (let k = 0; k < 5 + h / 9; k++) p.push(box(x + r() * (w - 12), y + r() * h, r.range(6, 12), 4, 3, m, f + 0.6, 1));
      const rows = Math.floor((h - 44) / 31);
      for (let q = 0; q <= rows; q++) for (const s of w > 56 ? [0.2, 0.5, 0.8] : [0.28, 0.72]) {
        const [wx, wy] = [x + w * s, y + 14 + q * 31 + r.gauss()];
        const on = r() < 0.42;
        p.push(
          box(wx - 5.4, wy, 10.8, 19, 3, on ? r.pick(lit) : pane, f, 0.5),
          box(wx - 0.6, wy, 1.3, 19, 5, trim, f, 0.3), box(wx - 5.4, wy + 8, 10.8, 1.2, 5, trim, f, 0.3),
          box(wx - 7.6, wy - 0.5, 2, 20, 6, trim, f, 0.6), box(wx + 5.6, wy - 0.5, 2, 20, 6, trim, f, 0.6),
          box(wx - 8.6, wy + 19, 17.2, 2.8, 10, trim, f, 0.6),
          q % 2 ? plate3((s2) => s2.m(wx - 8.4, wy - 1.5).l(wx, wy - 7).l(wx + 8.4, wy - 1.5), 6, trim, { bevel: 0.4, z: f }) : box(wx - 8.4, wy - 4, 16.8, 3, 9, trim, f, 0.6),
        );
      }
      p.push(box(x - 2, y - 3, w + 4, 5, 58, trim, z, 1), box(x - 3, y - 6, w + 6, 3, 62, go, z, 1), box(x - 1, 548, w + 2, 3.4, 56, trim, z, 1));
      times(6, (k) => p.push(box(x + 3 + (k * (w - 8)) / 5, y + 1, 3, 6, 57, trim, z, 0.6)));
      p.push(box(x + w / 2 - 8, 556, 16, 32, 4, material("wood", { color: ["#2338a8", "#5a1c34", "#1b4b62"][i % 3] }), f, 1), box(x + w / 2 - 11, 552, 22, 4, 12, trim, f, 1), ball(x + w / 2 + 4, 573, 1.4, go, f + 3), box(x + w / 2 - 12, 585, 24, 5, 18, trim, f, 1));
      const c = x + w / 2;
      let peak = y - 34;
      if (i % 3 === 0) {
        p.push(plate3((s) => s.m(x - 2, y - 5).l(c, y - 40).l(x + w + 2, y - 5), 40, slate, { bevel: 1, z: z - 20 }), plate3((s) => s.m(x + 4, y - 7).l(c, y - 34).l(x + w - 4, y - 7), 3, m, { bevel: 1, z: z + 22 }), ring(c, y - 18, 5.4, 1.6, trim, z + 28), ball(c, y - 18, 4, r.pick(lit), z + 24), ball(c, y - 42, 2.6, go, z));
        peak = y - 44;
      } else if (i % 3 === 1) {
        const st = [[-2, 5], [-2, 14], [8, 14], [8, 24], [16, 24], [16, 34], [w / 2 - 5, 34], [w / 2 - 5, 42]];
        const out = [...st, ...st.map(([a, q]) => [w - a, q]).reverse()].map(([a, q]) => [x + a, y - q]);
        p.push(plate3((s) => out.forEach(([a, q], k) => s[k ? "l" : "m"](a, q)), 12, m, { bevel: 1, z: z + 10 }), times(st.length / 2, (k) => [box(x + st[k * 2][0] - 1, y - st[k * 2 + 1][1] - 2, 11, 3, 17, trim, z + 16, 1), box(x + w - st[k * 2][0] - 10, y - st[k * 2 + 1][1] - 2, 11, 3, 17, trim, z + 16, 1)]), ball(c, y - 22, 5, r.pick(lit), z + 22), ring(c, y - 22, 6, 1.6, trim, z + 24));
        peak = y - 46;
      } else {
        p.push(plate3((s) => s.m(x - 2, y - 5).l(x + 9, y - 30).l(x + w - 9, y - 30).l(x + w + 2, y - 5), 40, slate, { bevel: 1, z: z - 20 }), times(6, (k) => box(x + 2 + k * 2, y - 9 - k * 4, w - 4 - k * 4, 1.4, 44, material("ink"), z + 1, 0.3)), box(x + 9, y - 33, w - 18, 3, 44, go, z, 1), box(c - 7, y - 27, 14, 20, 12, trim, z + 20, 1), box(c - 4.5, y - 23, 9, 14, 6, lit[i % 3], z + 25, 0.5), plate3((s) => s.m(c - 10, y - 26).l(c, y - 37).l(c + 10, y - 26), 14, slate, { bevel: 0.6, z: z + 14 }), times(8, (k) => rod([x + 11 + k * ((w - 22) / 7), y - 33, z + 18], [x + 11 + k * ((w - 22) / 7), y - 39, z + 18], 0.8, go)));
        peak = y - 40;
      }
      const cx = x + (i % 2 ? w - 12 : 10);
      p.push(box(cx - 5, y - 40, 10, 34, 12, m, z - 16, 1), box(cx - 7, y - 42, 14, 4, 16, trim, z - 16, 1), rod([cx - 2.6, y - 41, z - 16], [cx - 2.6, y - 50, z - 16], 2, slate), rod([cx + 2.8, y - 41, z - 16], [cx + 2.8, y - 48, z - 16], 2, slate));
      roofs.push([c, peak - 16]);
      x += w + 0.5;
      return p;
    });
    const posts = [[26, 452], ...roofs, [440, 176]];
    const lights = [];
    const line = [];
    posts.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = posts[i];
      for (let k = 0; k <= 12; k++) {
        const t = k / 12;
        const p = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * 7, 60];
        if (k < 12 || i === posts.length - 2) line.push(p);
        if (k % 4 === 2 || k === 12) lights.push([p[0], p[1], k === 12 ? 6.4 : 3.6]);
      }
    });
    return carriage({
      seed: 6, accents: ACCENT.night, focus: [[150, 580, 40, 0.6], [104, 446, 26, 0.6], [370, 300, 60, 0.95], [150, 440, 70, 0.95]],
      frame: { crest: "spires", post: "vase", band: "bead", seed: 8 },
      behind: (b) => {
        b.paper([[352, 74], [442, 120], [452, 300], [380, 280]], "#2a3da8", { seed: 4, edge: P.straw });
        b.paper([[8, 330], [60, 310], [60, 500], [14, 520]], "#c8b48a", { seed: 6 });
        disc(b, 74, 150, 44, "#d5d4e2", "#5b6fc8", 2);
      },
      wall: (b) => {
        const [mx, my] = [150, 232];
        const air = ramp([[0, "#070b2a"], [0.3, "#121d63"], [0.6, "#2b45b0"], [0.82, "#7282d2"], [1, "#ece6e0"]]);
        wash(b, (x, y) => {
          const d = Math.hypot(x - mx, y - my);
          const v = 0.24 + 0.52 * Math.exp(-d / 74) + 0.2 * (y - 120) / 470 + 0.24 * n.fbm(x / 70 + n.fbm(x / 40, y / 40, 3), y / 28, 4);
          return blend(air(Math.max(0, Math.min(1, v))), P.teal, Math.max(0, n.fbm(x / 60, y / 70 + 8, 3)) * 0.5);
        });
        const { g } = b;
        for (const R of [52, 64, 79, 97, 118]) for (let k = 0; k < 13; k++) { const a = r() * TAU; polyline(g, arc(mx, my, R + r.gauss() * 3, a, a + r.range(0.2, 0.6)), r.pick(["#9fb0f2", "#efe9da", "#c8922e"]), r.range(1, 2.6), 0.6); }
        g.fillStyle = "#f3eee0";
        g.beginPath(); g.arc(mx, my, 39, 0, 7); g.fill();
        for (let i = 0; i < 60; i++) { const a = r() * TAU; const d = Math.sqrt(r()) * 34; g.globalAlpha = 0.34; g.fillStyle = r.pick(["#a9aed0", "#c9b68e", "#8791c4", "#fffaf0"]); g.beginPath(); g.ellipse(mx + Math.cos(a) * d, my + Math.sin(a) * d, r.range(2, 9), r.range(2, 6), a, 0, 7); g.fill(); }
        g.globalAlpha = 1;
        for (let i = 0; i < 44; i++) { g.fillStyle = r.pick([P.chalk, P.straw, P.periwinkle]); g.beginPath(); g.arc(r.range(64, 396), r.range(128, 330), r.range(0.8, 2), 0, 7); g.fill(); }
        // cloud bars crossing the moon
        for (let i = 0; i < 70; i++) { const y = 262 + r.gauss() * 13; const x0 = r.range(70, 200); polyline(g, times(7, (k) => [x0 + k * r.range(6, 14), y + Math.sin(k + i) * 2.4]), r.pick(["#1a2776", "#3d50b8", "#8e96d4", "#e2cfc4"]), r.range(2, 5), 0.55); }
      },
      mid: [group(terrace)],
      front: [
        group(
          tube(line, 1.7, material("silver"), { seg: 300, sides: 6 }),
          lights.map(([lx, ly, R]) => [rod([lx, ly, 60], [lx, ly + 5, 60], 1.6, go), lathe(lx, [[1, ly + 3], [R * 0.9, ly + 5.5], [R * 0.9, ly + 7], [1, ly + 7]], go, { z: 60 }), ball(lx, ly + 7 + R * 0.8, R, glowing(0xffdc86), 60)]),
          // street lamp and railings at the kerb
          lathe(104, [[9, 604], [9, 596], [4, 590], [3, 560], [5, 556], [2.4, 548], [2.2, 470], [5, 466], [2, 460]], material("iron", { color: 0x4a5284 }), { z: 70 }),
          rod([92, 480, 70], [116, 480, 70], 1.6, si), box(96, 436, 16, 24, 14, glowing(0xf6c95e), 70, 2), [96, 104, 112].map((q) => rod([q, 436, 78], [q, 460, 78], 1.2, ink)), lathe(104, [[1, 418], [3, 424], [12, 435], [12, 438], [1, 438]], si, { z: 70 }), lathe(104, [[1, 458], [10, 460], [5, 466], [1, 468]], si, { z: 70 }),
          times(22, (k) => [rod([190 + k * 9.6, 600, 76], [190 + k * 9.6, 566 - (k % 2) * 3, 76], 1.3, material("iron")), ball(190 + k * 9.6, 564 - (k % 2) * 3, 2, k % 4 ? si : go, 76)]), rod([184, 574, 76], [398, 574, 76], 1.5, si), rod([184, 592, 76], [398, 592, 76], 1.5, si),
        ),
        (b) => {
          // a man in a top hat, cut from ink
          const { g } = b;
          g.fillStyle = "#080b26";
          b.path([[140, 594], [143, 566], [139, 548], [142, 536], [147, 532], [147, 527], [141, 527], [141, 525], [145, 524], [145, 513], [157, 513], [157, 524], [161, 525], [161, 527], [155, 528], [155, 532], [161, 537], [165, 560], [161, 562], [160, 576], [163, 594], [156, 594], [152, 572], [147, 594]]);
          g.fill();
          polyline(g, [[165, 558], [172, 594]], "#080b26", 1.8);
          polyline(g, [[146, 534], [140, 549], [144, 566]], "#d9b25a", 1.2);
        },
      ],
      vectors: ruled([[346, 64], [450, 114], [457, 310]], { seed: 3, w: 1.2 }) + ruled([[14, 526], [6, 330], [30, 318]], { seed: 5, w: 1.2 }) + ruled(arc(150, 232, 60, 0.4, 5.2), { seed: 8, w: 1 }),
    });
  },

  "card-casino"() {
    const r = rng(44);
    const n = noise2(51);
    const [go, si] = [material("gold"), material("silver", { color: 0xd6daea })];
    const wood = material("wood", { color: 0x8a5264, roughness: 0.42 });
    const tones = ["#6f2c48", "#1b2050"].map((c) => material("enamel", { color: c }));
    const jade = material("enamel", { color: 0x2f8f97 });
    const inlay = [0x9a7a48, 0x55304c, 0x6b4a4e].map((c) => material("wood", { color: c, roughness: 0.45 }));
    const cone = (R0, y0, R1, y1, a0, a1, mat) => surface((u, v) => { const a = a0 + (a1 - a0) * u; const R = R0 + (R1 - R0) * v; return [Math.cos(a) * R, y0 + (y1 - y0) * v, Math.sin(a) * R]; }, 6, 3, mat);
    const S = TAU / 37;
    const wheel = group(
      lathe(0, [[2, 52], [84, 50], [128, 34], [150, 12], [158, -4]], wood, { seg: 120 }),
      lathe(0, [[156, 6], [163, 0], [164, -8], [158, -15], [150, -15], [147, -10]], si, { seg: 140 }),
      lathe(0, [[166, -2], [168, -5], [166, -8]], go, { seg: 140 }),
      lathe(0, [[150, -14], [146, -6], [138, 2], [128, 7]], wood, { seg: 140 }),
      lathe(0, [[130, 5], [128, 3], [126, 5], [125, 9]], go, { seg: 140 }),
      times(16, (i) => { const a = (i / 16) * TAU; const d = ball(0, 0, 4.6, i % 2 ? si : go); d.scale.set(i % 2 ? 0.6 : 1.5, 1, i % 2 ? 1.5 : 0.6); d.position.set(Math.cos(a) * 140, 4, Math.sin(a) * 140); return d; }),
      times(37, (i) => [
        cone(125, 9, 108, 12, i * S, (i + 1) * S, i ? tones[i % 2] : jade), cone(108, 12, 90, 17, i * S, (i + 1) * S, i ? tones[(i + 1) % 2] : jade),
        rod([Math.cos(i * S) * 109, 7, Math.sin(i * S) * 109], [Math.cos(i * S) * 88, 11, Math.sin(i * S) * 88], 1.5, si),
        ball(Math.cos((i + 0.5) * S) * 116.500, 9.5, 2, go, Math.sin((i + 0.5) * S) * 116.500),
      ]),
      lathe(0, [[110, 10], [109, 7], [107, 9]], go, { seg: 120 }),
      lathe(0, [[90, 14], [88, 9], [84, 9], [60, 0], [40, -7], [24, -16]], wood, { seg: 120 }),
      lathe(0, [[87, 10], [85, 6], [82, 8]], si, { seg: 120 }), lathe(0, [[52, -1], [50, -6], [47, -4]], go, { seg: 120 }),
      times(16, (i) => cone(82, 7.4, 56, -3.4, (i / 16) * TAU + 0.02, ((i + 1) / 16) * TAU - 0.02, [inlay[0], inlay[1], inlay[2], inlay[1]][i % 4])),
      times(16, (i) => { const a = (i / 16) * TAU; return [ball(Math.cos(a) * 70, 0.5, 3.4, i % 2 ? go : si, Math.sin(a) * 70), rod([Math.cos(a) * 82, 6, Math.sin(a) * 82], [Math.cos(a) * 54, -5, Math.sin(a) * 54], 1.1, go)]; }),
      times(8, (i) => cone(46, -6, 28, -14, (i / 8) * TAU, ((i + 1) / 8) * TAU, inlay[(i % 2) * 2])),
      lathe(0, [[24, -12], [27, -18], [20, -24], [9, -30], [7, -42], [14, -50], [15, -56], [8, -62], [6, -70], [11, -76], [11, -82], [5, -88], [7, -94], [1, -102]], si, { seg: 60 }),
      lathe(0, [[25, -15], [29, -18], [25, -21]], go), lathe(0, [[14, -51], [17, -54], [14, -57]], go),
      times(4, (i) => { const a = (i / 4) * TAU + 0.5; const p = (R, y) => [Math.cos(a) * R, y, Math.sin(a) * R]; return [tube([p(8, -52), p(22, -58), p(40, -52), p(52, -54)], (t) => 4 - t * 1.4, si, { sides: 10 }), ball(...((q) => [q[0], q[1], 7, go, q[2]])(p(56, -55))), ball(...((q) => [q[0], q[1], 4, si, q[2]])(p(30, -56)))]; }),
      ball(Math.cos(1.05) * 118, 2, 8, material("paper", { roughness: 0.4 }), Math.sin(1.05) * 118),
    );
    place(wheel, 232, 408, 0, 0.92, 0, 0.13);
    wheel.scale.setScalar(1.06);
    const bone = material("paper", { color: 0xe9dfc8, roughness: 0.45 });
    const ivory = material("paper", { color: 0xd8cfe0, roughness: 0.5 });
    const die = (x, y, z, s, ...rot) => {
      const h = s / 2;
      const pips = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]] };
      const d = [];
      for (const [k, f] of [[5, (a, c) => [a, c, h]], [2, (a, c) => [h, a, c]], [3, (a, c) => [a, -h, c]], [1, (a, c) => [-h, a, c]]]) for (const [a, c] of pips[k]) { const q = f(a * h * 0.52, c * h * 0.52); d.push(ball(q[0], q[1], s * 0.105, material("ink"), q[2])); }
      return place(group(box(-h, -h, s, s, s, bone, 0, s * 0.2), d), x, y, z, ...rot);
    };
    const velvet = (s) => surface((u, v) => {
      const y = 116 + v * 480;
      const gather = 1 - 0.52 * Math.exp(-(((v - 0.64) / 0.17) ** 2));
      const w = (96 - 26 * v) * gather + 12;
      return [CX + s * (180 - w * (1 - u)), y + Math.sin(u * 9) * 3, 30 + 13 * Math.sin(u * 23 + v * 2.4 + Math.sin(v * 7)) * (0.5 + v * 0.6)];
    }, 90, 70, material("petal", { color: 0x6a2a66, roughness: 0.55, map: null }));
    return carriage({
      seed: 9, focus: [[232, 408, 170, 0.85], [240, 370, 60, 0.6], [112, 236, 38, 0.5], [344, 292, 34, 0.5], [296, 492, 22, 0.5], [192, 583, 24, 0.5]],
      frame: { crest: "shell", post: "vase", band: "pearl", seed: 13, lean: -4 },
      behind: (b) => {
        b.paper([[24, 118], [108, 66], [140, 150], [40, 230]], "#3d2a5e", { seed: 4, edge: P.gold });
        b.paper([[340, 84], [424, 78], [446, 210], [360, 220]], "#e6dfcd", { seed: 7, inner: (g) => { g.fillStyle = "#7a2740"; b.path([[404, 100], [414, 116], [404, 132], [394, 116]]); g.fill(); } });
        disc(b, 420, 480, 34, "#a57a30", "#f2dc8f", 3);
      },
      wall: (b) => {
        const tone = ramp([[0, "#070920"], [0.4, "#141647"], [0.7, "#2f2a78"], [1, "#7a5a94"]]);
        wash(b, (x, y) => tone(0.2 + 0.72 * Math.exp(-(((x - 236) / 100) ** 2 + ((y - 236) / 130) ** 2)) + 0.3 * n.fbm(x / 50, y / 50, 4)));
        const { g } = b;
        for (let j = 0; j < 16; j++) for (let i = 0; i < 12; i++) {
          const [x, y] = [64 + i * 31 + (j % 2) * 15.5, 128 + j * 24];
          g.globalAlpha = r.range(0.2, 0.75);
          b.path([[x, y - 11], [x + 7, y], [x, y + 11], [x - 7, y]]);
          g.fillStyle = r.pick(["#a57a30", "#3f49b0", "#1c1c5c", "#6a3a70"]);
          r() < 0.6 ? g.fill() : ((g.strokeStyle = "#c8922e"), (g.lineWidth = 1.2), g.stroke());
        }
        g.globalAlpha = 1;
        // a fanned hand of cards behind the wheel
        for (const [a, k] of [[-0.62, 0], [-0.3, 1], [0.02, 2], [0.34, 3], [0.64, 4]]) {
          const [c, s] = [Math.cos(a), Math.sin(a)];
          const at = ([x, y]) => [232 + x * c - y * s, 400 + x * s + y * c];
          b.paper([[-31, -226], [31, -226], [31, -120], [-31, -120]].map(at), ["#d9d2c2", "#cfd0e0", "#efe9da", "#d9d2c2", "#c7c9dd"][k], {
            seed: 30 + k,
            inner: () => {
              g.fillStyle = k % 2 ? "#7a2740" : "#14205c";
              const pip = (x, y, q) => { b.path((k % 2 ? [[0, -q], [q * 0.7, 0], [0, q], [-q * 0.7, 0]] : [[0, -q], [q * 0.8, q * 0.2], [q * 0.3, q * 0.5], [q * 0.35, q], [-q * 0.35, q], [-q * 0.3, q * 0.5], [-q * 0.8, q * 0.2]]).map(([u, v]) => at([x + u, y + v]))); g.fill(); };
              pip(-21, -212, 6); pip(0, -176, 17); pip(16, -200, 5); pip(-16, -156, 5);
              polyline(g, [[-26, -220], [26, -220], [26, -120], [-26, -120], [-26, -220]].map(at), "#c8922e", 1.2, 0.9);
            },
          });
        }
      },
      mid: [group(velvet(-1), velvet(1), [-1, 1].map((s) => [cord([[CX + s * 178, 412, 56], [CX + s * 150, 430, 62], [CX + s * 128, 420, 56]], 4, go), lathe(CX + s * 148, [[1, 428], [5, 432], [7, 440], [4, 444], [9, 450], [7, 476], [2, 478]], go, { z: 64 })]))],
      front: [
        (b) => b.lay(shot(wheel, { key: 1.7, dome: 1.9, env: 1.5 }), { shadow: [8, 14, 14, 0.85] }),
        group(
          die(112, 236, 90, 40, 0.5, 0.6, 0.3), die(344, 292, 90, 34, 0.7, -0.5, -0.4),
          coin(322, 174, 80, 25, 0.8, -0.5, go), coin(170, 160, 80, 16, -0.7, 0.7, si, 5),
          die(192, 583, 100, 26, 0.35, 0.5, 0.1), coin(300, 590, 100, 15, 1.15, 0.2, go), coin(272, 594, 104, 13, 1.2, -0.1, si, 5),
          [[92, 8], [126, 4], [368, 10], [336, 3]].map(([x, k], j) => times(k, (i) => { const c = lathe(x + r.gauss() * 1.5, [[2, 598 - i * 7], [15, 598 - i * 7], [16, 596 - i * 7], [16, 593 - i * 7], [15, 591.500 - i * 7], [11, 591.500 - i * 7], [11, 592.500 - i * 7], [2, 592.500 - i * 7]], [go, tones[0], ivory, jade, si, tones[1]][(i + j) % 6], { smooth: false, z: 96 }); return c; })),
        ),
      ],
      vectors: ruled(arc(232, 408, 178, 3.4, 6.0), { seed: 3, w: 1.1 }) + ruled([[334, 74], [432, 66], [456, 214]], { seed: 5, w: 1.2 }) + ruled([[14, 116], [108, 56]], { seed: 6 }),
    });
  },

  "card-cancer"() {
    const r = rng(61);
    const n = noise2(62);
    const [cx, cy, R] = [222, 282, 142];
    const [go, si, br] = [material("gold"), material("silver", { color: 0xd6daea }), material("gold", { color: 0xb98a42 })];
    const fam = [["#8c9ae6", "#c4ccf6", "#2c3f9e"], ["#dcb9bd", "#f3dcd8", "#8d3f5a"], ["#d3a040", "#f2dc8f", "#7a4a1c"], ["#3b8f9f", "#9ccbd0", "#123f56"], ["#e4dcc8", "#fbf8ee", "#6a6590"]];
    const cells = [];
    for (let i = 0; i < 9000 && cells.length < 330; i++) {
      const a = r() * TAU;
      const d = Math.sqrt(r()) * (R + 4);
      const s = r.range(5.5, 14) * (i < 900 ? 1 : 0.7);
      const [x, y] = polar(cx, cy, d, a);
      if (cells.some((q) => Math.hypot(q.x - x, q.y - y) < (q.s + s) * 0.88)) continue;
      const k = Math.floor((((a + d / 130 + n(x / 40, y / 40) * 0.5) / TAU + 2) % 1) * 5);
      cells.push({ x, y, s, k: r() < 0.09 ? Math.floor(r() * 5) : k });
    }
    const swing = 0.3;
    const body = group(
      lathe(0, [[4, -150], [15, -150], [17, -146], [17, -140], [12, -136], [12, -122], [14, -119], [14, -115], [13, -112], [13, -20], [16, -17], [16, -11], [13, -8], [13, 14], [17, 18], [17, 26], [11, 32], [9, 40], [11, 43], [11, 50], [7, 56], [6, 70], [4, 74], [1, 74]], br, { smooth: false }),
      lathe(0, [[13, -96], [15, -94], [15, -88], [13, -86]], si, { smooth: false }), lathe(0, [[13, -60], [14.6, -58], [14.6, -34], [13, -32]], si, { smooth: false }),
      times(16, (i) => { const a = (i / 16) * TAU; return rod([Math.cos(a) * 17, -145.500, Math.sin(a) * 17], [Math.cos(a) * 17, -140.500, Math.sin(a) * 17], 1.4, go); }),
      times(20, (i) => { const a = (i / 20) * TAU; return rod([Math.cos(a) * 17, 18, Math.sin(a) * 17], [Math.cos(a) * 17, 26, Math.sin(a) * 17], 1.3, br); }),
    );
    place(body, 238, 448, 40, 0, 0, swing);
    const knob = (x, y, q, z) => group(rod([x, y, z - 14], [x, y, z + 8], q * 0.4, si), lathe3z(x, y, [[0.1, 8], [q * 0.6, 8], [q * 0.7, 10], [q, 9], [q, 0], [0.1, 0]], br, z), times(22, (i) => { const [a, c] = polar(x, y, q, (i / 22) * TAU); return rod([a, c, z], [a, c, z + 9], 1, go); }), ball(x, y, q * 0.24, si, z + 9));
    const scope = group(
      body,
      // curved limb, foot, stage, mirror
      tube([[252, 388, 18], [292, 398, 16], [320, 436, 14], [322, 492, 14], [298, 536, 14], [266, 556, 16]], (t) => 11 + 4 * Math.sin(t * Math.PI), br, { flat: 0.8, seg: 90 }),
      tube([[262, 384, 30], [296, 394, 30], [324, 434, 28], [327, 492, 28], [302, 540, 28]], 2.2, si, { seg: 80 }),
      volute(330, 520, 17, 2.4, 1, go, { z: 22, w: 4 }),
      knob(306, 428, 15, 30), knob(316, 476, 10, 30),
      box(146, 524, 118, 8, 60, br, 20, 2), box(142, 530, 126, 4, 66, si, 20, 1.5), box(168, 519, 62, 3, 24, material("steel", { color: 0xbfd0f4 }), 30, 1), box(190, 517.500, 18, 2, 16, material("petal", { color: 0xc06a86 }), 32, 1),
      rod([160, 522, 44], [184, 517, 46], 1.6, si), rod([252, 522, 44], [222, 517, 46], 1.6, si),
      lathe(206, [[4, 534], [10, 536], [10, 542], [5, 546]], br, { z: 20 }),
      ring(204, 566, 16, 2.6, br, 40), ball(204, 566, 14, material("steel", { color: 0xe0e8ff, roughness: 0.15 }), 30), rod([186, 566, 40], [222, 566, 40], 2, go),
      lathe(266, [[4, 540], [12, 546], [9, 554], [12, 566], [20, 578], [22, 588]], br, { z: 14 }),
      tube([[266, 572, 24], [232, 584, 44], [176, 590, 56], [134, 596, 60]], (t) => 11 - 3 * t, br, { flat: 0.8 }), tube([[266, 572, 24], [306, 584, 40], [350, 594, 50]], (t) => 11 - 3 * t, br, { flat: 0.8 }),
      ball(134, 596, 9, si, 62), ball(350, 595, 9, si, 52),
      acanthus([258, 560], [214, 588], 24, go, { z: 60, curl: 0.2 }), acanthus([276, 560], [312, 586], 22, go, { z: 52, curl: 0.2 }),
    );
    return carriage({
      seed: 14, accents: ACCENT.stone, focus: [[250, 480, 110, 0.85], [222, 282, 142, 1.08]],
      frame: { crest: "lens", post: "baluster", band: "leaf", seed: 17 },
      behind: (b) => {
        disc(b, 58, 176, 48, "#2f7f97", "#bfe0dd", 5);
        b.paper([[338, 92], [430, 128], [446, 268], [360, 240]], "#dcb9bd", { seed: 4 });
        b.paper([[410, 430], [454, 424], [448, 576], [404, 570]], "#14205c", { seed: 6, edge: P.gold });
      },
      wall: (b) => {
        const { g } = b;
        const deep = ramp([[0, "#080c2c"], [0.5, "#17246c"], [1, "#4152b4"]]);
        wash(b, (x, y) => deep(0.42 + 0.5 * n.fbm(x / 46, y / 46, 4) + (y < 200 ? 0.1 : -0.06)));
        // expression matrix: rows of tiles, some families loud, some silent
        for (let j = 0; j < 34; j++) for (let i = 0; i < 27; i++) {
          const v = n(i / 2.6 + 7, j / 3.4) + 0.5 * n(i * 1.7, j * 1.3);
          const f = fam[Math.floor((i / 27) * 5)];
          const [x, y] = [60 + i * 12.8 + r.gauss() * 0.5, 124 + j * 14 + r.gauss() * 0.5];
          g.globalAlpha = 0.55 + 0.4 * r();
          g.fillStyle = v > 0.28 ? f[1] : v > 0.05 ? f[0] : v > -0.2 ? f[2] : "#0b1038";
          g.fillRect(x, y, 11.3 + r.gauss() * 0.7, 12.2 + r.gauss() * 0.7);
          if (v > 0.2 && r() < 0.4) { g.fillStyle = "#0c1236"; g.beginPath(); g.arc(x + 5.6, y + 6, 2.1, 0, 7); g.fill(); }
        }
        g.globalAlpha = 1;
        g.save();
        g.shadowBlur = 40; g.shadowOffsetY = 16; g.shadowOffsetX = 8; g.shadowColor = "#04061a";
        g.fillStyle = "#1b2560";
        g.beginPath(); g.arc(cx, cy, R + 6, 0, 7); g.fill();
        g.restore();
        g.save();
        g.beginPath(); g.arc(cx, cy, R, 0, 7); g.clip();
        for (let i = 0; i < 700; i++) { const [x, y] = [cx + r.range(-R, R), cy + r.range(-R, R)]; const a = n.curl(x / 90, y / 90); polyline(g, [[x, y], [x + Math.cos(a) * 14, y + Math.sin(a) * 14]], r.pick(["#26347e", "#3a4796", "#54407e", "#1f4c74", "#101848"]), r.range(2, 6), 0.7); }
        for (const { x, y, s, k } of cells) {
          const [mid, hi, lo] = fam[k];
          const ph = r() * 6;
          const shape = (q) => times(16, (i) => polar(x, y, s * q * (1 + 0.13 * Math.sin(3 * (i / 16) * TAU + ph) + r.gauss() * 0.03), (i / 16) * TAU));
          b.path(shape(1.06)); g.fillStyle = lo; g.fill();
          b.path(shape(0.92)); g.fillStyle = mid; g.fill();
          g.globalAlpha = 0.8;
          polyline(g, arc(x, y, s * 0.72, 2.7, 5.0, 2), hi, s * 0.24);
          polyline(g, arc(x, y, s * 0.76, 0.1, 1.7, 2), lo, s * 0.15, 0.7);
          g.globalAlpha = 1;
          // lobed, off-centre nuclei with loose chromatin, so nothing reads as an eye
          const na = r() * TAU;
          const lobes = 1 + Math.floor(r() * 2.6);
          for (let q = 0; q < lobes; q++) {
            const [nx, ny] = polar(x, y, s * (lobes > 1 ? 0.33 : 0.26), na + q * 2.3);
            const at = (e) => times(9, (i) => polar(nx, ny, s * e * (0.85 + r() * 0.3), (i / 9) * TAU));
            g.globalAlpha = 0.85; b.path(at(lobes > 1 ? 0.3 : 0.44)); g.fillStyle = css(blend(lo, mid, 0.18)); g.fill();
            for (let c = 0; c < 5; c++) { const [px, py] = polar(nx, ny, s * 0.24 * r(), r() * TAU); g.fillStyle = c % 2 ? mid : "#171c4a"; g.fillRect(px, py, s * r.range(0.07, 0.2), s * 0.08); }
          }
          g.globalAlpha = 1;
          g.fillStyle = hi;
          for (let q = 0; q < 6; q++) { const [px, py] = polar(x, y, s * r.range(0.55, 0.85), r() * TAU); g.beginPath(); g.arc(px, py, 0.9, 0, 7); g.fill(); }
        }
        // the lens darkens toward its rim
        const v = g.createRadialGradient(cx - 20, cy - 24, R * 0.5, cx, cy, R);
        v.addColorStop(0, "rgba(8,11,40,0)"); v.addColorStop(0.75, "rgba(8,11,40,.1)"); v.addColorStop(1, "rgba(8,11,40,.75)");
        g.fillStyle = v; g.fillRect(cx - R, cy - R, R * 2, R * 2);
        g.restore();
      },
      mid: [group(ring(cx, cy, R + 4, 6, si, 20), ring(cx, cy, R - 3, 1.8, go, 24), ring(cx, cy, R + 12, 2.6, go, 14), times(60, (i) => rod([...polar(cx, cy, R + 8, (i / 60) * TAU), 20], [...polar(cx, cy, R + (i % 5 ? 13 : 16), (i / 60) * TAU), 16], i % 5 ? 1.1 : 1.8, si)), [0.7, 2.3, 3.9, 5.5].map((a) => ball(...polar(cx, cy, R + 4, a), 7, go, 24)))],
      front: [scope],
      vectors: ruled(arc(222, 282, 164, -0.9, 1.0), { seed: 3, w: 1.2 }) + ruled([[332, 82], [438, 122], [455, 280]], { seed: 5, w: 1.2 }) + ruled([[456, 420], [457, 584]], { seed: 6 }),
    });
  },

  "card-knot"() {
    const r = rng(5);
    const n = noise2(9);
    const rope = material("paper", { color: 0xe9dcc0 });
    const N = 260;
    const knot = times(N, (i) => {
      const t = (i / N) * TAU;
      const R = 86 + 44 * Math.cos(5 * t);
      return [230 + R * Math.cos(2 * t - Math.PI / 2) * 1.02, 322 + R * Math.sin(2 * t - Math.PI / 2) * 1.06, -Math.sin(5 * t) * 15 + 30];
    });
    const spine = ["#2338a8", "#3d2a5e", "#1b4b62", "#7c4a58", "#a57a30", "#4e5a96", "#d9d0ba", "#14205c"];
    const books = [];
    let x = 66;
    for (let i = 0; x < 392; i++) {
      const [w, h] = [r.range(15, 30), r.range(66, 122)];
      const m = material("paper", { color: spine[(i * 3 + 1) % 8], roughness: 0.7 });
      const go = material("gold");
      const y = 588 - h;
      const bk = group(box(-w / 2, -h, w, h, 40, m, 0, 5), [0.12, 0.2, 0.74, 0.86].map((k) => box(-w / 2 - 0.6, -h + h * k, w + 1.2, 2.4, 42, k === 0.2 ? material("ink") : go, 0, 1)), box(-w * 0.28, -h * 0.66, w * 0.56, h * 0.24, 42, i % 2 ? material("paper") : go, 0, 1));
      place(bk, x + w / 2, 588, 0, 0, 0, i === 5 ? 0.16 : r.gauss() * 0.02);
      books.push(bk);
      x += w + (i === 4 ? 16 : 1.5);
    }
    const pins = [[104, 208], [352, 196], [364, 396], [92, 430], [420, 118], [446, 640]];
    const brass = material("gold");
    const pin = ([px, py]) => [ball(px, py, 5, brass, 42), rod([px, py, 40], [px + 3, py + 8, 20], 1.2, material("silver"))];
    return carriage({
      seed: 4, focus: [[230, 322, 150, 0.85]],
      frame: { crest: "ogee", post: "baluster", band: "cord", seed: 3 },
      behind: (b) => {
        disc(b, 66, 142, 52, "#2a3da8", "#9fb0f2", 2);
        b.paper([[300, 66], [438, 96], [448, 250], [330, 230]], "#e2dccb", { seed: 4 });
        b.paper([[10, 420], [60, 400], [60, 570], [16, 560]], "#3d2a5e", { seed: 6 });
      },
      wall: (b) => {
        const tone = ramp([[0, "#0a0f33"], [0.35, "#16246e"], [0.62, "#2c46b4"], [0.85, "#6876cc"], [1, "#b9b6d8"]]);
        wash(b, (px, py) => {
          // moonlight falls across the wall from a window we do not see
          const beam = Math.exp(-(((px * 0.8 + py * 0.55 - 330) / 82) ** 2));
          return blend(tone(0.24 + 0.5 * beam + 0.2 * n.fbm(px / 60, py / 60, 4) - (py - 300) / 1500), P.violet, 0.22 + 0.4 * n.fbm(px / 90 + 5, py / 90, 3));
        });
        const { g } = b;
        for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) {
          const [cx, cy] = [72 + i * 62 + (j % 2) * 31 + r.gauss() * 2, 130 + j * 56 + r.gauss() * 2];
          g.globalAlpha = r.range(0.25, 0.7);
          b.spiral(cx - 9, cy, 13, 0, 1.6, 1, r() < 0.3 ? P.ochre : "#5268cf", 1.8);
          b.spiral(cx + 9, cy, 13, Math.PI, 1.6, -1, "#0a1040", 1.8);
        }
        g.globalAlpha = 1;
        // a torn sun of ochre tesserae sets the pale rope off
        b.paper(times(36, (i) => polar(236, 318, 122 + 5 * Math.sin(i * 2.7), (i / 36) * TAU)), "#8a6526", { seed: 21, edge: P.straw, inner: (c) => tesserae(c, r, 110, 190, 250, 256, ["#c8922e", "#a57024", "#e0bd62", "#7c4d24", "#5a3d1c", "#b98a3a", "#34408f", "#d9cfa8"]) });
        const script = (x0, y0, w, rows, col) => (c) => {
          c.strokeStyle = col;
          for (let k = 0; k < rows; k++) {
            c.lineWidth = r.range(0.8, 1.5);
            c.beginPath();
            const yy = y0 + k * 7.5;
            c.moveTo(x0, yy);
            for (let q = 0; q < w * (k === rows - 1 ? 0.6 : 1); q += 3) c.lineTo(x0 + q, yy + r.gauss() * 2.2);
            c.stroke();
          }
        };
        b.paper([[78, 196], [150, 186], [158, 280], [84, 292]], "#e6dfcd", { seed: 11, inner: script(90, 208, 56, 9, "#3a3f70") });
        b.paper([[306, 172], [382, 186], [370, 262], [298, 250]], "#c8b48a", { seed: 12, inner: (c) => { c.strokeStyle = "#2a2f66"; c.lineWidth = 1.4; for (const R of [8, 16, 25]) { c.beginPath(); c.arc(338, 216, R, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(304, 236); c.lineTo(374, 196); c.stroke(); } });
        b.paper([[318, 366], [396, 356], [398, 440], [326, 448]], "#d5d4e2", { seed: 13, inner: script(330, 376, 60, 8, "#4b4470") });
        b.paper([[68, 392], [122, 404], [112, 462], [62, 452]], "#2a3da8", { seed: 14, edge: P.straw });
        b.paper([[262, 440], [316, 430], [322, 476], [268, 486]], "#efe9da", { seed: 15, inner: script(272, 446, 42, 5, "#5b6596") });
      },
      mid: [group(books, box(40, 586, 380, 14, 60, material("wood"), 0, 2))],
      front: [
        group(
          cord(knot, 15.5, rope, { closed: true, pitch: 3.9 }),
          cord(times(12, (i) => [230 + Math.sin(i * 0.5) * 2, 128 + i * 6.4, 26]), 6, rope),
          tube([...times(14, (i) => [104 + (i / 13) * 80, 208 + (i / 13) * 34 + Math.sin((i / 13) * Math.PI) * 26, 40])], 1.5, brass),
          tube([...times(20, (i) => { const t = i / 19; return [352 - t * 60, 196 + t * 60 + Math.sin(t * 9) * 4, 40]; })], 1.3, rope),
          tube([...times(24, (i) => { const t = i / 23; return [330 + t * 34, 372 + t * 24 + Math.sin(t * Math.PI) * 18, 44]; })], 1.5, brass),
          tube([...times(30, (i) => { const t = i / 29; return [364 + t * 82 + Math.sin(t * 5) * 12, 396 + t * 244, 46]; })], 1.5, brass),
          tube([...times(20, (i) => { const t = i / 19; return [352 + t * 68, 196 - t * 78 + Math.sin(t * Math.PI) * 22, 46]; })], 1.5, rope),
          tube([...times(20, (i) => { const t = i / 19; return [146 - t * 54, 384 + t * 46 + Math.sin(t * Math.PI) * 24, 42]; })], 1.4, rope),
          pins.map(pin),
        ),
      ],
      vectors: ruled(arc(230, 322, 158, -2.5, 1.9), { seed: 3, w: 1.2 }) + ruled([[18, 128], [18, 560], [32, 578]], { seed: 5 }) + ruled([[300, 58], [446, 90], [456, 256]], { seed: 6, w: 1.2 }),
    });
  },
};
