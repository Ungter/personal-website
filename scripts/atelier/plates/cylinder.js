import { ACCENT, blend, P, ramp } from "../palette.js";
import { noise2, rng } from "../painter.js";
import { ball, expose, grade, group, lathe3z, material, plate3, ring, surface, THREE, tube } from "../studio.js";
import { TAU, arc, board, chalk, css, finish, polar, times, wash } from "./wheel-kit.js";

const ROOT = -Math.PI / 2;
/** Outline of the drum end: six lands joined by six scooped flutes. */
const drum = (c, grow = 0) => times(6, (k) => {
  const a = (k / 6) * TAU + ROOT;
  const [fx, fy] = polar(c, c, 372, a + TAU / 12);
  const out = arc(c, c, 330 + grow, a - 0.34, a + 0.34, 9);
  const m = a + TAU / 12 + Math.PI;
  return [...out, ...arc(fx, fy, 74 - grow, m + 0.94, m - 0.94, 7)];
}).flat();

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
      for (let i = 0; i < 14; i++) {
        const a0 = (i / 14) * TAU + 0.2;
        const lit = 0.16 + 0.84 * Math.max(0, Math.cos(a0 - 0.75)) ** 1.5;
        for (let j = 0; j < 15; j++) {
          const q = (t) => polar(x + (fx - x) * t, y + (fy - y) * t, 86 - 26 * t, a0 + t * 0.9);
          const t = j / 15;
          g.globalAlpha = lit * (1 - t) ** 1.5 * r.range(0.6, 1);
          g.strokeStyle = r.pick(["#dfe3f6", "#9aa8e4", "#efe9da", "#c8a05a"]);
          g.lineWidth = 3.8 - 2.6 * t;
          g.beginPath(); g.moveTo(...q(t)); g.lineTo(...q(t + 1 / 15)); g.stroke();
        }
      }
      for (const [t, al] of [[0.12, 0.6], [0.34, 0.4], [0.66, 0.34], [1, 0.4]]) { g.globalAlpha = al; g.strokeStyle = "#7f8ed8"; g.lineWidth = 2.4 - t; g.beginPath(); g.arc(x + (fx - x) * t, y + (fy - y) * t, 86 - 26 * t, -0.3, 1.9); g.stroke(); }
      g.globalAlpha = 1;
    }
    const cut = (line, w, a = 0.95) => [[1.3, 1.5, "#f0edf0", 0.7], [0, 0, "#060820", a]].forEach(([dx, dy, color, al]) => {
      g.strokeStyle = color;
      g.globalAlpha = al;
      g.lineWidth = w;
      g.beginPath();
      line.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)));
      g.stroke();
    });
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
    for (let i = 0; i < 120; i++) { const R = r.range(100, 328); const a = r() * TAU; const p = arc(c, c, R, a, a + r.range(0.1, 0.8)); g.globalAlpha = r.range(0.2, 0.6); g.strokeStyle = r.pick(["#e4e6f4", "#0c1236", "#0c1236", "#8c9ae6", "#c8922e"]); g.lineWidth = r.range(0.7, 2); g.beginPath(); p.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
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
    for (let i = 0; i < 190; i++) { const [x, y] = polar(c, c, r.range(90, 325), r() * TAU); const a = r() < 0.7 ? 0.7 + r.gauss() * 0.4 : r() * 6; const L = r.range(6, 54); g.globalAlpha = r.range(0.3, 0.9); g.strokeStyle = r.pick(["#f3f1f4", "#c9d1f4", "#efe9da", "#080b24", "#080b24"]); g.lineWidth = r.range(0.6, 1.5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + 3, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    g.restore();
    // bluing rubbed through to bright metal at every edge, in one long ragged touch
    const worn = (line, w, rate) => { for (let i = 0; i < line.length - 1; i++) { const [x, y] = line[i]; const v = n.fbm(x / 44, y / 44, 3) + rate + 0.12 * n(x / 7, y / 7); if (v < 0.02) continue; g.globalAlpha = Math.min(1, 0.5 + v * 1.4); g.strokeStyle = n(x / 26 + 5, y / 26) > 0.2 ? "#e6d3a4" : n(x / 20, y / 20 + 4) > 0 ? "#f6f2e8" : "#c5cdf0"; g.lineWidth = Math.min(w, 0.6 + w * v * 2.2); g.beginPath(); g.moveTo(x, y); g.lineTo(...line[i + 1]); g.stroke(); } };
    const fine = drum(c, -4).flatMap((p, i, l) => { const q = l[(i + 1) % l.length]; const k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3)); return times(k, (j) => [p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k]); });
    worn([...fine, fine[0]], 6, 0.2);
    holes.forEach(([x, y]) => worn(arc(x, y, 94, 0, TAU, 3), 5, 0.16));
    g.globalAlpha = 1;
    b.grit(0.3);
    // the camera goes through here
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(c, c, 30.5, 0, 7); g.fill();
    g.globalCompositeOperation = "source-over";
    const bone = [P.bone, "#d8d6da", "#b9bfe4", "#f6f1e2"];
    const ticks = times(120, (i) => { const a = (i / 120) * TAU + ROOT; const long = i % 10 === 0 ? 413 : i % 5 === 0 ? 406 : 398; return chalk([polar(c, c, 386 + r.gauss() * 1.4, a), polar(c, c, long + r.gauss() * 1.6, a + r.gauss() * 0.002)], { w: i % 10 ? 1.8 : 3, tones: bone, passes: i % 10 ? 1 : 2, gap: 0.04, wobble: 0.5, seed: 100 + i, dash: [2, 9] }); }).join("");
    const dial = chalk(arc(c, c, 385, 0, TAU, 4), { w: 2.6, tones: bone, passes: 3, gap: 0.2, wobble: 1.1, seed: 4 }) + chalk(arc(c, c, 392, 0, TAU, 4), { w: 1.2, tones: bone, passes: 1, gap: 0.34, wobble: 0.9, seed: 5 }) + chalk(arc(c, c, 413, 0.3, TAU - 0.5, 4), { w: 1.6, tones: bone, passes: 2, gap: 0.42, wobble: 1.2, seed: 6 }) + ticks;
    const marks = times(12, (i) => { const a = (i / 12) * TAU + ROOT + TAU / 24; const [x, y] = polar(c, c, 403, a); return chalk([[x - 3.4, y], [x, y - 4], [x + 3.4, y], [x, y + 4], [x - 3.4, y]], { w: 1.6, tones: bone, passes: 1, gap: 0, wobble: 0.3, seed: 300 + i }); }).join("");
    const out = finish(b, {
      seed: 11, accents: ACCENT.metal, accentRate: 0.18, sigma: 4,
      flow: (x, y) => Math.atan2(y - c * res, x - c * res) + Math.PI / 2, flowWeight: 0.7,
      layers: [
        { w: 28, len: [2, 6], tol: 0, gap: 0.85, jitter: 12 },
        { w: 13, len: [2, 7], tol: 60, gap: 1.1, jitter: 13, bristles: 3 },
        { w: 6, len: [2, 9], tol: 108, gap: 1.15, jitter: 13, bristles: 2 },
        { w: 3, len: [2, 9], tol: 156, gap: 1.7, jitter: 9 },
        { w: 1.8, len: [2, 9], tol: 270, gap: 2.4, jitter: 6 },
      ],
      specks: 1600, speckTones: [P.bone, P.periwinkle, P.midnight, P.ochre],
    }, dial + marks);
    // a stray bristle must never cross the bore
    const R = C * res;
    const clip = `<clipPath id="cyl-bore"><path clip-rule="evenodd" d="M0 0H${R}V${R}H0ZM${(c + 29.5) * res} ${c * res}a${29.5 * res} ${29.5 * res} 0 1 0 -${59 * res} 0a${29.5 * res} ${29.5 * res} 0 1 0 ${59 * res} 0Z"/></clipPath>`;
    return { ...out, svg: out.svg.replace(/(<svg[^>]*>)/, `$1${clip}<g clip-path="url(#cyl-bore)">`).replace("</svg>", "</g></svg>") };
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
    for (let i = 0; i < 90; i++) { const [x, y, l] = [r.range(100, 700), r.range(115, 405), r.range(20, 130)]; g.globalAlpha = r.range(0.15, 0.6); g.strokeStyle = r.pick(["#eef0fb", "#0c1236", "#b9c4f0", "#c8922e"]); g.lineWidth = r.range(0.7, 1.8); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + r.gauss() * 2); g.stroke(); }
    // steel is only where the painter got to: ragged islands, dry at the edge
    const lay = b.out();
    for (let y = 0; y < lay.height; y++) for (let x = 0; x < lay.width; x++) {
      const [px, py] = [x / res, y / res];
      const reach = 0.62 - (px - 300) / 330 + 0.62 * n.fbm(px / 95, py / 26, 4) + 0.2 * n(px / 9, py / 3.4);
      const edge = Math.min(1, Math.max(0, (Math.min(py - y0, y0 + D - py)) / 14)) - 0.5 * n(px / 16, py / 7);
      if (px < 150 + 40 * n.fbm(py / 30, 3, 3) || reach < 0.34 || edge < 0.12) lay.data[(y * lay.width + x) * 4 + 3] = 0;
    }
    const tones = [P.bone, "#d5d8ee", "#aeb8e8", "#f6f1e2"];
    const pale = ["#8c9ae6", "#aeb8e8", "#7684cf"];
    let v = 0;
    const line = (pts, over) => chalk(pts, { tones, seed: 400 + v++, ...over });
    const mesh = [];
    const [cols, rows] = [14, 9];
    const node = (i, j) => [x0 + 268 + ((L - 268) * i) / cols + n(i * 3.1, j * 2.3) * 11 * (i % cols ? 1 : 0), cy - R * Math.cos((Math.PI * j) / rows) + n(i * 1.7, j * 4.1 + 9) * 7 * (j % rows ? 1 : 0)];
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const [a, q, d, e] = [node(i, j), node(i + 1, j), node(i + 1, j + 1), node(i, j + 1)];
      const o = { w: 1.3 + 0.7 * r(), passes: 1, gap: 0.08, wobble: 0.35, dash: [5, 16], tones: (i + j) % 3 ? pale : tones };
      mesh.push(line([a, q], o), line([a, e], o), line((i + j) % 2 ? [a, d] : [q, e], o));
      if (r() < 0.24) mesh.push(line([...times(7, (k) => { const t = k / 6; const [s, u] = [[a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t], [e[0] + (a[0] - e[0]) * t, e[1] + (a[1] - e[1]) * t]]; return k % 2 ? u : s; })], { w: 0.9, passes: 1, tones: pale, op: 0.7 }));
    }
    const outline = [[x0 + 6, y0], [x0 + L - 6, y0], [x0 + L, y0 + 9], [x0 + L, y0 + D - 9], [x0 + L - 6, y0 + D], [x0 + 6, y0 + D], [x0, y0 + D - 9], [x0, y0 + 9], [x0 + 6, y0]];
    const flute = [-0.81, 0, 0.81].map((k) => { const y = cy + k * R * 0.94; const q = 26 * (k ? 0.62 : 1); return [[x0, y - q], [x0 + 262, y - q], ...arc(x0 + 262, y, q, -Math.PI / 2, Math.PI / 2, 4).map(([x, yy]) => [x + 0, yy]), [x0, y + q]]; });
    const arrow = (x, y, a) => line([polar(x, y, 13, a + 0.36), [x, y], polar(x, y, 13, a - 0.36)], { w: 2.4, gap: 0.02, wobble: 0.4 });
    const circles = [[708, 452, 34], [92, 452, 28]].map(([x, y, q]) => line(arc(x, y, q, 0, TAU, 3), { w: 1.4, passes: 2, wobble: 1.2 }) + line([[x - q - 9, y], [x + q + 9, y]], { w: 0.9, tones: pale }) + line([[x, y - q - 9], [x, y + q + 9]], { w: 0.9, tones: pale }) + times(6, (i) => line(arc(...polar(x, y, q * 0.59, (i / 6) * TAU + ROOT), q * 0.26, 0, TAU, 2), { w: 1.1, passes: 1 })).join("")).join("");
    const lines =
      mesh.join("") + line(outline, { w: 4, passes: 4, gap: 0.12, wobble: 1.5 }) + line(outline.map(([x, y]) => [x + (x > 400 ? 5 : -4), y + (y > 260 ? 4 : -3)]), { w: 1.2, passes: 1, tones: pale, gap: 0.3 }) +
      flute.map((f) => line(f, { w: 2.8, passes: 3, gap: 0.14, wobble: 1 })).join("") +
      [-34, 34].map((q) => line([[x0 - 24, cy + q], [x0, cy + q]], { w: 2.4 })).join("") + line([[x0 - 24, cy - 34], [x0 - 24, cy + 34]], { w: 2.4, passes: 3 }) +
      times(18, (i) => line([[24 + i * 42, cy + r.gauss()], [24 + i * 42 + (i % 2 ? 6 : 27), cy + r.gauss()]], { w: 1.3, tones: pale, gap: 0.05 })).join("") +
      // construction lines overshoot, as they do on a real board
      [[[40, y0], [772, y0 - 2]], [[40, y0 + D], [772, y0 + D + 2]], [[x0, 44], [x0 + 1, 476]], [[x0 + L, 44], [x0 + L - 1, 476]], [[x0 + 262, 70], [x0 + 262, 448]], [[60, 470], [330, 66]], [[470, 480], [760, 80]]].map((p) => line(p, { w: 0.9, passes: 1, tones: pale, gap: 0.24, op: 0.75 })).join("") +
      line(arc(x0 + 262, cy, 178, -1.25, 1.2), { w: 1, passes: 1, tones: pale, gap: 0.3 }) + line(arc(x0 + 262, cy, 171, -0.8, 0.5), { w: 0.8, passes: 1, tones: pale, gap: 0.4 }) +
      line([[x0 + 6, 70], [x0 + L - 6, 71]], { w: 1.8 }) + arrow(x0 + 3, 70, 0) + arrow(x0 + L - 3, 71, Math.PI) + line([[752, y0 + 6], [753, y0 + D - 6]], { w: 1.8 }) + arrow(752, y0 + 3, Math.PI / 2) + arrow(753, y0 + D - 3, -Math.PI / 2) + line([[x0 + 4, 446], [x0 + 256, 447]], { w: 1.6 }) + arrow(x0 + 2, 446, 0) + arrow(x0 + 260, 447, Math.PI) + circles;
    // smudges: the side of a hand dragged through chalk
    const smear = times(26, (i) => { const [x, y] = [r.range(70, 700), r.pick([y0, y0 + D, cy, 440, 80, r.range(120, 400)]) + r.gauss() * 16]; return chalk([[x, y], [x + r.range(30, 110), y + r.gauss() * 9]], { w: r.range(8, 20), tones: ["#8c9ae6", "#d5d8ee", "#6a78c8"], passes: 2, gap: 0.2, wobble: 4, dash: [3, 12], seed: 900 + i, op: 0.1 }); }).join("");
    const dust = times(60, (i) => { const [x, y] = [r.range(30, 770), r.range(50, 490)]; return `<circle cx="${x | 0}" cy="${y | 0}" r="${r.range(0.5, 1.7).toFixed(1)}" fill="${r.pick(tones)}" opacity="${r.range(0.3, 0.9).toFixed(1)}"/>`; }).join("");
    // gouache heightening along the lit shoulder of the drum
    const white = times(9, (i) => chalk([[x0 + 190 + r.range(-40, 60) + i * 14, y0 + 40 + i * 2.2 + r.gauss() * 5], [x0 + 330 + r.range(-30, 90) + i * 14, y0 + 40 + i * 2.2 + r.gauss() * 5]], { w: r.range(2, 6), tones: [P.chalk, P.bone, "#dfe3f6"], passes: 2, gap: 0.4, wobble: 0.8, seed: 700 + i, op: 0.8 })).join("").replaceAll('linecap="butt"', 'linecap="round"');
    return finish(lay, {
      w, h, seed: 6, accentRate: 0.16, edge: 0.3, flow: () => 0, flowWeight: 1.2,
      layers: [{ w: 22, len: [2, 6], tol: 0, gap: 0.8, jitter: 13 }, { w: 10, len: [3, 9], tol: 40, gap: 1, jitter: 14, bristles: 3 }, { w: 5, len: [3, 11], tol: 74, gap: 1.2, jitter: 12 }, { w: 2.4, len: [3, 12], tol: 110, gap: 1.9, jitter: 8 }],
      specks: 300, speckTones: [P.bone, P.periwinkle],
    }, white + lines + dust, smear);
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
    const out = finish(img, {
      w, h: w, seed: 5, accents: [P.plum, P.rose, "#2a1238", "#7c3a52", P.violet], accentRate: 0.2, sigma: 4,
      layers: [{ w: 24, len: [2, 6], tol: 0, gap: 0.8, jitter: 9 }, { w: 11, len: [3, 9], tol: 26, gap: 1, jitter: 10, bristles: 3 }, { w: 5, len: [3, 9], tol: 48, gap: 1.2, jitter: 9 }, { w: 2.6, len: [3, 10], tol: 78, gap: 1.8, jitter: 7 }],
      specks: 220, speckTones: ["#1a0a22", "#b58494", "#3d2a5e"],
    });
    return out;
  },
};
