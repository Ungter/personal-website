import { blend, P, ramp } from "../palette.js";
import { noise2, paint, rng } from "../painter.js";
import { field, over, sketch } from "../studio.js";
import { bleed } from "./sky.js";

/** Damask sprig, one half; the caller mirrors it. */
function sprig(g) {
  const leaf = (x0, y0, x1, y1, k) => {
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const [nx, ny] = [(y1 - y0) * k, (x0 - x1) * k];
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(mx + nx, my + ny, x1, y1);
    g.quadraticCurveTo(mx - nx * 0.7, my - ny * 0.7, x0, y0);
    g.fill();
  };
  leaf(0, 130, 0, -150, 0.13);
  leaf(4, 90, 96, 20, 0.3);
  leaf(4, 40, 116, -52, 0.28);
  leaf(4, -20, 84, -118, 0.26);
  leaf(10, 116, 70, 140, 0.34);
  leaf(4, -90, 40, -168, 0.24);
  g.lineWidth = 7;
  g.beginPath();
  for (let k = 0; k < 60; k++) g.lineTo(104 + Math.cos(k / 7) * 34 * (1 - k / 66), 76 + Math.sin(k / 7) * 34 * (1 - k / 66));
  g.stroke();
}

export default {
  // Bone paper, washed and rubbed, with a wallpaper pattern nearly worn away.
  "ground-paper"() {
    const [w, h] = [2400, 1500];
    const n = noise2(3);
    const wash = ramp([[0, "#d3d4de"], [0.4, "#e8e6e4"], [0.7, "#efede8"], [1, "#f6f3ec"]]);
    const base = field(w, h, (px, py) => {
      const [x, y] = [px / 900, py / 900];
      const wx = x + 0.5 * n.fbm(x, y, 4);
      let c = wash(0.62 + n.fbm(wx * 1.3, y * 1.6, 5) * 0.8);
      c = blend(c, "#c9cede", Math.max(0, n.fbm(wx * 1.1 + 8, y * 1.3 - 3, 4) - 0.06) * 0.9);
      return blend(c, "#e6d5cf", Math.max(0, n.fbm(wx * 0.9 - 7, y * 1.1 + 6, 4) - 0.04) * 0.85);
    });
    const pattern = sketch(w, h, (g) => {
      const r = rng(4);
      g.fillStyle = g.strokeStyle = "#b9bed0";
      for (let row = -1; row < 6; row++)
        for (let col = -1; col < 9; col++) {
          const [cx, cy] = [col * 300 + (row % 2 ? 150 : 0), row * 340 + 120];
          g.globalAlpha = Math.max(0, 0.05 + n.fbm(cx / 700, cy / 700 + 5, 2) * 0.6);
          for (const s of [1, -1]) {
            g.save();
            g.translate(cx, cy);
            g.scale(s * 0.86, 0.86);
            sprig(g);
            g.restore();
          }
        }
      g.globalAlpha = 0.4;
      g.lineWidth = 1.6;
      g.strokeStyle = "#a9aec4";
      for (let i = 0; i < 26; i++) {
        let [x, y, a] = [r() * w, r() * h, r() * 6.3];
        g.beginPath();
        g.moveTo(x, y);
        for (let s = 0; s < 40; s++) { a += r.gauss() * 0.34; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); }
        g.stroke();
      }
    });
    const img = over(base, pattern);
    const p = paint(img, {
      layers: [
        { w: 96, len: [3, 7], tol: 0, gap: 0.62, jitter: 3.4, bristles: 9 },
        { w: 46, len: [3, 9], tol: 9, gap: 1.1, jitter: 3.6, bristles: 5 },
        { w: 15, len: [3, 9], tol: 17, gap: 1.3, jitter: 3.2, bristles: 2 },
        { w: 5, len: [3, 12], tol: 30, gap: 2.2, jitter: 3 },
      ],
      sigma: 10, seed: 5, quant: 5, ridge: 0.12, flow: (x, y) => 0.12 + n.fbm(x / 900, y / 500, 3) * 1.1, flowWeight: 2.4,
      specks: 1500, speckTones: ["#a9aec4", "#fbf9f3", "#c5a9a5", "#8a90ad"],
    });
    return { svg: bleed(w, h, 60, "#eae8e5", p.body), study: img, count: p.count };
  },

  // Prussian blue canvas for the drafting scene, scrubbed on, with chalk setting-out lines.
  "ground-prussian"() {
    const [w, h] = [2400, 1500];
    const n = noise2(22);
    const tone = ramp([[0, "#0a1246"], [0.4, "#142a86"], [0.7, "#1f3fae"], [1, "#4a68d6"]]);
    const base = field(w, h, (px, py) => {
      const [x, y] = [px / 900, py / 900];
      const wx = x + 0.6 * n.fbm(x * 1.2, y * 1.2, 4);
      const vig = Math.hypot((px - w * 0.36) / w, (py - h * 0.48) / h);
      let c = tone(0.78 - vig * 0.95 + n.fbm(wx * 1.7, y * 1.7, 5) * 0.62);
      c = blend(c, P.violet, Math.max(0, n.fbm(wx * 1.1 + 4, y - 8, 4)) * 0.4);
      return blend(c, P.teal, Math.max(0, n.fbm(wx * 1.3 - 9, y * 1.4 + 2, 4)) * 0.4);
    });
    const chalk = sketch(w, h, (g) => {
      const r = rng(8);
      g.lineCap = "round";
      const wob = (x0, y0, x1, y1, alpha, lw) => {
        const L = Math.hypot(x1 - x0, y1 - y0);
        for (let s = 0; s < L; s += 22) {
          if (r() < 0.16) continue;
          const [a, b] = [s / L, Math.min(1, (s + 22) / L)];
          g.globalAlpha = alpha * r.range(0.4, 1.2);
          g.lineWidth = lw * r.range(0.6, 1.4);
          g.beginPath();
          g.moveTo(x0 + (x1 - x0) * a + r.gauss() * 1.2, y0 + (y1 - y0) * a + r.gauss() * 1.2);
          g.lineTo(x0 + (x1 - x0) * b + r.gauss() * 1.2, y0 + (y1 - y0) * b + r.gauss() * 1.2);
          g.stroke();
        }
      };
      g.strokeStyle = "#b9c6ff";
      for (let i = 1; i < 16; i++) wob(i * 150 + r.gauss() * 3, 0, i * 150 + r.gauss() * 4, h, i % 4 ? 0.2 : 0.42, i % 4 ? 2 : 3);
      for (let i = 1; i < 10; i++) wob(0, i * 150 + r.gauss() * 3, w, i * 150 + r.gauss() * 4, i % 4 ? 0.2 : 0.42, i % 4 ? 2 : 3);
      wob(-20, h * 0.96, w * 0.8, -20, 0.3, 2.4);
      wob(w * 0.1, -20, w, h * 0.86, 0.24, 2.4);
      for (const [cx, cy, R] of [[0.36, 0.48, 640], [0.36, 0.48, 720], [0.86, 0.8, 260]])
        for (let k = 0; k < 90; k++) {
          const [a, b] = [(k / 90) * 6.283, ((k + 1) / 90) * 6.283];
          wob(cx * w + Math.cos(a) * R, cy * h + Math.sin(a) * R, cx * w + Math.cos(b) * R, cy * h + Math.sin(b) * R, 0.4, 2.6);
        }
    });
    const img = over(base, chalk);
    const p = paint(img, {
      layers: [
        { w: 80, len: [2, 6], tol: 0, gap: 0.6, jitter: 8, bristles: 9 },
        { w: 40, len: [2, 8], tol: 24, gap: 0.95, jitter: 9, bristles: 6 },
        { w: 16, len: [3, 9], tol: 44, gap: 1.2, jitter: 9, bristles: 3 },
        { w: 6, len: [3, 12], tol: 62, gap: 1.8, jitter: 9 },
        { w: 3, len: [3, 14], tol: 84, gap: 2.6, jitter: 8 },
      ],
      accents: [P.violet, P.teal, P.cobalt, P.periwinkle], accentRate: 0.16, sigma: 8, seed: 5, quant: 10,
      flow: (x, y) => Math.PI / 4 + n.curl(x / 700, y / 700, 2) * 0.35, flowWeight: 1.4,
      specks: 2200, speckTones: ["#dfe6ff", "#0a1246", "#8ea2f4"],
    });
    return { svg: bleed(w, h, 50, "#15298a", p.body), study: img, count: p.count };
  },
};
