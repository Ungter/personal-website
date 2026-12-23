// Shared by the carriages and the cylinder studies: a collage board, chalk and
// ruled lines, and the family of carved gondola frames.
import { ACCENT, P, chan, plate } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { acanthus, ball, box, group, lathe, material, plate3, ring, rod, tube, volute } from "../studio.js";

export const TAU = Math.PI * 2;
export const polar = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
export const css = (c, a = 1) => {
  const [r, g, b] = typeof c === "string" ? chan(c) : c;
  return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
};
export const times = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / n));

// ── collage board ─────────────────────────────────────────────────────────
const toCanvas = (img) => {
  const c = new OffscreenCanvas(img.width, img.height);
  c.getContext("2d").putImageData(img, 0, 0);
  return c;
};
/** Canvas in plate units with a few habits of a collage: shadows, cut edges, grit. */
export function board(w, h, res) {
  const c = new OffscreenCanvas(Math.round(w * res), Math.round(h * res));
  const g = c.getContext("2d", { willReadFrequently: true });
  g.scale(res, res);
  g.lineCap = g.lineJoin = "round";
  const n = noise2(77);
  const grit = new OffscreenCanvas(c.width, c.height);
  {
    const t = grit.getContext("2d");
    const d = t.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const v = 128 + 120 * n.fbm(x / 34, y / 30, 4) + 70 * n(x / 3.1, y / 3.1);
        const i = (y * c.width + x) * 4;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
        d.data[i + 3] = 255;
      }
    t.putImageData(d, 0, 0);
  }
  const b = {
    g, w, h, res,
    lay(img, { shadow, alpha = 1, op = "source-over" } = {}) {
      g.save();
      g.globalAlpha = alpha;
      g.globalCompositeOperation = op;
      if (shadow) [g.shadowOffsetX, g.shadowOffsetY, g.shadowBlur, g.shadowColor] = [shadow[0] * res, shadow[1] * res, shadow[2] * res, css("#04061a", shadow[3] ?? 0.7)];
      g.drawImage(img instanceof ImageData ? toCanvas(img) : img, 0, 0, w, h);
      g.restore();
    },
    path(pts, close = true) {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      if (close) g.closePath();
    },
    /** Cut paper: worn, slightly crooked, lit along one edge, casting a shadow. */
    paper(pts, color, { shadow = [3, 5, 7, 0.6], edge = P.chalk, wear = 0.5, seed = 1, inner } = {}) {
      const r = rng(seed);
      const cut = pts.flatMap(([x, y], i) => {
        const [x2, y2] = pts[(i + 1) % pts.length];
        const k = Math.max(2, Math.round(Math.hypot(x2 - x, y2 - y) / 14));
        return times(k, (j) => [x + ((x2 - x) * j) / k + r.gauss() * 0.7, y + ((y2 - y) * j) / k + r.gauss() * 0.7]);
      });
      g.save();
      if (shadow) [g.shadowOffsetX, g.shadowOffsetY, g.shadowBlur, g.shadowColor] = [shadow[0] * res, shadow[1] * res, shadow[2] * res, css("#04061a", shadow[3])];
      b.path(cut);
      g.fillStyle = typeof color === "string" ? color : css(color);
      g.fill();
      g.restore();
      g.save();
      b.path(cut);
      g.clip();
      g.globalCompositeOperation = "soft-light";
      g.globalAlpha = wear;
      g.drawImage(grit, 0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      inner?.(g, r);
      if (edge) {
        b.path(cut);
        g.strokeStyle = edge;
        g.globalAlpha = 0.75;
        g.lineWidth = 1.3;
        g.stroke();
      }
      g.restore();
    },
    grit(amount = 0.5) {
      // blend modes still paint over empty canvas, so cut the grit to the picture first
      const cut = new OffscreenCanvas(c.width, c.height);
      const t = cut.getContext("2d");
      t.drawImage(grit, 0, 0);
      t.globalCompositeOperation = "destination-in";
      t.drawImage(c, 0, 0);
      g.save();
      g.globalCompositeOperation = "soft-light";
      g.globalAlpha = amount;
      g.drawImage(cut, 0, 0, w, h);
      g.restore();
    },
    spiral(x, y, r, a0, turns, dir, color, lw) {
      g.beginPath();
      for (let i = 0; i <= 50; i++) {
        const t = i / 50;
        const [px, py] = polar(x, y, r * (1 - t * 0.92), a0 + dir * turns * TAU * t);
        i ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.stroke();
    },
    out: () => g.getImageData(0, 0, c.width, c.height),
  };
  return b;
}

/** A smooth per-pixel painting in plate units, drawn into the board. */
export function wash(b, f) {
  const img = new ImageData(b.w, b.h);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const c = f(x, y);
      const i = (y * b.w + x) * 4;
      img.data.set([c[0], c[1], c[2], c[3] ?? 255], i);
    }
  b.g.drawImage(toCanvas(img), 0, 0, b.w, b.h);
}

// ── drawn lines, straight to vector ───────────────────────────────────────
/** Dry, broken line: several passes that miss each other. Returns SVG paths in plate units. */
export function chalk(pts, { w = 1.4, tones = [P.bone, "#c9cdea", "#9aa5dd"], passes = 2, wobble = 0.7, gap = 0.16, dash = [3, 9], seed = 1, op = 0.9 } = {}) {
  const r = rng(seed);
  const n = noise2(seed + 3);
  const run = [];
  for (let i = 1; i < pts.length; i++) {
    const [[x0, y0], [x1, y1]] = [pts[i - 1], pts[i]];
    const k = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3));
    for (let j = 0; j < k; j++) run.push([x0 + ((x1 - x0) * j) / k, y0 + ((y1 - y0) * j) / k]);
  }
  run.push(pts[pts.length - 1]);
  const by = new Map();
  for (let p = 0; p < passes; p++) {
    const [ox, oy] = [r.gauss() * w * 0.5, r.gauss() * w * 0.5];
    for (let i = 0; i < run.length - 1; ) {
      const len = Math.max(1, Math.round(r.range(dash[0], dash[1])));
      const seg = run.slice(i, i + len + 1);
      i += len;
      if (r() < gap || seg.length < 2) continue;
      const pick = seg.filter((_, k) => k % 3 === 0 || k === seg.length - 1);
      const d = pick.map(([x, y], k) => `${k ? "L" : "M"}${(x + ox + n(x / 40, y / 40 + p) * wobble * 1.6 + r.gauss() * wobble * 0.35).toFixed(1)} ${(y + oy + n(y / 40 + 9, x / 40 + p) * wobble * 1.6 + r.gauss() * wobble * 0.35).toFixed(1)}`).join("");
      const key = `${r.pick(tones)}|${(w * r.pick([0.45, 0.7, 1])).toFixed(1)}`;
      by.set(key, (by.get(key) ?? "") + d);
    }
  }
  return `<g fill="none" stroke-linecap="butt" opacity="${op}">${[...by].map(([k, d]) => { const [c, lw] = k.split("|"); return `<path stroke="${c}" stroke-width="${lw}" d="${d}"/>`; }).join("")}</g>`;
}
/** Ruled gold line as in the margins of a print: straight, but the ink skips. */
export const ruled = (pts, over = {}) => chalk(pts, { w: 1.5, tones: [P.gold, P.ochre, P.straw, "#8a6a2c"], passes: 1, wobble: 0.25, gap: 0.05, dash: [8, 30], op: 1, ...over });
export const arc = (cx, cy, r, a0, a1, step = 5) => { const k = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / step)); return times(k + 1, (i) => polar(cx, cy, r, a0 + ((a1 - a0) * i) / k)); };

export function finish(b, over = {}, vectors = "", under = "") {
  const img = b instanceof ImageData ? b : b.out();
  const { w, h, layers, ...rest } = over;
  const [W, H] = [w ?? b.w, h ?? b.h];
  const res = img.width / W;
  const p = paint(img, {
    layers: layers ?? [
      { w: 24, len: [2, 6], tol: 0, gap: 0.95, jitter: 14, bristles: 4 },
      { w: 11, len: [2, 6], tol: 66, gap: 1.15, jitter: 14, bristles: 3 },
      { w: 5, len: [2, 7], tol: 104, gap: 1.15, jitter: 13 },
      { w: 3, len: [2, 7], tol: 138, gap: 1.5, jitter: 9 },
      { w: 1.7, len: [2, 7], tol: 236, gap: 2.4, jitter: 6 },
    ],
    accents: ACCENT.metal, accentRate: 0.15, accentMix: 0.4, sigma: 4, seed: 7, quant: 17, ...rest,
  });
  const v = (s) => (s ? `<g transform="scale(${res.toFixed(4)})">${s}</g>` : "");
  return { svg: plate(W, H, res, v(under), p.body, v(vectors)), study: img, count: p.count };
}

// ── gondola frames ────────────────────────────────────────────────────────
export const CX = 230;
export const CY = 290;
export const archPts = (r, bottom, n = 40, z = 0) => [[CX - r, bottom, z], [CX - r, (bottom + CY) / 2, z], ...times(n + 1, (i) => [...polar(CX, CY, r, Math.PI + (i / n) * Math.PI), z]), [CX + r, (bottom + CY) / 2, z], [CX + r, bottom, z]];
const archShape = (r, bottom) => (s) => s.m(CX - r, bottom).l(CX - r, CY).arc(CX, CY, r, Math.PI, TAU).l(CX + r, bottom).l(CX - r, bottom);

/** Twisted cord along a line. */
export function cord(pts, R, mat, { pitch = 4.2, strands = 3, closed = false, k = 0.62 } = {}) {
  const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
  const N = Math.round(len / (R * 0.5));
  const at = (t) => {
    const f = t * (closed ? pts.length : pts.length - 1);
    const i = Math.floor(f);
    const [a, c] = closed ? [pts[i % pts.length], pts[(i + 1) % pts.length]] : [pts[Math.min(i, pts.length - 1)], pts[Math.min(i + 1, pts.length - 1)]];
    return [0, 1, 2].map((d) => (a[d] ?? 0) + ((c[d] ?? 0) - (a[d] ?? 0)) * (f - i));
  };
  const turns = Math.round(len / (R * pitch));
  return group(
    times(strands, (s) => {
      const line = times(closed ? N : N + 1, (i) => {
        const t = i / N;
        const [p, a, c] = [at(t), at(Math.max(0, t - 0.5 / N)), at(Math.min(0.99999, t + 0.5 / N))];
        const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
        const q = turns * TAU * t + (s / strands) * TAU;
        const o = Math.cos(q) * R * 0.52;
        return [p[0] - ((c[1] - a[1]) / l) * o, p[1] + ((c[0] - a[0]) / l) * o, p[2] + Math.sin(q) * R * 0.52];
      });
      return tube(line, R * k, mat, { closed, seg: Math.round(N * 1.5), sides: 9 });
    }),
  );
}

const POSTS = {
  baluster: [[5, 296], [15, 300], [15, 307], [8, 312], [11, 322], [6, 332], [7, 350], [14, 372], [15, 386], [9, 404], [6, 412], [12, 418], [12, 424], [6, 430], [8, 446], [13, 468], [9, 492], [6, 500], [12, 506], [12, 512], [6, 520], [9, 540], [13, 556], [8, 566], [15, 572], [16, 584], [5, 588]],
  spool: [[5, 296], [14, 299], [14, 306], [6, 312], ...times(9, (i) => [[13, 322 + i * 27], [14, 328 + i * 27], [6, 338 + i * 27], [9, 342 + i * 27]]).flat(), [15, 568], [16, 584], [5, 588]],
  vase: [[5, 296], [16, 300], [12, 310], [6, 318], [5, 336], [8, 380], [15, 424], [16, 440], [10, 458], [5, 466], [11, 472], [11, 478], [5, 484], [7, 520], [12, 550], [15, 566], [16, 584], [5, 588]],
};

/** style: { crest, post, band, seed }. Silver leads; gold takes beads, leaves and rims. */
export function gondola({ crest, post = "baluster", band = "bead", seed = 1, lean = 0 }) {
  const si = material("silver", { color: 0xd6daea, roughness: 0.3 });
  const go = material("gold", { color: 0xd2a04a, roughness: 0.38 });
  const ir = material("iron", { color: 0x2a3160 });
  const r = rng(seed);
  const on = (R, t, z = 14) => [...polar(CX, CY, R, Math.PI + t * Math.PI), z];
  const parts = [
    plate3(archShape(196, 596), 6, ir, { holes: [archShape(171, 588)], bevel: 2 }),
    tube(archPts(172, 588, 40, 12), 3.6, si, { seg: 260 }),
    tube(archPts(178, 588, 40, 9), 1.6, go, { seg: 260 }),
    tube(archPts(197, 588, 40, 10), (t) => 5.4 + Math.sin(t * 40) * 0.4, si, { seg: 260 }),
    tube(archPts(203, 588, 40, 4), 2.2, go, { seg: 260 }),
  ];
  const N = { bead: 30, leaf: 17, egg: 19, cord: 0, pearl: 23 }[band];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N + r.gauss() * 0.002;
    const a = Math.PI + t * Math.PI;
    if (band === "bead") parts.push(ball(...on(186.5, t).slice(0, 2), (i % 3 ? 3.9 : 6.4) + r.gauss() * 0.4, i % 3 ? si : go, 13));
    if (band === "pearl") parts.push(ball(...on(186.5, t).slice(0, 2), 6.6 + r.gauss() * 0.5, si, 12), ring(...on(186.5, t).slice(0, 2), 8, 1.3, go, 11), ball(...on(186.5, (i + 1) / N).slice(0, 2), 2.4, go, 14));
    if (band === "leaf") { const s = t < 0.5 ? 1 : -1; parts.push(acanthus(polar(CX, CY, 185, a - 0.1 * s), polar(CX, CY, 189, a + 0.1 * s), 22, i % 2 ? si : go, { z: 12, lobes: 3, curl: 0.25, cup: 0.6 })); }
    if (band === "egg") { const e = ball(...on(186.5, t).slice(0, 2), 6, i % 2 ? si : go, 12); e.scale.set(1, 1.7, 1); e.rotation.z = -a; parts.push(e, rod(on(180, (i + 1) / N, 12), on(194, (i + 1) / N, 12), 2.4, go, 0.6)); }
  }
  if (band === "cord") parts.push(cord(archPts(187, 588, 60, 13), 7.2, si), cord(archPts(180, 588, 60, 11), 2.6, go));
  for (const s of [-1, 1]) {
    const x = CX + s * 187;
    parts.push(
      lathe(x, POSTS[post].map(([R, y]) => [R * 0.96 + r.gauss() * 0.3, y]), si, { z: 20 }),
      times(3, (k) => { const [R, y] = [[16, 584], [13, 420 + (post === "vase" ? 54 : 0)], [15, 303]][k]; return lathe(x, [[2, y - 4], [R + 1.5, y - 3], [R + 2.5, y], [R + 1.5, y + 3], [2, y + 4]], go, { z: 20 }); }),
      // capital
      times(3, (k) => acanthus([x + (k - 1) * 5, 318], [x + (k - 1) * 17, 286], 17, k === 1 ? si : go, { z: 34 - Math.abs(k - 1) * 6, curl: 0.35, lobes: 3 })),
      volute(x - 12, 292, 8, 0, -1, si, { z: 34, w: 2.6 }), volute(x + 12, 292, 8, Math.PI, 1, si, { z: 34, w: 2.6 }),
      acanthus([x, 540], [x - s * 1, 588], 24, go, { z: 32, curl: 0.2, lobes: 4 }),
    );
  }
  parts.push(skirt(si, go, ir, r, lean), CREST[crest](si, go));
  return group(parts);
}

/** Bowed balcony: cornice, little balusters over a dark recess, gadrooned bowl, pendant. */
function skirt(si, go, ir, r, lean) {
  const bow = group(
    lathe(0, [[2, 582], [198, 582], [208, 585], [211, 590], [208, 595], [198, 598], [194, 602], [2, 602]], si, { smooth: false, seg: 120 }),
    lathe(0, [[190, 599], [202, 600], [204, 603], [202, 606], [190, 607]], go, { smooth: false, seg: 120 }),
    lathe(0, [[180, 602], [174, 634]], ir, { smooth: false, seg: 120 }),
    lathe(0, [[2, 632], [188, 633], [194, 636], [194, 640], [186, 644], [2, 645]], si, { smooth: false, seg: 120 }),
    lathe(0, [[184, 642], [172, 650], [140, 658], [96, 663], [48, 667], [24, 670], [2, 671]], ir, { seg: 120 }),
    times(25, (i) => {
      const a = -1.42 + (i / 24) * 2.84;
      const [x, z] = [Math.sin(a) * 189, Math.cos(a) * 189];
      const p = lathe(0, [[2, 604], [4.6, 606], [2.4, 610], [5.6, 618 + r.gauss()], [5, 623], [2, 629], [4.4, 632], [2, 634]], i % 6 === 3 ? go : si, { seg: 20 });
      p.position.x = x;
      p.position.z = z;
      return p;
    }),
    times(17, (i) => {
      const a = -1.4 + (i / 16) * 2.8;
      const at = (R, y) => [Math.sin(a) * R, y, Math.cos(a) * R];
      return tube([at(182, 645), at(170, 655), at(132, 663), at(80, 668), at(34, 671)], (t) => 7.5 * (1 - t * 0.7), i % 2 ? si : go, { sides: 10 });
    }),
  );
  bow.scale.z = 0.36;
  bow.position.set(CX, 0, 0);
  const z = 78;
  return group(
    bow,
    lathe(CX, [[2, 662], [15, 664], [17, 668], [9, 672], [7, 675], [10, 680], [8, 686], [3, 690], [1, 694]], go, { z: 40 }),
    [-1, 1].map((s) => [
      acanthus([CX + s * 6, 640], [CX + s * 78, 652 + lean * s], 30, si, { z, curl: 0.3 }),
      acanthus([CX + s * 60, 646], [CX + s * 128, 640], 22, go, { z: z - 14, curl: 0.3 }),
      volute(CX + s * 26, 628, 17, s > 0 ? Math.PI * 0.9 : 0.1 * Math.PI, s, si, { z: z + 6, w: 4.4 }),
      volute(CX + s * 200, 654, 15, s > 0 ? Math.PI : 0, s, si, { z: 26, w: 4 }),
      lathe(CX + s * 199, [[1, 660], [5, 664], [6, 670], [3, 674], [4, 678], [1, 686]], go, { z: 26 }),
    ]),
    ball(CX, 626, 9, go, z + 4), ring(CX, 626, 12, 2.4, si, z + 4),
    acanthus([CX, 634], [CX, 664], 22, go, { z: z + 2, curl: 0.2 }),
  );
}

const hook = (si, go, foot) => [
  tube([[230, 50, 8], [230, 40, 8], [241, 34, 8], [246, 22, 8], [238, 9, 8], [225, 7, 8], [215, 14, 8], [214, 22, 8]], (t) => 4.8 - t * 2.4, si, { seg: 90 }),
  ball(214, 24, 3.4, go, 8),
  lathe(230, [[1, 42], [6, 45], [9, 50], [5, 55], [4, 62], [8, 68], [13, 76], [9, 84], [6, 88], [15, 94], [18, 101], [10, 108], [1, 110]].filter(([, y]) => y <= foot), si, { z: 16 }),
  lathe(230, [[1, 88], [17, 90], [19, 93], [17, 96], [1, 98]], go, { z: 16 }),
];
const keystone = (si, go) => [acanthus([230, 92], [230, 146], 44, si, { z: 26, curl: 0.3 }), acanthus([224, 96], [200, 128], 24, go, { z: 22 }), acanthus([236, 96], [260, 128], 24, go, { z: 22 }), ball(230, 100, 6.5, go, 40)];
const flip = (f) => [-1, 1].map((s) => f((x) => CX + s * x, s));
const vol = (X, s, x, y, r, a, d, m, o) => volute(X(x), y, r, s > 0 ? a : Math.PI - a, d * s, m, o);

const CREST = {
  // rising S-scrolls to a point
  ogee: (si, go) => [
    hook(si, go, 200), keystone(si, go),
    flip((X, s) => [
      tube([[X(168), 160, 14], [X(140), 126, 16], [X(92), 92, 18], [X(50), 82, 18], [X(24), 62, 18], [X(13), 46, 16]], (t) => 7 - 3 * t, si, { seg: 90 }),
      tube([[X(160), 164, 10], [X(130), 128, 12], [X(86), 100, 14], [X(40), 92, 14]], 3, go, { seg: 80 }),
      vol(X, s, 154, 146, 17, 1.9, 1, si, { z: 18, w: 5 }), vol(X, s, 62, 72, 15, 2.4, -1, go, { z: 20, w: 4.2 }),
      acanthus([X(136), 124], [X(164), 84], 32, si, { z: 18, curl: 0.4 }), acanthus([X(98), 96], [X(116), 60], 26, go, { z: 18, curl: 0.4 }), acanthus([X(34), 72], [X(46), 36], 22, si, { z: 18, curl: 0.4 }),
      lathe(X(180), [[1, 122], [3, 128], [7, 138], [4, 148], [9, 156], [5, 166], [11, 180], [6, 194], [9, 216]], si, { z: 14 }), ball(X(180), 120, 3.6, go, 14),
    ]),
  ],
  // broken pediment, two raking cornices and an urn
  pediment: (si, go) => [
    hook(si, go, 200), keystone(si, go),
    flip((X, s) => [
      [[6, 0, si, 18], [3, 9, go, 20], [4.6, 17, si, 14]].map(([w, o, m, z]) => tube([[X(196), 176 + o, z], [X(170), 152 + o, z], [X(110), 116 + o, z], [X(62), 88 + o, z], [X(40), 72 + o, z]], w, m, { seg: 80 })),
      vol(X, s, 48, 62, 19, 0.6, -1, si, { z: 22, w: 5.6, turns: 1.6 }),
      times(9, (i) => box(X(176 - i * 13) - 3, 172 - i * 8.4, 6, 9, 10, go, 14, 1)),
      acanthus([X(178), 160], [X(196), 118], 26, si, { z: 16, curl: 0.4 }), ball(X(197), 114, 5, go, 18),
      acanthus([X(98), 104], [X(108), 72], 22, go, { z: 18, curl: 0.4 }),
    ]),
  ],
  // little spires, climbing
  spires: (si, go) => [
    hook(si, go, 200), keystone(si, go),
    flip((X, s) => [
      [[30, 44, 98], [68, 64, 112], [106, 86, 134], [146, 116, 168], [184, 152, 262]].map(([x, top, foot], i) => [
        lathe(X(x), [[0.6, top], [1.6, top + 9], [4, top + 12], [2, top + 15], [7 - i * 0.2, foot - 24], [9, foot - 21], [4, foot - 17], [6, foot - 6], [8, foot]], i % 2 ? go : si, { smooth: false, z: 12 }),
        ball(X(x), top, 2.6, i % 2 ? si : go, 12),
      ]),
      [[50, 97], [90, 116], [130, 144]].map(([x, y], i) => [tube([[X(x - 18), y + 1, 12], [X(x - 10), y - 12, 12], [X(x), y - 17, 12], [X(x + 11), y - 8, 12], [X(x + 18), y + 14, 12]], 2.6, si), ball(X(x), y - 21, 3, go, 12)]),
      vol(X, s, 168, 176, 13, 1.2, 1, go, { z: 14, w: 3.6 }),
    ]),
  ],
  // fan of leaves behind a pearl diadem
  shell: (si, go) => [
    hook(si, go, 200),
    times(15, (i) => { const a = Math.PI * (1.09 + (i / 14) * 0.82); const L = 84 - Math.abs(i - 7) * 1.2; return acanthus(polar(230, 146, 26, a), polar(230, 146, L, a), 21, i % 2 ? go : si, { z: 14 - Math.abs(i - 7) * 0.4, curl: 0.18, cup: 0.8, lobes: 5 }); }),
    ring(230, 146, 30, 4, si, 22, Math.PI), times(9, (i) => ball(...polar(230, 146, 38, Math.PI * (1.06 + (i / 8) * 0.88)), 4.2, i % 2 ? si : go, 26)),
    ball(230, 132, 15, go, 18), ring(230, 132, 17, 2.6, si, 26),
    flip((X, s) => [vol(X, s, 112, 132, 24, 2.6, 1, si, { z: 18, w: 6 }), vol(X, s, 152, 160, 16, 2.6, 1, go, { z: 18, w: 4.4 }), acanthus([X(98), 114], [X(140), 88], 28, si, { z: 18, curl: 0.4 }), acanthus([X(150), 144], [X(190), 126], 24, go, { z: 16, curl: 0.4 }), ball(X(194), 124, 4.6, si, 16)]),
  ],
  // glass boss in a cartouche with paired tendrils
  lens: (si, go) => [
    hook(si, go, 84),
    ring(230, 108, 29, 5, si, 24), ring(230, 108, 22, 2, go, 26), times(18, (i) => ball(...polar(230, 108, 36, (i / 18) * TAU), 2.6, go, 22)),
    ball(230, 108, 20, material("enamel", { color: 0x243a9a }), 12),
    flip((X, s) => [
      tube([[X(34), 104, 18], [X(62), 84, 18], [X(94), 96, 18], [X(118), 124, 18], [X(150), 132, 16], [X(176), 160, 14], [X(192), 200, 12]], (t) => 5.4 - 2 * t, si, { seg: 90 }),
      tube([[X(38), 116, 16], [X(70), 110, 22], [X(98), 88, 20], [X(128), 92, 18], [X(148), 112, 16]], (t) => 3.8 - 1.6 * t, go, { seg: 80 }),
      vol(X, s, 140, 106, 13, -0.4, 1, go, { z: 16, w: 3.4 }), vol(X, s, 74, 72, 14, 1.4, -1, si, { z: 18, w: 4 }),
      acanthus([X(112), 118], [X(156), 98], 24, si, { z: 18, curl: 0.4 }), acanthus([X(168), 148], [X(200), 128], 22, go, { z: 14, curl: 0.4 }),
      acanthus([X(24), 126], [X(12), 150], 20, si, { z: 26, curl: 0.3 }),
    ]),
  ],
};
