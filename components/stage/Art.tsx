"use client";

import { type CSSProperties, createContext, useContext, useEffect, useRef } from "react";
import { requestInk } from "@/lib/ink/queue";
import type { Fit } from "@/lib/ink/render";
import { type PlateName, SIZES } from "@/lib/ink/sizes";
import { cn } from "@/lib/utils";

/** Position in the journey; plates are painted in this order. */
export const Order = createContext(0);

/** Paint is forgiving and canvases are not free, so stop short of 3x screens. */
const DENSITY = 1.6;
const MAX = 8192;

const plates = new Set<{ order: number; done: boolean }>();
const listeners = new Set<() => void>();
/** Resolves once every plate up to and including scene `order` is on screen. */
export function painted(order: number) {
  return new Promise<void>((resolve) => {
    const check = () => {
      for (const plate of plates) if (plate.order <= order && !plate.done) return;
      listeners.delete(check);
      resolve();
    };
    listeners.add(check);
    check();
  });
}

/** Share of all mounted plates that are on screen, 0 to 1. */
export function inked() {
  let done = 0;
  for (const plate of plates) if (plate.done) done++;
  return plates.size ? done / plates.size : 0;
}

/**
 * One painted plate, drawn from its strokes at the size it is laid out.
 * `zoom` asks for more pixels when the camera will come closer than that.
 */
export function Art({
  name,
  alt,
  className,
  style,
  fit = "fill",
  zoom = 1,
}: {
  name: PlateName;
  alt?: string;
  className?: string;
  style?: CSSProperties;
  fit?: Fit;
  zoom?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const order = useContext(Order);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const plate = { order, done: false };
    plates.add(plate);
    const settle = () => {
      plate.done = true;
      for (const fn of [...listeners]) fn();
    };
    let cancel = () => undefined as void;
    let drawn = 0;
    let timer = 0;

    const draw = () => {
      const [cw, ch] = [el.offsetWidth, el.offsetHeight];
      // a plate this layout leaves out keeps nobody waiting
      if (!cw || !ch) return settle();
      if (Math.abs(cw - drawn) / cw < 0.04) return;
      drawn = cw;
      const k = Math.min(Math.min(window.devicePixelRatio, DENSITY) * zoom, MAX / cw, MAX / ch);
      cancel();
      cancel = requestInk({
        order,
        url: `/ink/${name}.ink`,
        width: Math.max(1, Math.round(cw * k)),
        height: Math.max(1, Math.round(ch * k)),
        fit,
        done: (bitmap) => {
          if (bitmap) {
            el.width = bitmap.width;
            el.height = bitmap.height;
            el.getContext("bitmaprenderer")?.transferFromImageBitmap(bitmap);
          }
          settle();
        },
      });
    };
    const watch = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(draw, drawn ? 260 : 0);
    });
    watch.observe(el);
    draw();
    return () => {
      watch.disconnect();
      window.clearTimeout(timer);
      cancel();
      plates.delete(plate);
    };
  }, [name, order, fit, zoom]);

  const [w, h] = SIZES[name];
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      aria-hidden={alt ? undefined : true}
      className={cn("art", className)}
      style={fit === "fill" ? { aspectRatio: `${w} / ${h}`, ...style } : style}
    >
      {alt}
    </canvas>
  );
}
