import { requestInk } from "./ink/queue";
import { SIZES } from "./ink/sizes";
import { clamp, mix, span } from "./journey";

/**
 * The flight that opens the page. Swallows cross from the bottom left corner to
 * the top right; the ones in the lead each drag a brushstroke that lifts the
 * sheet behind them. Everything is a function of time, so a slow frame draws a
 * longer stroke instead of leaving a hole.
 */
const POSES = ["swallow-up", "swallow-glide", "swallow-down"] as const;
const [BIRD_W, BIRD_H] = SIZES["swallow-up"];
/** Wingbeat, as indexes into POSES. */
const BEAT = [0, 1, 2, 1];

/** The same strokes in four keys. Inverted, navy and cobalt turn to bone and ochre. */
type Dye = { invert?: boolean; washes: [string, GlobalCompositeOperation][] };
const DYES: Dye[] = [
  { washes: [] },
  { washes: [["#34469c", "screen"]] },
  { invert: true, washes: [["#d6cfc4", "saturation"], ["#4c475c", "screen"]] },
  { invert: true, washes: [["#e0b544", "multiply"]] },
];
const PAINT = ["#2436a4", "#4a5fd0", "#98a6e6", "#f3efe2", "#1c2a7a", "#98a6e6", "#d8b23a", "#eceae6"];

/** Seconds a bird of ordinary pace takes across, and where it lands, in diagonals. */
const CROSSING = 1.4;
const TO = 1.26;
/** Spacing of the hairs in the leaders' brushes, in art units. */
const HAIR = 0.36;
/** A stroke of paint arrives as a point and swells: [share of its lead, share of its width]. */
const PRESS = [[1, 0.2], [0.8, 0.45], [0.55, 0.72]];
/** The bare hairs follow the same way, so what they leave trails off in tails: [delay in seconds, share of width]. */
const LIFT = [[0, 0.3], [0.022, 0.62], [0.05, 1]];
/** Widest bird, in art units. */
const LARGEST = 25;

type Picture = HTMLCanvasElement;
type Bird = { lane: number; delay: number; size: number; pace: number; dye: number; beat: number; phase: number; sway: number };
/** `wet`: seconds of paint a bristle lays down before it lifts the sheet. */
type Bristle = { lead: Bird; off: number; lag: number; width: number; wet: number; paint: string; phase: number };

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return [c, c.getContext("2d") as CanvasRenderingContext2D] as const;
}

function dyed(bird: ImageBitmap, { invert, washes }: Dye) {
  const [c, g] = canvas(bird.width, bird.height);
  const flood = (tone: string, how: GlobalCompositeOperation) => {
    g.globalCompositeOperation = how;
    g.fillStyle = tone;
    g.fillRect(0, 0, c.width, c.height);
  };
  g.drawImage(bird, 0, 0);
  if (invert) flood("#fff", "difference");
  for (const [tone, how] of washes) flood(tone, how);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(bird, 0, 0);
  return c;
}

/** Halved copies, so a distant bird is not sampled from a near one. */
function sizes(full: Picture) {
  const all = [full];
  for (let i = 0; i < 3; i++) {
    const last = all[i];
    const [c, g] = canvas(last.width / 2, last.height / 2);
    g.imageSmoothingQuality = "high";
    g.drawImage(last, 0, 0, c.width, c.height);
    all.push(c);
  }
  return all;
}

/** Canvas pixels per CSS px: sharp enough for paint in motion, and never more than about 5 megapixels. */
const grain = () => Math.min(window.devicePixelRatio, 1.5, Math.sqrt(5e6 / (window.innerWidth * window.innerHeight)));

/** Stretches a canvas over the view and hands back its context, in CSS px. */
export function fit(canvas: HTMLCanvasElement, vw: number, vh: number) {
  const k = grain();
  canvas.width = Math.round(vw * k);
  canvas.height = Math.round(vh * k);
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
  ctx.scale(k, k);
  return ctx;
}

export type Flock = { birds: Picture[][][]; ready: Promise<unknown>; cancel: () => void };

/** Paints the birds ahead of the flight. `u` is the art unit in px. */
export function hatch(u: number, order: number): Flock {
  const width = Math.round(LARGEST * u * grain());
  const birds: Picture[][][] = [];
  const cancels: (() => void)[] = [];
  const ready = Promise.all(
    POSES.map(
      (name, pose) =>
        new Promise<void>((resolve) => {
          const done = (bitmap: ImageBitmap | null) => {
            if (bitmap) birds[pose] = DYES.map((dye) => sizes(dyed(bitmap, dye)));
            bitmap?.close();
            resolve();
          };
          cancels.push(requestInk({ order, name, width, height: Math.round((width * BIRD_H) / BIRD_W), fit: "fill", done }));
        }),
    ),
  );
  return { birds, ready, cancel: () => cancels.forEach((cancel) => cancel()) };
}

function dice(seed: number) {
  let s = seed;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let v = Math.imul(s ^ (s >>> 15), 1 | s);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
  return { range: (a: number, b: number) => a + (b - a) * next(), pick: <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)] };
}

/** The same paint, a little lighter or darker: no two bristles agree. */
function shade(hex: string, by: number) {
  const v = Number.parseInt(hex.slice(1), 16);
  const to = by > 0 ? 255 : 0;
  return `rgb(${[v >> 16, (v >> 8) & 255, v & 255].map((c) => Math.round(mix(c, to, Math.abs(by)))).join(" ")})`;
}

const soft = (t: number) => t * t * (3 - 2 * t);

type Flight = {
  /**
   * The sheet the birds carry off, and the glass they fly on. A blank sheet
   * only takes their paint, and `front` says what they have uncovered.
   */
  sheet: CanvasRenderingContext2D;
  blank?: boolean;
  glass: CanvasRenderingContext2D;
  birds: Picture[][][];
  vw: number;
  vh: number;
  /** Art unit in px. */
  u: number;
};

/** Returns a draw function of elapsed seconds, and when the last bird is gone. */
export function launch({ sheet, blank, glass, birds, vw, vh, u }: Flight) {
  const r = dice(21);
  // corner to corner, but on a tall screen the front still leans like a diagonal
  const lean = clamp(Math.atan2(vh, vw), 0.48, 0.86);
  const [ax, ay] = [Math.cos(lean), Math.sin(lean)];
  // the screen measured along the flight, half of it across, and the drift that ends in the far corner
  const far = vw * ax + vh * ay;
  const half = (vh * ax + vw * ay) / 2;
  const drift = vw * ay - vh * ax;

  const flock: Bird[] = [];
  const bristles: Bristle[] = [];
  const count = Math.ceil((2 * half) / (u * 9));
  for (let i = 0; i <= count; i++) {
    const lane = mix(-1.14, 1.14, i / count);
    const lead: Bird = { lane, delay: 0.2 * Math.abs(lane) ** 1.6 + r.range(0, 0.13), size: r.range(9, 14), pace: 1, dye: r.pick([0, 0, 1, 2, 2, 3]), beat: r.range(17, 23), phase: r.range(0, 4), sway: 0 };
    flock.push(lead);
    const reach = ((2.28 * half) / count) * 0.8;
    const n = Math.round((2 * reach) / (u * HAIR));
    let [tone, load, slack, tuft] = ["", 0, 0, 0];
    for (let j = 0; j < n; j++) {
      // hairs of a brush hold together in tufts of one colour and one length
      if (tuft-- <= 0) [tone, load, slack, tuft] = [r.pick(PAINT), r.range(0, 0.085), r.range(0, 0.075), Math.floor(r.range(2, 9))];
      const o = (j / (n - 1)) * 2 - 1;
      bristles.push({
        lead,
        off: o * reach,
        lag: 0.09 * Math.abs(o) ** 1.4 + slack + r.range(0, 0.04),
        width: ((2 * reach) / n) * 2.4,
        wet: load < 0.02 ? 0 : load + r.range(0, 0.04),
        paint: shade(r.range(0, 1) < 0.12 ? r.pick(PAINT) : tone, r.range(-0.34, 0.26)),
        phase: r.range(0, 7),
      });
    }
  }
  const crowd = (n: number, size: [number, number], delay: [number, number], pace: [number, number]) => {
    for (let i = 0; i < n; i++) {
      const s = r.range(0, 1) ** 1.5;
      flock.push({
        lane: r.range(-1.1, 1.1),
        delay: r.range(...delay),
        size: mix(size[0], size[1], s),
        pace: r.range(...pace),
        dye: r.pick([0, 0, 0, 1, 1, 2, 2, 3]),
        beat: mix(32, 20, s) * r.range(0.9, 1.1),
        phase: r.range(0, 4),
        sway: r.range(-2.2, 2.2),
      });
    }
  };
  crowd(150, [3, 10], [-0.1, 0.32], [0.9, 1.08]);
  crowd(100, [2.4, 8], [0.25, 0.75], [0.9, 1.1]);
  crowd(26, [1.8, 4], [0.6, 1.1], [0.9, 1.05]);
  crowd(12, [15, LARGEST], [0, 0.55], [1.08, 1.25]);
  flock.sort((a, b) => a.size - b.size);

  /** Each waits just out of sight behind the corner. */
  const nest = (b: Bird) => -0.07 - (0.75 * b.size * u) / far;
  /** How far along the diagonal: 0 is the first corner, 1 the last. */
  const along = (b: Bird, t: number) => {
    const s = clamp(((t - b.delay) * b.pace) / CROSSING);
    return mix(nest(b), TO, mix(s, soft(s), 0.4));
  };
  /** They gather out of one corner, open to fill the screen and close again. */
  const place = (b: Bird, q: number, off = 0) => {
    const fan = 1 - 0.85 * (1 - soft(span(q, -0.12, 0.2))) - 0.4 * soft(span(q, 0.88, TO));
    const across = b.lane * half * fan + drift * q + Math.sin(q * 4.4 + 0.3) * far * 0.045 + Math.sin(q * 7 + b.phase) * b.sway * u + off;
    return [q * far * ax + across * ay, vh - q * far * ay + across * ax] as const;
  };

  const trace = ({ lead, off, phase }: Bristle, from: number, to: number) => {
    const hair = (q: number) => place(lead, q, off + Math.sin(q * 26 + phase) * u * 0.16);
    const [a, b] = [along(lead, from), along(lead, to)];
    if (b <= a) return false;
    const steps = Math.max(1, Math.ceil(((b - a) * far) / 40));
    sheet.beginPath();
    sheet.moveTo(...hair(a));
    for (let i = 1; i <= steps; i++) sheet.lineTo(...hair(mix(a, b, i / steps)));
    return true;
  };

  // the moment the slowest bristle has crossed the far corner
  let bare = 0;
  while (bristles.some((b) => along(b.lead, bare - b.lag - LIFT[LIFT.length - 1][0]) < 1.02)) bare += 0.02;

  let last = 0;
  const brush = (t: number) => {
    sheet.lineCap = "round";
    sheet.lineJoin = "round";
    // a loaded brush runs just ahead of the bare one
    sheet.globalCompositeOperation = blank ? "source-over" : "source-atop";
    for (const [lead, share] of PRESS) {
      for (const b of bristles) {
        const ahead = b.wet * lead - b.lag;
        if (!b.wet || !trace(b, last + ahead, t + ahead)) continue;
        sheet.strokeStyle = b.paint;
        sheet.lineWidth = b.width * share;
        sheet.stroke();
      }
    }
    sheet.globalCompositeOperation = "destination-out";
    for (const [delay, share] of LIFT) {
      for (const b of bristles) {
        if (!trace(b, last - b.lag - delay, t - b.lag - delay)) continue;
        sheet.lineWidth = b.width * share;
        sheet.stroke();
      }
    }
    if (t >= bare) sheet.clearRect(0, 0, vw, vh);
    last = t;
  };

  const draw = (t: number) => {
    if (last < bare) brush(t);
    glass.clearRect(0, 0, vw, vh);
    const base = glass.getTransform();
    const px = base.a;
    for (const b of flock) {
      const q = along(b, t);
      if (q <= nest(b) || q >= TO) continue;
      const [x, y] = place(b, q);
      const w = b.size * u;
      if (x < -w || x > vw + w || y < -w || y > vh + w) continue;
      const [nx, ny] = place(b, q + 0.01);
      const wing = Math.sin(t * 5 + b.phase * 2.3) > 0.72 ? 1 : BEAT[Math.floor(t * b.beat + b.phase) % 4];
      const set = birds[wing]?.[b.dye];
      if (!set) continue;
      const art = set.findLast((c) => c.width >= w * px) ?? set[0];
      glass.translate(x, y);
      glass.rotate(Math.atan2(ny - y, nx - x));
      glass.drawImage(art, -w / 2, (-w * BIRD_H) / BIRD_W / 2, w, (w * BIRD_H) / BIRD_W);
      glass.setTransform(base);
    }
  };

  // the front, hair by hair: which bristles can be the first to reach each part of it
  const hairs: { s: number; by: Bristle[] }[] = [];
  const edge = Math.max(...bristles.map((b) => Math.abs(b.lead.lane * half + b.off)));
  const front = (t: number) => {
    const step = u * HAIR;
    if (!hairs.length) {
      for (let s = -edge; s <= edge; s += step) hairs.push({ s, by: bristles.filter((b) => Math.abs(b.lead.lane * half + b.off - s) < b.width / 2) });
    }
    const spot = (s: number, q: number) => {
      const [x, y] = place({ ...flock[0], lane: s / half, sway: 0 }, q);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    };
    const tips = hairs.map(({ by }) => Math.max(-0.3, ...by.map((b) => along(b.lead, t - b.lag))));
    const side = (s: number, tip: number) => Array.from({ length: 13 }, (_, i) => spot(s, mix(-0.3, tip, i / 12)));
    const point = 0.03;
    const reached = hairs.flatMap(({ s }, i) => [spot(s - step / 2, tips[i] - point), spot(s, tips[i])]);
    return `path("M${[...side(-edge, tips[0]), ...reached, ...side(edge, tips[tips.length - 1]).reverse()].join("L")}Z")`;
  };

  return {
    draw,
    front,
    /** The sheet is gone by `bare`; the last stragglers by `end`. */
    bare,
    end: Math.max(...flock.map((b) => b.delay + CROSSING / b.pace)),
  };
}

/** Calls `step` with the seconds since the last frame until it returns true. */
export function play(step: (dt: number) => boolean, signal?: AbortSignal) {
  return new Promise<void>((resolve) => {
    let last = performance.now();
    const tick = (now: number) => {
      if (signal?.aborted) return;
      // a stalled tab or a long task must not skip part of the show
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      if (step(dt)) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

let aloft = false;
/**
 * The same flight over a page that is already open: `jump` changes the view,
 * and the flock uncovers the change. The browser holds a picture of the old
 * view meanwhile; one that cannot simply cuts beneath the birds.
 */
export async function migrate({ birds, ready }: Flock, u: number, jump: () => void) {
  await ready;
  if (aloft) return;
  aloft = true;
  const [vw, vh] = [window.innerWidth, window.innerHeight];
  const air = document.createElement("div");
  air.className = "flock";
  const [sheet, glass] = [0, 1].map(() => fit(air.appendChild(document.createElement("canvas")), vw, vh));
  document.body.append(air);
  const flight = launch({ sheet, blank: true, glass, birds, vw, vh, u });

  const rules = new CSSStyleSheet();
  rules.replaceSync("::view-transition-new(root) { clip-path: inset(50%) }");
  const cut = rules.cssRules[0] as CSSStyleRule;
  document.adoptedStyleSheets.push(rules);
  const change = document.startViewTransition?.(jump);
  if (!change) jump();
  change?.finished.catch(() => undefined);
  await change?.ready.catch(() => undefined);

  let t = 0;
  let covered = !!change;
  await play((dt) => {
    t += dt;
    flight.draw(t);
    if (covered && t < flight.bare) cut.style.clipPath = flight.front(t);
    else if (covered) {
      covered = false;
      change?.skipTransition();
    }
    return t >= flight.end;
  });
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== rules);
  air.remove();
  aloft = false;
}
