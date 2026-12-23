import type { Frame } from "@/components/stage/Stage";
import { mix, S, zoom } from "@/lib/journey";

/** How far the night has shrunk into the watch. With reduced motion it is simply there. */
export const closing = (f: Frame) => (f.reduce && f.scenes[S.contact].live ? 1 : f.scenes[S.wheel].x);

/** Circle that opens from the cylinder's bore, and later closes into the watch. */
export function iris(f: Frame) {
  const full = Math.hypot(f.vw, f.vh) * 0.52;
  const centre = { x: f.vw / 2, y: f.vh / 2 };
  const { e } = f.scenes[S.wheel];
  const x = closing(f);
  if (x > 0) {
    return { r: zoom(full, f.watch.r, x), x: mix(centre.x, f.watch.x, x), y: mix(centre.y, f.watch.y, x), open: false };
  }
  const pan = e ** 2;
  return { r: zoom(f.bore.r, full, e), x: mix(f.bore.x, centre.x, pan), y: mix(f.bore.y, centre.y, pan), open: e >= 1 };
}
