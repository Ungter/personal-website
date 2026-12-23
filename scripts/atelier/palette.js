// House palette. Midnight and ultramarine carry the picture, bone lights it,
// ochre is rationed, and violet, teal and blush only appear as broken colour.
export const P = {
  void: "#070a1e",
  midnight: "#0c1236",
  navy: "#14205c",
  ultramarine: "#2338a8",
  cobalt: "#3d57d6",
  periwinkle: "#8c9ae6",
  slate: "#5b6596",
  violet: "#6a55a8",
  plum: "#3d2a5e",
  teal: "#2f7f97",
  blush: "#dcb9bd",
  rose: "#a9707f",
  bone: "#efe9da",
  chalk: "#faf7ee",
  ash: "#b9bccb",
  ochre: "#c8922e",
  gold: "#e6bd4c",
  straw: "#f2dc8f",
  umber: "#5a3d1c",
  sienna: "#8c4a26",
};

export const ACCENT = {
  night: [P.violet, P.teal, P.cobalt, P.ochre, P.periwinkle, P.plum],
  metal: [P.periwinkle, P.ochre, P.violet, P.bone, P.navy],
  gold: [P.sienna, P.straw, P.violet, P.umber, P.gold],
  stone: [P.violet, P.slate, P.teal, P.rose, P.periwinkle],
  bloom: [P.violet, P.blush, P.cobalt, P.chalk, P.teal],
};
export const lerp = (a, b, t) => a + (b - a) * t;
export const chan = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return [v >> 16, (v >> 8) & 255, v & 255];
};
export const blend = (a, b, t) => {
  const [x, y] = [typeof a === "string" ? chan(a) : a, typeof b === "string" ? chan(b) : b];
  const k = Math.max(0, Math.min(1, t));
  return x.map((v, i) => v + (y[i] - v) * k);
};
/** Colour ramp: stops are [position, hex]. */
export const ramp = (stops) => (t) => {
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return blend(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return chan(stops[stops.length - 1][1]);
};
/**
 * Wrap painted bodies into a plate. `w`×`h` is the plate's own size, which the
 * page lays out against; `res` is how much larger the painted study was.
 */
export const plate = (w, h, res, ...parts) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(w * res)} ${Math.round(h * res)}" width="${w}" height="${h}">${parts.join("")}</svg>`;
