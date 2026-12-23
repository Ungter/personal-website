"use client";

import type { CSSProperties } from "react";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { EMAIL, PROFILES } from "@/lib/content";
import { S, zoom } from "@/lib/journey";
import { Credit } from "./Credit";
import { Birds } from "./Passers";
import { iris } from "./iris";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/** Pulling back: the page settles inward around the watch. */
function settle(f: Frame, depth: number) {
  const { e } = f.scenes[S.contact];
  return {
    transform: `scale(${zoom(2.4 ** depth, 1, e).toFixed(4)})`,
    origin: `${f.watch.x}px ${f.watch.y}px`,
  };
}

function rimOf(f: Frame) {
  const o = iris(f);
  return {
    transform: `translate(${(o.x - f.watch.x).toFixed(1)}px,${(o.y - f.watch.y).toFixed(1)}px) scale(${(o.r / f.watch.r).toFixed(4)})`,
    origin: `${f.watch.x}px ${f.watch.y}px`,
  };
}

export function ColophonBack() {
  return (
    <Scene index={S.contact} className="z-6 paper" label="Contact">
      <Art name="ground-paper" fit="cover" className="ground" />
      <Layer index={S.contact} depth={0.5} move={settle}>
        <Birds className="co-birds" />
        <Art name="city-etch" fit="repeat" className="ov-city" />
      </Layer>
      <Layer index={S.contact} depth={0.7} move={settle}>
        <Art name="astrolabe" className="co-astrolabe spin-back" />
      </Layer>
      <Layer index={S.contact} depth={1} move={settle}>
        <div className="card card-contact">
          <h2 className="mail rv rv-wipe">
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          </h2>
          <Plaques ink of="Ted Sha" links={[...PROFILES]} delay={120} />
          <dl className="record rv rv-up" style={d(340)}>
            <div>
              <dt>Virginia Tech</dt>
              <dd>
                BS Computer Science, Finance minor.
                <br />
                May 2027.
              </dd>
            </div>
            <div>
              <dt>
                <a href="https://vtblockchain.com/" target="_blank" rel="noreferrer">
                  Virginia Tech Blockchain Club
                </a>
              </dt>
              <dd>Co-President</dd>
            </div>
          </dl>
        </div>
        <Credit style={d(460)} />
      </Layer>
    </Scene>
  );
}

export function ColophonFront() {
  return (
    <Scene index={S.contact} as="div" className="z-8">
      <Layer index={S.contact} depth={1} move={rimOf}>
        <Art name="watch" className="co-watch" />
      </Layer>
      <Layer index={S.contact} depth={1.3} move={settle}>
        <div className="co-poppies rv rv-grow" style={d(260)}>
          <Art name="poppies" className="sway-plant" />
        </div>
        <Art name="lace" fit="repeat" className="lace" />
        <Art name="corner" className="corner corner-tl rv rv-iris-tl" style={d(380)} />
      </Layer>
    </Scene>
  );
}
