"use client";

import { useEffect, useRef, useState } from "react";
import { Art } from "@/components/stage/Art";
import { Plaques } from "@/components/stage/Plaques";
import { Scene } from "@/components/stage/Scene";
import { type Frame, useFrame } from "@/components/stage/Stage";
import { CARRIAGES } from "@/lib/content";
import { clamp, easeInOut, mix, S, span, zoom } from "@/lib/journey";
import { closing, iris } from "./iris";

const SLOTS = 10;
const STEP = 360 / SLOTS;

/** Scroll turns the wheel one carriage at a time, resting on each. */
function turn(h: number) {
  const q = clamp(mix(-0.3, CARRIAGES.length - 0.7, h), 0, CARRIAGES.length - 1);
  const i = Math.min(CARRIAGES.length - 2, Math.floor(q));
  return i + easeInOut(span(q - i, 0.26, 0.74));
}

/** The wheel is still seen, small, inside the watch on the last page. */
const turning = (f: Frame) => f.scenes[S.wheel].live || f.scenes[S.contact].live;

export function Wheel() {
  const group = useRef<HTMLDivElement>(null);
  const rim = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const cars = useRef<(HTMLDivElement | null)[]>([]);
  const frame = useRef<Frame | null>(null);
  const kick = useRef<() => void>(() => undefined);
  const [current, setCurrent] = useState(0);

  useFrame((f) => {
    frame.current = f;
    if (turning(f)) kick.current();
  });

  useEffect(() => {
    let raf = 0;
    let idle = 0;
    let last = 0;
    const place = (now: number) => {
      raf = 0;
      const f = frame.current;
      if (!f || !turning(f) || !group.current || !rim.current) {
        last = 0;
        return;
      }
      const { e, h } = f.scenes[S.wheel];
      const x = closing(f);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      // once it hangs in the watch, the wheel keeps itself moving
      if (!f.reduce) idle += dt * 9 * x;
      if (x === 0) idle = 0;

      const at = turn(h);
      const spin = -at * STEP - (1 - e) * 150 + x * 70 + idle;
      const o = iris(f);
      const small = (f.watch.r * 0.84) / (f.hub.r);
      const s = x > 0 ? zoom(1, small, x) : zoom(0.16, 1, e);
      const hx = x > 0 ? mix(f.hub.x, f.watch.x, x) : mix(o.x, f.hub.x, e ** 1.4);
      const hy = x > 0 ? mix(f.hub.y, f.watch.y, x) : mix(o.y, f.hub.y, e ** 1.4);
      group.current.style.transform = `translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
      rim.current.style.transform = `rotate(${spin.toFixed(2)}deg)`;
      if (far.current) far.current.style.transform = `translate3d(${(-at * 2.2 * f.u).toFixed(1)}px,0,0)`;

      for (let i = 0; i < SLOTS; i++) {
        const car = cars.current[i];
        if (!car) continue;
        const deg = i * STEP + spin;
        const a = (deg * Math.PI) / 180;
        const off = Math.abs(((deg + 540) % 360) - 180);
        const k = mix(1, 0.62, clamp(off / STEP));
        car.style.transform = `translate3d(${(Math.sin(a) * f.hub.r).toFixed(1)}px,${(-Math.cos(a) * f.hub.r).toFixed(1)}px,0) scale(${k.toFixed(3)})`;
      }
      setCurrent(Math.round(at));
      if (!f.reduce) raf = requestAnimationFrame(place);
    };
    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(place);
    };
    kick.current();
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <Scene
      index={S.wheel}
      covers={[S.wheel, S.contact]}
      className="z-7 night"
      label="More projects"
      draw={(el, f) => {
        const o = iris(f);
        el.style.clipPath = o.open ? "none" : `circle(${o.r.toFixed(1)}px at ${o.x.toFixed(1)}px ${o.y.toFixed(1)}px)`;
      }}
    >
      <Art name="sky-dusk" className="wh-sky" />
      <Art name="cloud-b" className="wh-cloud-1 drift-a" />
      <Art name="cloud-b" className="wh-cloud-2 drift-b" />
      <div ref={far} className="layer">
        <div className="nt-far wh-far">
          <Art name="city-far" fit="repeat" />
        </div>
      </div>
      <div ref={group} className="wheel">
        <div ref={rim} className="wheel-rim">
          <Art name="wheel" />
        </div>
        {Array.from({ length: SLOTS }, (_, i) => (
          <div
            key={CARRIAGES[i]?.id ?? `lantern-${i}`}
            ref={(el) => {
              cars.current[i] = el;
            }}
            className="car"
          >
            <Art name={CARRIAGES[i]?.art ?? "lantern"} className={CARRIAGES[i] ? "car-card swing" : "car-lantern swing"} />
          </div>
        ))}
      </div>
      <div className="captions">
        {CARRIAGES.map((item, i) => (
          <article key={item.id} className="caption" data-on={i === current} inert={i !== current}>
            <h2 className="caption-name rv rv-wipe">{item.name}</h2>
            <p className="lede rv rv-up">{item.line}</p>
            <Plaques of={item.name} links={item.links} delay={70} />
          </article>
        ))}
      </div>
    </Scene>
  );
}
