/**
 * One pull of a loaded brush: pressed on, dragged, lifted off. The atelier paints
 * its studies with it and the page replays plates with it, so both agree on every
 * hair. Its character (pressure, twist of the wrist, how the hairs part at the end)
 * is drawn from where the stroke starts and ends, which costs a plate no bytes.
 */
let state = 0;
const roll = (a, b) => {
  state = (Math.imul(state, 1664525) + 1013904223) | 0;
  return a + ((b - a) * (state >>> 8)) / 16777216;
};
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// scratch for the smoothed centre line: position and unit normal per sample, and one more for the hairs
const SAMPLES = 14;
const TIP = SAMPLES + 1;
const [X, Y, NX, NY] = [0, 1, 2, 3].map(() => new Float64Array(SAMPLES + 2));
const at = new Float64Array(512);

/** Samples the centre line at length `l` into slot `i`, curving through its points. */
function sample(p, n, l, i) {
  let k = 0;
  while (k < n - 2 && at[k + 1] < l) k++;
  const d = at[k + 1] - at[k] || 1;
  const t = clamp((l - at[k]) / d, 0, 1);
  const [ax, ay, bx, by] = [p[2 * k], p[2 * k + 1], p[2 * k + 2], p[2 * k + 3]];
  const [sx, sy] = [bx - ax, by - ay];
  let [ux, uy, vx, vy] = [sx, sy, sx, sy];
  if (k > 0) {
    const e = at[k] - at[k - 1] || 1;
    ux = (((ax - p[2 * k - 2]) / e) * d * d + sx * e) / (e + d);
    uy = (((ay - p[2 * k - 1]) / e) * d * d + sy * e) / (e + d);
  }
  if (k < n - 2) {
    const e = at[k + 2] - at[k + 1] || 1;
    vx = (((p[2 * k + 4] - bx) / e) * d * d + sx * e) / (e + d);
    vy = (((p[2 * k + 5] - by) / e) * d * d + sy * e) / (e + d);
  }
  const [t2, t3] = [t * t, t * t * t];
  const [h, g, f] = [3 * t2 - 2 * t3, t3 - 2 * t2 + t, t3 - t2];
  X[i] = ax + sx * h + ux * g + vx * f;
  Y[i] = ay + sy * h + uy * g + vy * f;
  const [dh, dg, df] = [6 * (t - t2), 3 * t2 - 4 * t + 1, 3 * t2 - 2 * t];
  const [dx, dy] = [sx * dh + ux * dg + vx * df || sx, sy * dh + uy * dg + vy * df || sy];
  const m = Math.hypot(dx, dy) || 1;
  NX[i] = -dy / m;
  NY[i] = dx / m;
}

/**
 * Adds the outline of one stroke to a path; fill it with the nonzero rule.
 * @param {{ moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; quadraticCurveTo(a: number, b: number, x: number, y: number): void; closePath(): void }} to
 * @param {ArrayLike<number>} p centre line as x, y, x, y …
 * @param {number} n how many points of `p` belong to it
 * @param {number} width of the brush at full pressure
 * @param {number} px screen pixels per unit; small strokes are drawn with fewer points
 */
export function pull(to, p, n, width, px) {
  const [x0, y0, x1, y1] = [p[0], p[1], p[2 * n - 2], p[2 * n - 1]];
  state = (Math.imul(Math.round(x0 * 4), 73856093) ^ Math.imul(Math.round(y0 * 4), 19349663) ^ Math.imul(Math.round(x1 * 4) + 7, 83492791) ^ Math.imul(Math.round(y1 * 4) + 3, 50331653)) | 0;
  roll(0, 1);
  at[0] = 0;
  for (let i = 1; i < n; i++) at[i] = at[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]);
  const long = at[n - 1];

  if (n < 2 || long < 0.6) {
    // the tip touched the canvas and nothing more
    const r = width * roll(0.42, 0.6);
    const [a, k] = [roll(0, 6.28), roll(0.55, 0.9)];
    const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
    to.moveTo(x0 + c, y0 + s);
    to.quadraticCurveTo(x0 + c - s * k, y0 + s + c * k, x0 - s * k, y0 + c * k);
    to.quadraticCurveTo(x0 - c - s * k, y0 - s + c * k, x0 - c, y0 - s);
    to.quadraticCurveTo(x0 - c + s, y0 - s - c, x0 + s, y0 - c);
    to.quadraticCurveTo(x0 + c + s, y0 + s - c, x0 + c, y0 + s);
    to.closePath();
    return;
  }

  const wide = width * px;
  const ratio = long / width;
  const press = clamp(roll(0.3, 0.9) / ratio, 0.05, 0.42);
  const lift = ratio < 1.8 ? roll(0.5, 0.72) : roll(0.3, 0.72);
  const [w0, w1, ease] = [roll(0.34, 0.86), roll(0.02, 0.14), roll(0.6, 1.1)];
  const [skew, slant] = [roll(-0.44, 0.44), roll(-0.4, 0.4)];
  const [wave, phase] = [roll(0.5, 1.7) * 6.28, roll(0, 6.28)];
  // hairs part as the brush leaves; too small to see on a thin stroke
  const hairs = wide > 5 && ratio > 1.1 ? 2 + Math.floor(roll(0, Math.min(3, wide / 9))) : 0;
  const stop = hairs ? 1 - lift * roll(0.3, 0.62) : 1;
  const count = clamp(Math.ceil((long * px) / 18), wide < 3 ? 3 : 4, SAMPLES);

  const weight = (t) => {
    const on = t < press ? w0 + (1 - w0) * Math.sin((1.5708 * t) / press) : 1;
    const off = t > 1 - lift ? w1 + (1 - w1) * ((1 - t) / lift) ** ease : 1;
    return width * on * off * (1 + 0.1 * Math.sin(wave * t + phase));
  };
  /** How much of the width lies left of the centre line: the wrist turns while lifting. */
  const lean = (t) => 0.5 + skew * clamp((t - 1 + lift) / lift, 0, 1);

  for (let i = 0; i <= count; i++) sample(p, n, (long * stop * i) / count, i);
  const rough = wide > 9 ? 0.07 : 0;
  const side = (i, sign) => {
    const t = (stop * i) / count;
    const w = weight(t) * (1 + (rough && i ? roll(-rough, rough) : 0));
    return sign * w * (sign > 0 ? lean(t) : 1 - lean(t));
  };

  // down the left edge
  let [a, b] = [X[0] + NX[0] * side(0, 1) + NY[0] * slant * width * 0.5, Y[0] + NY[0] * side(0, 1) - NX[0] * slant * width * 0.5];
  const [sx, sy] = [a, b];
  to.moveTo(a, b);
  const edge = (i, sign, last) => {
    const o = side(i, sign);
    const [x, y] = [X[i] + NX[i] * o, Y[i] + NY[i] * o];
    if (last) to.quadraticCurveTo(a, b, x, y);
    else to.quadraticCurveTo(a, b, (a + x) / 2, (b + y) / 2);
    [a, b] = [x, y];
  };
  for (let i = 1; i <= count; i++) edge(i, 1, i === count);

  // the lift
  const e = count;
  const [dx, dy] = [NY[e], -NX[e]];
  const left = long * (1 - stop);
  if (hairs) {
    const w = weight(stop);
    const [hi, longest] = [w * lean(stop), Math.floor(roll(0, hairs))];
    for (let h = 0; h < hairs; h++) {
      const o = hi - (w * (h + 0.5)) / hairs;
      const reach = left * (h === longest ? 1 : roll(0.25, 0.85));
      const tip = o * (1 - 0.3 * (reach / (left || 1))) + skew * width * 0.4 * (reach / (left || 1));
      const near = o + (w * 0.4) / hairs;
      // each hair keeps to the line of the stroke, also round a bend
      sample(p, n, long * stop + reach, TIP);
      to.quadraticCurveTo(X[e] + NX[e] * near + dx * reach * 0.55, Y[e] + NY[e] * near + dy * reach * 0.55, X[TIP] + NX[TIP] * tip, Y[TIP] + NY[TIP] * tip);
      if (h < hairs - 1) {
        const back = left * roll(-0.1, 0.3);
        const v = hi - (w * (h + 1)) / hairs;
        to.lineTo(X[e] + NX[e] * v + dx * back, Y[e] + NY[e] * v + dy * back);
      }
    }
    const o = side(e, -1);
    [a, b] = [X[e] + NX[e] * o, Y[e] + NY[e] * o];
    to.lineTo(a, b);
  } else {
    const o = side(e, -1);
    [a, b] = [X[e] + NX[e] * o, Y[e] + NY[e] * o];
    to.lineTo(a, b);
  }

  // back up the right edge, and across the start: hairs touch down unevenly under the pressure
  for (let i = count - 1; i >= 0; i--) edge(i, -1, i === 0);
  const [bx, by] = [-NY[0], NX[0]];
  const heel = width * w0 * roll(0.12, 0.45);
  const tufts = wide > 6 ? 2 + Math.floor(roll(0, Math.min(3, wide / 10))) : 1;
  let f = 0;
  for (let j = 1; j <= tufts; j++) {
    const g = j === tufts ? 1 : (j + roll(-0.28, 0.28)) / tufts;
    const m = (f + g) / 2;
    const out = tufts === 1 ? heel : heel * roll(0.2, 1.7);
    const back = j === tufts ? 0 : heel * roll(-0.7, 0.35);
    to.quadraticCurveTo(a + (sx - a) * m + bx * out, b + (sy - b) * m + by * out, a + (sx - a) * g + bx * back, b + (sy - b) * g + by * back);
    f = g;
  }
  to.closePath();
}
