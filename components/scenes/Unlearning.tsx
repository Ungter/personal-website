"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { NumberTicker } from "@/components/motion/number-ticker";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Layer, Scene } from "@/components/stage/Scene";
import { useActive, useFrame } from "@/components/stage/Stage";
import { mix, S } from "@/lib/journey";
import { Moth } from "./Passers";

const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/**
 * Paper sweeps in from the upper right behind a hem of cloud. The sheet moves
 * on the diagonal; the painting on it is held still, so it reads as a wipe.
 */
function Sweep() {
  const sheet = useRef<HTMLDivElement>(null);
  const still = useRef<HTMLDivElement>(null);
  const hem = useRef<HTMLDivElement>(null);
  useFrame((f) => {
    const { e, live } = f.scenes[S.unlearning];
    if (!live || !sheet.current || !still.current || !hem.current) return;
    const y = ((e - 1) * Math.hypot(f.vw, f.vh) * 1.14).toFixed(1);
    sheet.current.style.transform = hem.current.style.transform = `rotate(45deg) translate3d(0,${y}px,0)`;
    still.current.style.transform = `translate3d(0,${-Number(y)}px,0) rotate(-45deg)`;
  });
  return (
    <div className="layer">
      <div ref={sheet} className="sweep">
        <div ref={still} className="sweep-still">
          <Art name="ground-paper" fit="cover" className="sweep-paper" />
        </div>
      </div>
      <div ref={hem} className="sweep-hem">
        <Art name="cloud-pale" fit="repeat" />
        <Art name="cloud-pale" fit="repeat" />
      </div>
    </div>
  );
}

/**
 * The right-hand page has been wiped; the glass still reads it. Lens and
 * reveal share one position in book units (the plate is 1400 wide).
 */
function Book() {
  const book = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const hold = useRef(0.5);
  const live = useRef(false);
  const start = useRef<() => void>(() => undefined);

  useFrame((f) => {
    hold.current = f.scenes[S.unlearning].h;
    live.current = f.scenes[S.unlearning].live;
    if (live.current) start.current();
  });

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const at = { x: 1290, y: 210 };
    let aim: { x: number; y: number } | null = null;
    let raf = 0;

    const tick = (now: number) => {
      raf = 0;
      if (!live.current || !book.current || !ink.current || !lens.current) return;
      const s = now / 1000;
      const sway = still ? 0 : 1;
      const goal = aim ?? {
        x: mix(1090, 940, hold.current) + Math.cos(s * 0.7) * 34 * sway,
        y: mix(270, 590, hold.current) + Math.sin(s * 1.05) * 22 * sway,
      };
      const pull = still ? 1 : aim ? 0.16 : 0.055;
      at.x += (goal.x - at.x) * pull;
      at.y += (goal.y - at.y) * pull;
      const k = book.current.offsetWidth / 1400;
      lens.current.style.transform = `translate3d(${(at.x * k).toFixed(1)}px,${(at.y * k).toFixed(1)}px,0)`;
      ink.current.style.clipPath = `circle(${(156 * k).toFixed(1)}px at ${(at.x * k).toFixed(1)}px ${(at.y * k).toFixed(1)}px)`;
      if (!still) raf = requestAnimationFrame(tick);
    };
    start.current = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    start.current();

    const follow = (ev: PointerEvent) => {
      if (!live.current || !book.current || ev.pointerType === "touch") return;
      const r = book.current.getBoundingClientRect();
      const k = book.current.offsetWidth / 1400;
      const tilt = (-5 * Math.PI) / 180;
      const [px, py] = [ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)];
      const x = (px * Math.cos(-tilt) - py * Math.sin(-tilt)) / k + 700;
      const y = (px * Math.sin(-tilt) + py * Math.cos(-tilt)) / k + 430;
      aim = x > 660 && x < 1400 && y > 60 && y < 860 ? { x, y } : null;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", follow);
    };
  }, []);

  return (
    <div className="book" ref={book}>
      <Art name="book" />
      <div ref={ink} className="book-ink">
        <Art name="book-ink" />
      </div>
      <div ref={lens} className="book-lens">
        <Art name="lens" />
      </div>
    </div>
  );
}

export function Unlearning() {
  const here = useActive() === S.unlearning;
  return (
    <Scene index={S.unlearning} className="z-4" label="Auditing LLM Unlearning">
      <Sweep />
      <Layer index={S.unlearning} depth={0.9}>
        <Art name="fern" className="un-fern sway-plant" />
      </Layer>
      <Layer index={S.unlearning} depth={1.1}>
        <Book />
      </Layer>
      <Layer index={S.unlearning} depth={1.5}>
        <Moth className="moth-1" />
        <Moth className="moth-2" />
        <Moth className="moth-3" />
      </Layer>
      <Layer index={S.unlearning} depth={1.25}>
        <div className="card card-unlearning">
          <h2 className="title title-2">
            <Art name="t-unlearning-a" alt="Auditing" className="rv rv-wipe" />
            <Art name="t-unlearning-b" alt="LLM Unlearning" className="rv rv-wipe" style={d(90)} />
          </h2>
          <p className="figure rv rv-up" style={d(170)}>
            <NumberTicker value={here ? 31 : 0} suffix="%" startOnView={false} className="figure-n" />
            <span>of an erased book came back in 25 LoRA steps</span>
          </p>
          <p className="lede rv rv-up" style={d(250)}>
            Nine unlearning methods tested across 46 configurations. They hide knowledge more than they remove it.
          </p>
          <Plaques ink of="Auditing LLM Unlearning" delay={330} links={[{ label: "GitHub", href: "https://github.com/Ungter/lexsi-unlearning" }]} />
        </div>
      </Layer>
    </Scene>
  );
}
