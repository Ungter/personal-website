/**
 * The page scrolls down; the camera does not. Scroll distance is spent along
 * this itinerary: rest at a scene (`hold`), then travel to the next (`move`).
 * Both are in units of roughly one viewport of scrolling.
 */
export type Stop = {
  id: string;
  name: string;
  hold: number;
  move: number;
  /** Compass bearing of the move that follows, in degrees clockwise from up. */
  bearing: number;
};

export const STOPS: Stop[] = [
  { id: "overture", name: "Ted Sha", hold: 0.2, move: 1.2, bearing: 90 },
  { id: "pluribus", name: "Pluribus", hold: 0.45, move: 1.05, bearing: 0 },
  { id: "gemma", name: "Gemma SWE Agent", hold: 0.5, move: 1.05, bearing: 90 },
  { id: "grpo", name: "Async GRPO", hold: 0.6, move: 1.05, bearing: 45 },
  { id: "unlearning", name: "Auditing LLM Unlearning", hold: 0.6, move: 1, bearing: 135 },
  { id: "markey", name: "Markey", hold: 0.5, move: 1.1, bearing: 180 },
  { id: "wheel", name: "More projects", hold: 2.8, move: 1.15, bearing: 270 },
  { id: "contact", name: "Contact", hold: 0.12, move: 0, bearing: 360 },
];

export const S = {
  overture: 0,
  pluribus: 1,
  gemma: 2,
  grpo: 3,
  unlearning: 4,
  markey: 5,
  wheel: 6,
  contact: 7,
} as const;

const spans = STOPS.reduce<{ start: number; end: number }[]>((all, stop, i) => {
  const start = i === 0 ? 0 : all[i - 1].end + STOPS[i - 1].move;
  return [...all, { start, end: start + stop.hold }];
}, []);

export const TOTAL = spans[spans.length - 1].end;

/** Where the nav should land: just inside the hold, so the scene is settled. */
export const landing = (i: number) =>
  i === 0 ? 0 : i === STOPS.length - 1 ? TOTAL : spans[i].start + Math.min(0.12, STOPS[i].hold / 2);

export type SceneState = {
  /** Arrival, 0 to 1, eased. */
  e: number;
  /** Departure, 0 to 1, eased. */
  x: number;
  /** Progress through the hold, 0 to 1. */
  h: number;
  live: boolean;
  on: boolean;
};

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
/** Geometric interpolation: equal steps look like equal zoom. */
export const zoom = (a: number, b: number, t: number) => a * (b / a) ** t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
/** Softer than cubic, so the camera is already moving when the wheel does. */
export const glide = (t: number) => mix(t, easeInOut(t), 0.78);

export function sceneAt(i: number, t: number, cut: boolean): SceneState {
  const { start, end } = spans[i];
  const inMove = i === 0 ? 0 : STOPS[i - 1].move;
  const outMove = STOPS[i].move;
  const rawIn = i === 0 ? 1 : clamp((t - (start - inMove)) / inMove);
  const rawOut = outMove === 0 ? 0 : clamp((t - end) / outMove);
  if (cut) {
    const here = rawIn >= 0.5 && rawOut < 0.5;
    return { e: 1, x: 0, h: 0.5, live: here, on: here };
  }
  return {
    e: glide(rawIn),
    x: glide(rawOut),
    h: STOPS[i].hold ? clamp((t - start) / STOPS[i].hold) : 0,
    live: rawIn > 0 && rawOut < 1,
    on: rawIn > 0.6 && rawOut < 0.34,
  };
}

export const activeAt = (t: number) => {
  let best = 0;
  spans.forEach(({ start }, i) => {
    if (i > 0 && t >= start - STOPS[i - 1].move / 2) best = i;
  });
  return best;
};
