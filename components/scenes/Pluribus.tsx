"use client";

import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene, travel } from "@/components/stage/Scene";
import type { Frame } from "@/components/stage/Stage";
import { S } from "@/lib/journey";
import { interior } from "./window";

const leave = travel(S.pluribus);
/** Seen first as a miniature in the window, then full size, then left below. */
function scales(f: Frame, depth: number) {
  const i = interior(f, depth);
  const base = f.scenes[S.pluribus].live ? leave(f, depth).transform : "";
  return {
    transform: `translate3d(${i.x.toFixed(1)}px,${i.y.toFixed(1)}px,0) ${base} scale(${i.scale.toFixed(4)})`,
    origin: "50% 50%",
  };
}
const COVERS = [S.overture, S.pluribus];

export function Pluribus() {
  return (
    <Scene index={S.pluribus} covers={COVERS} label="Pluribus">
      <Layer index={S.pluribus} covers={COVERS} depth={1} move={scales}>
        <div className="balance">
          <Art name="scale-stand" className="balance-stand" />
          <div className="balance-tilt">
            <div className="balance-beam">
              <Art name="scale-beam" />
              <div className="pan pan-l">
                <div className="pan-level">
                  <Art name="pan-many" />
                </div>
              </div>
              <div className="pan pan-r">
                <div className="pan-level">
                  <Art name="pan-one" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </Layer>
      <Layer index={S.pluribus} depth={1.25}>
        <div className="card card-pluribus">
          <h2 className="title rv rv-wipe">
            <Art name="t-pluribus" alt="Pluribus" />
          </h2>
          <p className="lede rv rv-up" style={{ "--d": "120ms" } as React.CSSProperties}>
            One USDC credit line against a whole Solana portfolio. The first to accept concentrated-liquidity positions as
            collateral.
          </p>
          <p className="award rv rv-up" style={{ "--d": "200ms" } as React.CSSProperties}>
            Best Overall and Best Use of Solana, UBC Austin 2026
          </p>
          <Plaques
            of="Pluribus"
            delay={280}
            links={[
              { label: "Live demo", href: "https://www.pluribus.finance" },
              { label: "Devpost", href: "https://devpost.com/software/plurbius" },
              { label: "GitHub", href: "https://github.com/rishi-golla/pluribus" },
            ]}
          />
        </div>
      </Layer>
    </Scene>
  );
}
