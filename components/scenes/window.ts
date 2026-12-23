import type { Placement } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { S, zoom } from "@/lib/journey";

/** Progress through the window: 0 on the paper side, 1 once the night fills the view. */
export const through = (f: Frame) => (f.scenes[S.overture].live ? f.scenes[S.overture].x : 1);

/** Zoom at which the round-headed opening clears every corner of the viewport. */
const reach = (f: Frame) => Math.max(1.05 * f.vw, 1.28 * f.vh) / f.slot.w;

export function opening(f: Frame) {
  const k = through(f);
  const z = zoom(1, reach(f), k);
  const pan = 1 - (1 - k) ** 2;
  const x = f.slot.x + (f.vw / 2 - f.slot.x) * pan;
  const y = f.slot.y + (f.vh / 2 - f.slot.y) * pan;
  return { k, z, x, y, w: f.slot.w * z, h: f.slot.h * z };
}

/** Paper side: everything grows about the window as the camera walks up to it. */
export function approach(f: Frame, depth: number): Placement {
  const o = opening(f);
  return {
    transform: `translate(${(o.x - f.slot.x).toFixed(1)}px,${(o.y - f.slot.y).toFixed(1)}px) scale(${(o.z ** depth).toFixed(4)})`,
    origin: `${f.slot.x}px ${f.slot.y}px`,
  };
}

/** Night side: a miniature framed by the window that opens out to full size. */
export function interior(f: Frame, depth: number) {
  const o = opening(f);
  const small = Math.min(0.5, Math.max(0.3, (f.slot.w / (f.u * 60)) * 1.05));
  const near = Math.min(1, 0.55 + 0.45 * depth);
  const scale = small ** ((1 - o.k) * depth);
  // let the street sit on the sill instead of floating halfway up the glass
  const sill = Math.max(0, (o.h - f.vh * scale) / 2) * (1 - o.k);
  return {
    x: (o.x - f.vw / 2) * near,
    y: (o.y - f.vh / 2) * near + sill,
    scale,
  };
}
