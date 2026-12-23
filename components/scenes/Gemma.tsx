"use client";

import type { CSSProperties } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene } from "@/components/stage/Scene";
import { useActive } from "@/components/stage/Stage";
import { S } from "@/lib/journey";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function Gemma() {
  const here = useActive() === S.gemma;
  return (
    <Scene index={S.gemma} label="Gemma SWE Agent">
      <Layer index={S.gemma} depth={1.5}>
        <div className="tower">
          <div className="tower-shaft">
            <Art name="tower" />
          </div>
          <div className="dial">
            <Art name="gear-b" className="dial-gear-1 spin-gear-b" />
            <Art name="gear-a" className="dial-gear-2 spin-gear-a" />
            <Art name="gear-c" className="dial-gear-3 spin-gear-c" />
            {/* whole track: the base model's time. gold: the tuned model's. */}
            <Art name="dial-track" className="dial-face" />
            <Art name="dial-share" className="dial-face dial-share" />
            <Art name="dial" className="dial-face" />
            <Art name="hand-hour" className="hand hand-hour" />
            <Art name="hand-minute" className="hand hand-minute" />
          </div>
          <Art name="cloud-a" className="tower-cloud-1" />
          <Art name="cloud-b" className="tower-cloud-2" />
        </div>
      </Layer>
      <Layer index={S.gemma} depth={1.15}>
        <div className="card card-gemma">
          <h2 className="title rv rv-wipe">
            <Art name="t-gemma" alt="Gemma SWE Agent" />
          </h2>
          <p className="figure rv rv-up" style={d(100)}>
            <NumberTicker value={here ? 4 : 0} suffix="×" startOnView={false} className="figure-n" />
            <span>faster, same accuracy</span>
          </p>
          <p className="lede rv rv-up" style={d(180)}>
            Post-trained Gemma 4 31B with self-distillation and GRPO. Timed-out runs fell from 76 of 115 to zero.
          </p>
          <Plaques
            of="Gemma SWE Agent"
            delay={260}
            links={[{ label: "Harness study", href: "https://github.com/Ungter/harness-async-grpo-amd" }]}
          />
        </div>
      </Layer>
    </Scene>
  );
}
