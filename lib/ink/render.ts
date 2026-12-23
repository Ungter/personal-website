import { pull } from "./brush.js";

/**
 * Replays a packed plate (scripts/atelier/pack.mjs) on a 2D canvas. Strokes
 * stay vector until this point, so a plate is drawn at the exact pixel size
 * its element has. Runs in the worker.
 */
type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
type Matrix = [number, number, number, number, number, number];
type Gradient = { line: [number, number, number, number]; box: [number, number, number, number]; stops: [number, string, number][] };
type Op =
  | ["s", number, number]
  | ["d", string, Gradient | string | null, CanvasFillRule, string | null, number, number]
  | ["g", { t?: Matrix; a?: number; clip?: [string, CanvasFillRule]; mask?: Op[] }, Op[]];

export type Plate = {
  box: [number, number, number, number];
  q: number;
  colors: string[];
  ops: Op[];
  data: Uint8Array;
};

export type Fit = "fill" | "cover" | "repeat";

export async function load(url: string): Promise<Plate> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
  const buffer = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const length = new DataView(buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  return { ...head, data: new Uint8Array(buffer, 4 + length) };
}

/** Returns where the next stroke starts. */
function strokes(ctx: Ctx, plate: Plate, offset: number, count: number) {
  const { data, colors } = plate;
  const k = 1 / plate.q;
  let i = offset;
  const uint = () => {
    let [v, shift, b] = [0, 0, 0];
    do {
      b = data[i++];
      v |= (b & 127) << shift;
      shift += 7;
    } while (b > 127);
    return v;
  };
  const int = () => {
    const v = uint();
    return v & 1 ? -(v + 1) / 2 : v / 2;
  };
  const base = ctx.globalAlpha;
  const { a, b, c, d } = ctx.getTransform();
  const scale = Math.sqrt(Math.abs(a * d - b * c));
  const line: number[] = [];
  let last = -1;
  let cap = false;
  for (let n = 0; n < count; n++) {
    const color = uint();
    const flags = data[i++];
    const fill = flags & 1;
    const brush = flags & 8;
    ctx.globalAlpha = flags & 2 ? (base * data[i++]) / 255 : base;
    if (color !== last) {
      ctx.strokeStyle = colors[color];
      ctx.fillStyle = colors[color];
      last = color;
    }
    const width = fill ? 0 : uint() / 8;
    if (width) ctx.lineWidth = width;
    if (!!(flags & 4) !== cap) {
      cap = !cap;
      ctx.lineCap = cap ? "butt" : "round";
    }
    ctx.beginPath();
    let [px, py] = [0, 0];
    for (let subs = uint(); subs > 0; subs--) {
      px += int();
      py += int();
      let [x, y] = [px, py];
      const packed = uint();
      const points = packed >> 1;
      if (brush) {
        line[0] = x * k;
        line[1] = y * k;
        for (let p = 1; p <= points; p++) {
          line[2 * p] = (x += int()) * k;
          line[2 * p + 1] = (y += int()) * k;
        }
        pull(ctx, line, points + 1, width, scale);
        continue;
      }
      ctx.moveTo(x * k, y * k);
      if (!points) ctx.lineTo(x * k + 0.01, y * k);
      for (let p = 0; p < points; p++) {
        x += int();
        y += int();
        ctx.lineTo(x * k, y * k);
      }
      if (packed & 1) ctx.closePath();
    }
    if (fill || brush) ctx.fill();
    else ctx.stroke();
  }
  ctx.globalAlpha = base;
  ctx.lineCap = "round";
  return i;
}

function paintOf(ctx: Ctx, fill: Gradient | string) {
  if (typeof fill === "string") return fill;
  const [x, y, w, h] = fill.box;
  const [a, b, c, d] = fill.line;
  const g = ctx.createLinearGradient(x + a * w, y + b * h, x + c * w, y + d * h);
  for (const [at, tone, alpha] of fill.stops) {
    const v = Number.parseInt(tone.slice(1), 16);
    g.addColorStop(at, `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${alpha})`);
  }
  return g;
}

/** SVG masks read brightness, canvases composite by alpha: turn one into the other. */
function stencil(ctx: Ctx, plate: Plate, ops: Op[]) {
  const { width, height } = ctx.canvas;
  const layer = new OffscreenCanvas(width, height);
  const inner = context(layer);
  inner.setTransform(ctx.getTransform());
  run(inner, plate, ops);
  const img = inner.getImageData(0, 0, width, height);
  const px = img.data;
  for (let i = 0; i < px.length; i += 4) px[i + 3] = ((0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) * px[i + 3]) / 255;
  inner.putImageData(img, 0, 0);
  return layer;
}

function run(ctx: Ctx, plate: Plate, ops: Op[]) {
  for (const op of ops) {
    if (op[0] === "s") strokes(ctx, plate, op[1], op[2]);
    else if (op[0] === "d") {
      const [, d, fill, rule, stroke, width, alpha] = op;
      const path = new Path2D(d);
      const base = ctx.globalAlpha;
      ctx.globalAlpha = base * alpha;
      if (fill) {
        ctx.fillStyle = paintOf(ctx, fill);
        ctx.fill(path, rule);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(path);
      }
      ctx.globalAlpha = base;
    } else {
      const [, { t, a, clip, mask }, kids] = op;
      ctx.save();
      if (t) ctx.transform(...t);
      if (clip) ctx.clip(new Path2D(clip[0]), clip[1]);
      if (a === undefined && !mask) run(ctx, plate, kids);
      else {
        // group opacity and masks act on the group as a whole
        const { width, height } = ctx.canvas;
        const layer = new OffscreenCanvas(width, height);
        const inner = context(layer);
        inner.setTransform(ctx.getTransform());
        run(inner, plate, kids);
        if (mask) {
          const cut = stencil(ctx, plate, mask);
          inner.setTransform(1, 0, 0, 1, 0, 0);
          inner.globalCompositeOperation = "destination-in";
          inner.drawImage(cut, 0, 0);
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha *= a ?? 1;
        ctx.drawImage(layer, 0, 0);
      }
      ctx.restore();
    }
  }
}

function context(canvas: OffscreenCanvas) {
  // Software raster: tens of thousands of tiny strokes would stall the GPU
  // process, and with it every frame on the page.
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("No 2D context");
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return ctx;
}

export function render(plate: Plate, width: number, height: number, fit: Fit) {
  const [bx, by, bw, bh] = plate.box;
  const canvas = new OffscreenCanvas(width, height);
  const ctx = context(canvas);
  if (fit === "repeat") {
    const tile = Math.max(1, Math.round((bw / bh) * height));
    const one = render(plate, tile, height, "fill");
    for (let x = 0; x < width; x += tile) ctx.drawImage(one, x, 0);
    return canvas;
  }
  let [sx, sy] = [width / bw, height / bh];
  if (fit === "cover") sx = sy = Math.max(sx, sy);
  ctx.setTransform(sx, 0, 0, sy, (width - bw * sx) / 2 - bx * sx, (height - bh * sy) / 2 - by * sy);
  run(ctx, plate, plate.ops);
  return canvas;
}

/**
 * Paints a brushed plate over time: call the returned function with the share,
 * 0 to 1, that should be done by now. Whatever is not a brushstroke only closes
 * the gaps between them, so it is held back and slipped in from below at the end.
 */
export function replay(plate: Plate, canvas: HTMLCanvasElement) {
  const under = new OffscreenCanvas(canvas.width, canvas.height);
  const [ctx, base] = [canvas.getContext("2d"), under.getContext("2d")];
  if (!ctx || !base) throw new Error("No 2D context");
  const [bx, by, bw, bh] = plate.box;
  const [sx, sy] = [canvas.width / bw, canvas.height / bh];
  for (const c of [ctx, base]) {
    c.setTransform(sx, 0, 0, sy, -bx * sx, -by * sy);
    c.lineCap = "round";
    c.lineJoin = "round";
  }
  const { ops, data } = plate;
  const total = ops.reduce((n, op) => n + (op[0] === "s" ? op[2] : 1), 0);
  let [at, within, offset, done] = [0, 0, 0, 0];
  const next = () => {
    const op = ops[at];
    if (op[0] === "s") {
      if (!within) offset = op[1];
      let i = offset;
      while (data[i++] > 127);
      offset = strokes(data[i] & 8 ? ctx : base, plate, offset, 1);
      if (++within === op[2]) [at, within] = [at + 1, 0];
    } else {
      run(base, plate, [op]);
      at++;
    }
    if (++done < total) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "destination-over";
    ctx.drawImage(under, 0, 0);
  };
  return (share: number) => {
    while (done < total * share) next();
  };
}
