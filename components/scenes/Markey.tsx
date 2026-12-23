"use client";

import type { CSSProperties } from "react";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene, travel } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { S, span } from "@/lib/journey";
import { iris } from "./iris";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const roll = travel(S.markey);

/** Leaving, the camera dives through the bore, so the cylinder grows with the iris. */
function dive(f: Frame, depth: number) {
  const { x } = f.scenes[S.markey];
  if (x === 0) return { ...roll(f, depth), opacity: 1 };
  const o = iris(f);
  const s = o.r / f.bore.r;
  return {
    transform: `translate3d(${(o.x - f.bore.x).toFixed(1)}px,${(o.y - f.bore.y).toFixed(1)}px,0) scale(${s.toFixed(3)}) rotate(${(x * 130).toFixed(2)}deg)`,
    origin: `${f.bore.x}px ${f.bore.y}px`,
    opacity: 1 - span(x, 0.42, 0.62),
  };
}

function aside(f: Frame, depth: number) {
  const { x } = f.scenes[S.markey];
  const base = roll(f, depth);
  return x === 0
    ? { ...base, opacity: 1 }
    : { ...base, transform: `translate3d(${(x * 0.5 * f.vw).toFixed(1)}px,0,0)`, opacity: 1 - span(x, 0.1, 0.45) };
}

export function Markey() {
  return (
    <Scene index={S.markey} className="z-5" label="Markey">
      <Layer index={S.markey}>
        <div className="blueprint">
          <Art name="ground-prussian" fit="cover" />
        </div>
      </Layer>
      <Layer index={S.markey} depth={1.1} move={aside}>
        <Art name="elevation" className="mk-elevation rv rv-wipe" style={d(420)} />
      </Layer>
      <Layer index={S.markey} depth={1.3} move={dive}>
        <div className="cylinder">
          <Art name="cylinder" className="spin-cylinder" />
        </div>
      </Layer>
      <Layer index={S.markey} depth={1.3} move={aside}>
        <div className="cylinder">
          <span className="scan" />
          <Art name="seal" className="mk-seal rv rv-stamp" style={d(620)} />
        </div>
      </Layer>
      <Layer index={S.markey} depth={1.5} move={aside}>
        <div className="card card-markey">
          <h2 className="title rv rv-wipe">
            <Art name="t-markey" alt="Markey" />
          </h2>
          <p className="lede rv rv-up" style={d(120)}>
            Flags regulated 3D-printed firearm parts from their G-code, before it leaves the slicer. The post-trained 0.6B
            model outperforms frontier models at it.
          </p>
          <Plaques
            of="Markey"
            delay={220}
            links={[
              { label: "Website", href: "https://www.projectmarkey.com" },
              { label: "GitHub", href: "https://github.com/aykk/markey" },
            ]}
          />
        </div>
      </Layer>
    </Scene>
  );
}
