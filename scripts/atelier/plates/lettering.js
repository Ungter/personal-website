import * as opentype from "/node_modules/opentype.js/dist/opentype.mjs";
import { blend, P, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, over, sketch } from "../studio.js";

const font = opentype.parse(await (await fetch("/scripts/atelier/fonts/ShaDisplay-Regular.ttf")).arrayBuffer());

/** Outlines of `text` with its left edge at x and its baseline at y. */
function outline(text, x, y, size, tracking) {
  let d = "";
  const glyphs = font.stringToGlyphs(text);
  glyphs.forEach((g, i) => {
    d += g.getPath(x, y, size).toPathData(1);
    x += (g.advanceWidth / font.unitsPerEm) * size + tracking;
    if (glyphs[i + 1]) x += (font.getKerningValue(g, glyphs[i + 1]) / font.unitsPerEm) * size;
  });
  return { d, end: x - tracking };
}

const INK = ramp([[0, "#080b22"], [0.42, "#111a4e"], [0.7, "#22379c"], [1, "#5468cf"]]);
const BONE = ramp([[0, "#b9b4c4"], [0.35, "#ddd6cd"], [0.7, "#f3eddd"], [1, "#fffaf0"]]);

/**
 * A title is a strip of painting seen through the letters: long currents of
 * colour, a few gold and violet passages, crisp glyph edges.
 */
function title(text, { size = 340, tone = INK, tints, seed = 1 }) {
  const pad = size * 0.06;
  const base = size * 0.88;
  const { d, end } = outline(text, pad, base, size, 2);
  const [w, h] = [Math.round(end + pad), Math.round(size * 1.2)];
  const n = noise2(seed);
  const under = field(w, h, (px, py) => {
    const [x, y] = [px / size, py / size];
    const wx = x + 0.3 * n.fbm(x * 1.6, y * 1.6, 3);
    let c = tone(0.5 + n.fbm(wx * 1.8, y * 3.4 + wx, 5) * 0.95 - (y - 0.5) * 0.24);
    tints.forEach(([hex, k], i) => {
      c = blend(c, hex, Math.max(0, n.fbm(wx * 1.6 + i * 9, y * 4 - i * 5, 4) - 0.1) * k);
    });
    return c;
  });
  const hairs = sketch(w, h, (g) => {
    const r = rng(seed + 2);
    for (let i = 0; i < w / 7; i++) {
      let [x, y] = [r() * w, r() * h];
      g.strokeStyle = r.pick(tints)[0];
      g.globalAlpha = r.range(0.2, 0.8);
      g.lineWidth = r.range(1.4, 5);
      g.beginPath();
      for (let s = 0; s < 26; s++) {
        const a = n.fbm(x / 240, y / 150, 3) * 2.4 - 0.3;
        g.lineTo((x += Math.cos(a) * 8), (y += Math.sin(a) * 8));
      }
      g.stroke();
    }
  });
  const img = over(under, hairs);
  // paint only where a letter will show it, plus a margin for the strokes to run past
  const mask = sketch(w, h, (g) => {
    const path = new Path2D(d);
    g.lineWidth = 46;
    g.lineJoin = "round";
    g.fill(path);
    g.stroke(path);
  });
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = mask.data[i];
  const p = paint(img, {
    layers: [
      { w: 30, len: [3, 8], tol: 0, gap: 0.62, jitter: 7, bristles: 4 },
      { w: 13, len: [3, 9], tol: 34, gap: 1, jitter: 9, bristles: 2 },
      { w: 5, len: [3, 12], tol: 62, gap: 1.6, jitter: 8 },
    ],
    accents: tints.map((t) => t[0]), accentRate: 0.12, sigma: 5, seed, quant: 10,
    flow: (x, y) => n.fbm(x / 240, y / 150, 3) * 2.4 - 0.3, flowWeight: 1.6,
    specks: Math.round(w * 0.5), speckTones: tints.map((t) => t[0]),
  });
  const mid = tone(0.4).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><clipPath id="t"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#${mid}"/><g clip-path="url(#t)">${p.body}</g></svg>`,
    study: img,
    count: p.count,
  };
}

const onPaper = { tone: INK, tints: [[P.cobalt, 1.5], [P.violet, 1.3], [P.periwinkle, 1.2], [P.ochre, 0.9]] };
const onNight = { tone: BONE, tints: [[P.periwinkle, 1.1], [P.blush, 1.2], [P.gold, 1], [P.chalk, 1.4]] };

export default {
  "name-a": () => title("Qianhe", { ...onPaper, seed: 3 }),
  "name-b": () => title("(Ted) Sha", { ...onPaper, seed: 8 }),
  "t-pluribus": () => title("Pluribus", { ...onNight, size: 260, seed: 5 }),
  "t-gemma": () => title("Gemma SWE Agent", { ...onNight, size: 220, seed: 6 }),
  "t-grpo": () => title("Async GRPO", { ...onNight, size: 240, seed: 7 }),
  "t-unlearning-a": () => title("Auditing", { ...onPaper, size: 230, seed: 9 }),
  "t-unlearning-b": () => title("LLM Unlearning", { ...onPaper, size: 230, seed: 10 }),
  "t-markey": () => title("Markey", { ...onNight, size: 260, seed: 11 }),
};
