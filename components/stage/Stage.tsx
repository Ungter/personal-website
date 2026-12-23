"use client";

import { useReducedMotion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { SmoothScroll, useSmoothScroll } from "@/components/motion/smooth-scroll";
import { type Flock, hatch, migrate } from "@/lib/flock";
import { Loader } from "./Loader";
import { activeAt, landing, type SceneState, STOPS, sceneAt, TOTAL } from "@/lib/journey";

export type Point = { x: number; y: number };

export type Frame = {
  t: number;
  vw: number;
  vh: number;
  /** Art unit in px, the resolved value of --u. */
  u: number;
  scenes: SceneState[];
  /** Resolved from the CSS probes, so layout has one source: globals.css. */
  slot: Point & { w: number; h: number };
  bore: Point & { r: number };
  hub: Point & { r: number };
  watch: Point & { r: number };
  reduce: boolean;
};

type Draw = (frame: Frame) => void;

type StageApi = {
  draw: (fn: Draw) => () => void;
  goTo: (index: number) => void;
};

const StageContext = createContext<StageApi | null>(null);
const ActiveContext = createContext(0);

export function useStage() {
  const api = useContext(StageContext);
  if (!api) throw new Error("useStage must be used inside <Stage>");
  return api;
}
export const useActive = () => useContext(ActiveContext);

/** Runs on every camera change. Write to the DOM directly; never set state here. */
export function useFrame(fn: Draw) {
  const { draw } = useStage();
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => draw((f) => latest.current(f)), [draw]);
}

export function Stage({ children, overlay }: { children: ReactNode; overlay: ReactNode }) {
  return (
    <SmoothScroll lerp={0.11}>
      <Camera overlay={overlay}>{children}</Camera>
      <div aria-hidden className="track" style={{ height: `calc(${TOTAL * 94}lvh + 100lvh)` }} />
    </SmoothScroll>
  );
}

function Camera({ children, overlay }: { children: ReactNode; overlay: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const unit = useRef<HTMLElement>(null);
  const slot = useRef<HTMLElement>(null);
  const bore = useRef<HTMLElement>(null);
  const hub = useRef<HTMLElement>(null);
  const watch = useRef<HTMLElement>(null);
  const draws = useRef(new Set<Draw>());
  const frame = useRef<Frame | null>(null);
  const flock = useRef<Flock | null>(null);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const { scrollY, scrollTo } = useSmoothScroll();
  const reduce = useReducedMotion() ?? false;

  const paint = useCallback(() => {
    const f = frame.current;
    if (!f) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    f.t = max > 0 ? (window.scrollY / max) * TOTAL : 0;
    f.scenes = STOPS.map((_, i) => sceneAt(i, f.t, f.reduce));
    const now = activeAt(f.t);
    setActive(now);
    // the first half of the opening move still shows mostly paper
    const paper = now === 0 || STOPS[now].id === "unlearning" || STOPS[now].id === "contact";
    if (root.current) root.current.dataset.tone = paper ? "paper" : "night";
    for (const fn of draws.current) fn(f);
  }, []);

  const measure = useCallback(() => {
    const box = (el: HTMLElement | null) => {
      const r = el?.getBoundingClientRect() ?? new DOMRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, r: r.width / 2 };
    };
    frame.current = {
      t: 0,
      vw: root.current?.clientWidth ?? window.innerWidth,
      vh: root.current?.clientHeight ?? window.innerHeight,
      u: box(unit.current).w / 100,
      scenes: [],
      slot: box(slot.current),
      bore: box(bore.current),
      hub: box(hub.current),
      watch: box(watch.current),
      reduce,
    };
    paint();
  }, [paint, reduce]);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    const stop = scrollY.on("change", paint);
    return () => {
      window.removeEventListener("resize", measure);
      stop();
    };
  }, [measure, paint, scrollY]);

  const open = useCallback(() => setReady(true), []);

  // the way back from the last scene is flown, so have the birds waiting there
  const last = active === STOPS.length - 1;
  useEffect(() => {
    if (!last || reduce || !frame.current) return;
    const waiting = hatch(frame.current.u, 0);
    flock.current = waiting;
    return () => {
      flock.current = null;
      waiting.cancel();
    };
  }, [last, reduce]);

  const api = useMemo<StageApi>(
    () => ({
      draw: (fn) => {
        draws.current.add(fn);
        if (frame.current?.scenes.length) fn(frame.current);
        return () => draws.current.delete(fn);
      },
      goTo: (index) => {
        if (index === 0 && flock.current && frame.current) {
          migrate(flock.current, frame.current.u, () => scrollTo(0, { immediate: true }));
          return;
        }
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const top = (landing(index) / TOTAL) * max;
        const far = Math.abs(top - window.scrollY) / window.innerHeight;
        scrollTo(top, { duration: Math.min(3.2, 1.1 + far * 0.28) });
      },
    }),
    [scrollTo],
  );

  return (
    <StageContext.Provider value={api}>
      <ActiveContext.Provider value={active}>
        <div ref={root} className="stage" data-tone="paper" data-ready={ready} inert={!ready}>
          <i ref={unit} className="probe probe-unit" />
          <i ref={slot} className="probe probe-slot" />
          <i ref={bore} className="probe probe-bore" />
          <i ref={hub} className="probe probe-hub" />
          <i ref={watch} className="probe probe-watch" />
          <main>{children}</main>
          {overlay}
        </div>
        <Loader onOpen={open} />
      </ActiveContext.Provider>
    </StageContext.Provider>
  );
}
