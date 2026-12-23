"use client";

import type { CSSProperties } from "react";
import { Art } from "@/components/stage/Art";
import { Layer, Scene } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { S, span } from "@/lib/journey";
import { Birds, Balloon } from "./Passers";
import { approach, through } from "./window";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const clearing = (until: number) => (f: Frame, depth: number) => ({
  ...approach(f, depth),
  opacity: 1 - span(through(f), until * 0.35, until),
});

/** Everything behind the glass: wall, instruments, the name. */
export function OvertureBack() {
  return (
    <Scene index={S.overture} className="z-1 paper overture" label="Ted Sha">
      <Art name="ground-paper" fit="cover" className="ground" />
      <Layer index={S.overture} depth={0.34} move={approach}>
        <Art name="city-etch" fit="repeat" className="ov-city rv rv-rise" style={d(200)} />
      </Layer>
      <Layer index={S.overture} depth={0.42} move={approach}>
        <Birds className="ov-birds" />
      </Layer>
      <Layer index={S.overture} depth={0.5} move={approach}>
        <div className="ov-astrolabe rv rv-iris" style={d(150)}>
          <Art name="astrolabe" className="spin-back" />
        </div>
      </Layer>
      <Layer index={S.overture} depth={0.72} move={approach}>
        <Art name="panel-lapis" className="ov-lapis rv rv-rise" style={d(260)} />
        <Art name="panel-ochre" className="ov-ochre rv rv-drop" style={d(340)} />
      </Layer>
      <Layer index={S.overture} depth={0.62} move={clearing(0.55)} className="ov-text">
        <h1 className="ov-name">
          <Art name="name-a" alt="Qianhe" className="rv rv-wipe" style={d(120)} />
          <Art name="name-b" alt="(Ted) Sha" className="rv rv-wipe" style={d(240)} />
        </h1>
        <p className="lede ov-lede rv rv-up" style={d(520)}>
          I post-train language models and build DeFi protocols.
        </p>
      </Layer>
    </Scene>
  );
}

/** Everything in front of it: the frame, and what stands on the floor. */
export function OvertureFront() {
  return (
    <Scene index={S.overture} as="div" className="z-3 overture">
      <Layer index={S.overture} depth={1} move={clearing(0.72)}>
        <Art name="window-bars" zoom={1.6} className="ov-window" />
      </Layer>
      <Layer index={S.overture} depth={1} move={approach}>
        <Art name="window-frame" zoom={2} className="ov-window" />
      </Layer>
      <Layer index={S.overture} depth={1.18} move={approach}>
        <Art name="fern" className="ov-fern sway-plant" />
        <Art name="gear-b" className="ov-gear-b spin-gear-b" />
        <Art name="gear-a" className="ov-gear-a spin-gear-a" />
        <Art name="gear-c" className="ov-gear-c spin-gear-c" />
      </Layer>
      <Layer index={S.overture} depth={1.3} move={approach}>
        <Balloon className="ov-balloon" />
      </Layer>
      <Layer index={S.overture} depth={1.42} move={approach}>
        <div className="ov-poppies rv rv-grow" style={d(300)}>
          <Art name="poppies" className="sway-plant" />
        </div>
      </Layer>
      <Layer index={S.overture} depth={1.7} move={approach}>
        <Art name="lace" fit="repeat" className="lace" />
        <Art name="corner" className="corner corner-tl rv rv-iris-tl" style={d(380)} />
        <Art name="corner" className="corner corner-br rv rv-iris-tl" style={d(480)} />
      </Layer>
    </Scene>
  );
}
