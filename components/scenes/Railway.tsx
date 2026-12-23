"use client";

import type { CSSProperties } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene, travel } from "@/components/stage/Scene";
import { type Frame, useActive } from "@/components/stage/Stage";
import { S } from "@/lib/journey";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;
const line = travel(S.grpo);

/** The train outruns the camera: it comes in from behind and pulls ahead. */
function train(f: Frame, depth: number) {
  const { e, x, h } = f.scenes[S.grpo];
  const ahead = (-(1 - e) * 2.35 + (h - 0.5) * 0.16 + x * 0.75) * f.vw;
  return { ...line(f, depth), transform: `${line(f, depth).transform} translate3d(${ahead.toFixed(1)}px,0,0)` };
}

// wheel centres on the 1300×560 locomotive plate: [x, y, radius, driven]
const LOCO: [number, number, number, boolean][] = [
  [80, 506, 46, false],
  [160, 506, 46, false],
  [240, 506, 46, false],
  [985, 506, 46, false],
  [1085, 506, 46, false],
  [560, 464, 88, true],
  [770, 464, 88, true],
];
const COACH = [120, 206, 694, 780];

function Wheel({ x, y, r, drive, w, h }: { x: number; y: number; r: number; drive?: boolean; w: number; h: number }) {
  const size = (r * 600) / 296;
  return (
    <Art
      name={drive ? "wheel-drive" : "wheel-bogie"}
      className={drive ? "roll-drive" : "roll-bogie"}
      style={{
        position: "absolute",
        left: `${((x - size / 2) / w) * 100}%`,
        top: `${((y - size / 2) / h) * 100}%`,
        width: `${(size / w) * 100}%`,
      }}
    />
  );
}

export function Railway() {
  const here = useActive() === S.grpo;
  return (
    <Scene index={S.grpo} label="Async GRPO">
      <Layer index={S.grpo} depth={1.02} move={train}>
        <div className="train">
          {[0, 1].map((k) => (
            <div key={k} className="coach">
              <Art name="carriage" />
              {COACH.map((x) => (
                <Wheel key={x} x={x} y={356} r={44} w={900} h={400} />
              ))}
            </div>
          ))}
          <div className="loco">
            <div className="smoke">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Art key={i} name="puff" style={{ animationDelay: `${-i * 0.75}s` }} />
              ))}
            </div>
            <Art name="loco" />
            {LOCO.map(([x, y, r, drive]) => (
              <Wheel key={x} x={x} y={y} r={r} drive={drive} w={1300} h={560} />
            ))}
            <Art name="rod" className="rod" />
          </div>
        </div>
      </Layer>
      <Layer index={S.grpo} depth={1.3}>
        <div className="viaduct">
          <Art name="viaduct" fit="repeat" className="viaduct-run" />
        </div>
      </Layer>
      <Layer index={S.grpo} depth={1.12}>
        <div className="card card-grpo">
          <h2 className="title rv rv-wipe">
            <Art name="t-grpo" alt="Async GRPO" />
          </h2>
          <p className="figure rv rv-up" style={d(100)}>
            <NumberTicker value={here ? 10.8 : 0} decimals={1} suffix="×" startOnView={false} className="figure-n" />
            <span>training throughput</span>
          </p>
          <p className="lede rv rv-up" style={d(180)}>
            Cut a Gemma 4 training step from 106.8 to 10.2 seconds on eight H200s. With{" "}
              <a href="https://x.com/4aykk" target="_blank" rel="noreferrer">
                @4aykk
              </a>
          </p>
          <Plaques
            of="Async GRPO"
            delay={260}
            links={[
              { label: "GitHub", href: "https://github.com/aykk/halo/tree/submission" },
              { label: "Hugging Face", href: "https://huggingface.co/datasets/42dotzip/halo-async-rl-artifacts" },
                { label: "Paper", href: "https://huggingface.co/spaces/4yk/halo-gemma-async-rl" },
            ]}
          />
        </div>
      </Layer>
    </Scene>
  );
}
