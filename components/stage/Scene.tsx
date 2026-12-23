"use client";

import { type CSSProperties, type ReactNode, useRef } from "react";
import { cn } from "@/lib/utils";
import { Order } from "./Art";
import { type Frame, useFrame } from "./Stage";

type SceneProps = {
  index: number;
  children: ReactNode;
  className?: string;
  /** Extra per-frame work on the container itself, such as a clip. */
  draw?: (el: HTMLElement, f: Frame) => void;
  /** Scenes that keep this container visible. Default: its own. */
  covers?: number[];
  as?: "section" | "div";
  label?: string;
  /** A backdrop shared by several scenes has no rest state of its own. */
  shared?: boolean;
};

/** Shows a container only while the camera can see it, and marks it `data-on` at rest. */
export function Scene({ index, children, className, draw, covers, as: Tag = "section", label, shared }: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  useFrame((f) => {
    const el = ref.current;
    if (!el) return;
    const live = (covers ?? [index]).some((i) => f.scenes[i].live);
    el.style.visibility = live ? "visible" : "hidden";
    el.dataset.live = String(live);
    if (!shared) el.dataset.on = String(f.scenes[index].on);
    if (live) draw?.(el, f);
  });
  return (
    <Tag
      ref={ref as never}
      className={cn("scene", shared && "scene-shared", className)}
      aria-label={label}
      style={{ visibility: index === 0 ? "visible" : "hidden" }}
    >
      <Order value={index}>{children}</Order>
    </Tag>
  );
}

type LayerProps = {
  /** Scene whose arrival and departure move this layer. */
  index: number;
  /** 1 travels with the camera; larger is nearer and moves further. */
  depth?: number;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  move?: (f: Frame, depth: number) => Placement;
  /** Scenes during which the layer keeps moving. Default: its own. */
  covers?: number[];
};

export type Placement = { transform: string; origin?: string; opacity?: number };

/** A full-bleed sheet of the scene. Its children place themselves; the sheet moves. */
export function Layer({ index, depth = 1, children, className, style, move = travel(index), covers }: LayerProps) {
  const ref = useRef<HTMLDivElement>(null);
  useFrame((f) => {
    const el = ref.current;
    if (!el || !(covers ?? [index]).some((i) => f.scenes[i].live)) return;
    const { transform, origin, opacity } = move(f, depth);
    el.style.transform = transform;
    if (origin) el.style.transformOrigin = origin;
    if (opacity !== undefined) el.style.opacity = String(opacity);
  });
  return (
    <div ref={ref} className={cn("layer", className)} style={style}>
      {children}
    </div>
  );
}

type Vector = { x?: number; y?: number; r?: number };
/** Where each scene waits before it arrives, and where it goes after, in viewports. */
const ROUTE: Record<number, { from?: Vector; to?: Vector }> = {
  1: { to: { y: 1.05 } },
  2: { from: { y: -1.05 }, to: { x: -1.05 } },
  3: { from: { x: 1.05 }, to: { x: -0.95, y: 0.95 } },
  4: { from: { x: 0.95, y: -0.95 }, to: { r: -96 } },
  5: { from: { r: 96 } },
};

export function travel(index: number) {
  const { from = {}, to = {} } = ROUTE[index] ?? {};
  return (f: Frame, depth: number) => {
    const { e, x, h } = f.scenes[index];
    const wait = 1 - e;
    // a slow drift through the hold keeps the plates from ever standing still
    const drift = (h - 0.5) * 0.045 * (depth - 0.7);
    const dx = ((from.x ?? 0) * wait + (to.x ?? 0) * x + (to.x ?? 0) * drift) * depth * f.vw;
    const dy = ((from.y ?? 0) * wait + (to.y ?? 0) * x + (to.y ?? 0) * drift) * depth * f.vh;
    const r = ((from.r ?? 0) * wait + (to.r ?? 0) * x) * (0.8 + depth * 0.2);
    return {
      transform: `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0)${from.r || to.r ? ` rotate(${r.toFixed(2)}deg)` : ""}`,
      origin: "50% 165%",
    };
  };
}
