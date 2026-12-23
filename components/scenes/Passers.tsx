import type { CSSProperties } from "react";
import { Art } from "@/components/stage/Art";
import { cn } from "@/lib/utils";

/** A small flight of swallows on a long loop. */
export function Birds({ className }: { className?: string }) {
  const flock = [
    [0, 0, 1],
    [6, 3.4, 0.72],
    [-5, 4.6, 0.8],
    [11, -2.2, 0.58],
    [-10, -1.4, 0.62],
  ];
  return (
    <div className={cn("birds", className)}>
      {flock.map(([x, y, k], i) => (
        <span
          key={x}
          className="bird"
          style={{ "--x": x, "--y": y, "--k": k, animationDelay: `${i * -0.31}s` } as CSSProperties}
        >
          <Art name="swallow-up" />
          <Art name="swallow-down" />
        </span>
      ))}
    </div>
  );
}

export function Balloon({ className }: { className?: string }) {
  return (
    <div className={cn("balloon", className)}>
      <Art name="balloon" className="bob" />
    </div>
  );
}

/** Moth in two mirrored halves so the wings can beat. */
export function Moth({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <span className={cn("moth", className)} style={style}>
      <span className="moth-tilt">
        <Art name="moth-wing" className="moth-l" />
        <Art name="moth-wing" className="moth-r" />
        <Art name="moth-body" className="moth-b" />
      </span>
    </span>
  );
}
