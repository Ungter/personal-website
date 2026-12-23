"use client";

import type { CSSProperties, ReactNode } from "react";
import { Art } from "@/components/stage/Art";
import { Layer, Scene } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { S } from "@/lib/journey";
import { interior, opening } from "./window";

const NIGHT = [S.overture, S.pluribus, S.gemma, S.grpo];

/** Cut the night to the window until the camera is through it. */
function glaze(el: HTMLElement, f: Frame) {
  if (!f.scenes[S.overture].live) {
    el.style.clipPath = "none";
    return;
  }
  const o = opening(f);
  const px = (v: number) => `${v.toFixed(1)}px`;
  const [l, t] = [o.x - o.w / 2, o.y - o.h / 2];
  el.style.clipPath = `inset(${px(t)} ${px(f.vw - l - o.w)} ${px(f.vh - t - o.h)} ${px(l)} round ${px(o.w / 2)} ${px(o.w / 2)} 0 0)`;
}

/** The sky keeps one position for three scenes: up the tower, then along the line. */
function sky(f: Frame, depth: number) {
  const i = interior(f, depth);
  const [gemma, grpo] = [f.scenes[S.gemma], f.scenes[S.grpo]];
  const east = grpo.e + 0.95 * grpo.x;
  const up = gemma.e - 0.62 * grpo.e + 0.95 * grpo.x;
  return {
    transform: `translate3d(${(i.x - east * depth * f.vw).toFixed(1)}px,${(i.y + up * depth * f.vh).toFixed(1)}px,0) scale(${i.scale.toFixed(4)})`,
    origin: "50% 50%",
  };
}

/** The moon slips behind the tower, then sets once the train is under way. */
function moonset(f: Frame, depth: number) {
  const at = sky(f, depth);
  const west = 0.2 * f.scenes[S.gemma].e + 0.5 * f.scenes[S.grpo].e;
  return { ...at, transform: `translate3d(${(-west * f.vw).toFixed(1)}px,0,0) ${at.transform}` };
}

const sparks = [[12, 14], [27, 32], [41, 9], [58, 24], [72, 12], [86, 30], [94, 8], [35, 48], [66, 44], [8, 52]];

export function Night({ children }: { children: ReactNode }) {
  return (
    <Scene index={S.pluribus} covers={NIGHT} as="div" shared className="z-2 night" draw={glaze}>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.1} move={sky}>
        <Art name="sky-night" className="nt-sky" />
        {sparks.map(([x, y], i) => (
          <Art key={x} name="spark" className="spark" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-i * 0.83}s` } as CSSProperties} />
        ))}
      </Layer>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.14} move={moonset}>
        <Art name="moon" className="nt-moon" />
      </Layer>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.26} move={sky}>
        <Art name="cloud-b" className="nt-cloud-1 drift-a" />
        <Art name="cloud-b" className="nt-cloud-2 drift-b" />
        <Art name="cloud-b" className="nt-cloud-3 drift-a" />
      </Layer>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.4} move={sky}>
        <div className="nt-far">
          <Art name="city-far" fit="repeat" />
        </div>
      </Layer>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.58} move={sky}>
        <Art name="cloud-a" className="nt-cloud-4 drift-b" />
        <Art name="cloud-a" className="nt-cloud-5 drift-a" />
        <Art name="cloud-a" className="nt-cloud-6 drift-b" />
      </Layer>
      <Layer index={S.pluribus} covers={NIGHT} depth={0.8} move={sky}>
        <div className="nt-near">
          <Art name="city-near" fit="repeat" />
        </div>
      </Layer>
      {children}
    </Scene>
  );
}
