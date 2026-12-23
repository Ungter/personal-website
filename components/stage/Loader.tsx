"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { fit, hatch, launch, play } from "@/lib/flock";
import { clamp } from "@/lib/journey";
import { Art, inked, Order, painted } from "./Art";

/** Painted before any scene: first the clock, then the sky behind it. */
const CLOCK = -2;
const SKY = -1;
/** Seconds without a single new plate before the page opens regardless. */
const PATIENCE = 12;
/** Turns of the big gear per hour; the others follow their tooth counts (36, 22, 14). */
const GEARS = [
  ["gear-b", "dial-gear-1", -36 / 22],
  ["gear-a", "dial-gear-2", 1],
  ["gear-c", "dial-gear-3", -36 / 14],
] as const;

/** Lays everything painted under `el` onto the sheet, exactly where it stands. */
function press(ctx: CanvasRenderingContext2D, el: Element) {
  for (const art of el.querySelectorAll<HTMLCanvasElement>(".art")) {
    const box = art.getBoundingClientRect();
    const { rotate, scale } = getComputedStyle(art);
    const k = Number.parseFloat(scale) || 1;
    const [w, h] = [art.offsetWidth * k, art.offsetHeight * k];
    ctx.save();
    ctx.translate(box.left + box.width / 2, box.top + box.height / 2);
    ctx.rotate(((Number.parseFloat(rotate) || 0) * Math.PI) / 180);
    ctx.drawImage(art, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

/**
 * The hour before the page opens. The clock from the Gemma tower runs from
 * eleven to twelve as the plates come in, and on the stroke a flock crosses the
 * screen and carries the night off with it.
 */
export function Loader({ onOpen }: { onOpen: () => void }) {
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLDivElement>(null);
  const well = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLCanvasElement>(null);
  const glass = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion() ?? false;
  const open = useRef(onOpen);
  useEffect(() => {
    open.current = onOpen;
  });

  useEffect(() => {
    const [el, dial] = [root.current, clock.current];
    if (!el || !dial) return;
    const stop = new AbortController();
    const live = () => !stop.signal.aborted;
    const [vw, vh] = [el.clientWidth, el.clientHeight];
    const u = dial.offsetWidth / Number.parseFloat(getComputedStyle(dial).getPropertyValue("--units"));
    const flock = reduce ? null : hatch(u, SKY);

    painted(CLOCK).then(() => el.setAttribute("data-clock", ""));
    painted(SKY).then(() => el.setAttribute("data-sky", ""));
    // what the page needs besides its plates
    let rest = false;
    Promise.all([document.fonts.ready, flock?.ready]).then(() => {
      rest = true;
    });

    const gold = dial.querySelector<HTMLElement>(".loader-share");
    const hands = dial.querySelectorAll<HTMLElement>(".hand");
    const gears = dial.querySelectorAll<HTMLElement>(".loader-gear");
    const setClock = (hour: number) => {
      gold?.style.setProperty("--p", `${(hour * 100).toFixed(2)}%`);
      hands[0].style.rotate = `${((hour - 1) * 30).toFixed(2)}deg`;
      hands[1].style.rotate = `${((hour % 1) * 360).toFixed(2)}deg`;
      if (!reduce) gears.forEach((g, i) => (g.style.rotate = `${(hour * 420 * GEARS[i][2]).toFixed(2)}deg`));
      el.setAttribute("aria-valuenow", String(Math.round(hour * 100)));
    };

    const wind = async () => {
      let [hour, speed, seen, since] = [0, 0, 0, performance.now()];
      await play((dt) => {
        const share = inked();
        if (share !== seen) [seen, since] = [share, performance.now()];
        const late = performance.now() - since > PATIENCE * 1000;
        if (late || (share === 1 && rest)) return true;
        if (!el.hasAttribute("data-clock")) return false;
        // chase the real share, and keep creeping when it pauses
        const want = Math.max((share * 0.94 - hour) * 2.6, (0.97 - hour) * 0.03);
        speed += (want - speed) * (1 - Math.exp(-dt * 4));
        hour += speed * dt;
        setClock(hour);
        return false;
      }, stop.signal);
      // the last minutes: from this speed to a standstill at twelve
      const left = 1 - hour;
      const time = clamp((3 * left) / Math.max(speed, 0.01), 0.45, 0.9);
      let t = 0;
      await play((dt) => {
        t = Math.min(1, t + dt / time);
        const eased = t * t * (3 - 2 * t);
        setClock(t === 1 ? 1 : hour + left * eased + speed * time * t * (1 - t) ** 2);
        return t === 1;
      }, stop.signal);
    };

    const fly = async () => {
      if (!sheet.current || !glass.current || !flock) return;
      const [a, b] = [sheet.current, glass.current].map((c) => fit(c, vw, vh));
      a.fillStyle = getComputedStyle(el).backgroundColor;
      a.fillRect(0, 0, vw, vh);
      const sky = el.querySelector<HTMLCanvasElement>(".loader-sky");
      if (sky) a.drawImage(sky, 0, 0, vw, vh);
      const pit = well.current?.getBoundingClientRect();
      if (pit) {
        a.fillStyle = getComputedStyle(well.current as Element).backgroundColor;
        a.beginPath();
        a.arc(pit.left + pit.width / 2, pit.top + pit.height / 2, pit.width / 2, 0, 7);
        a.fill();
      }
      press(a, dial);
      el.setAttribute("data-flying", "");
      const flight = launch({ sheet: a, glass: b, birds: flock.birds, vw, vh, u });
      open.current();
      let t = 0;
      await play((dt) => {
        t += dt;
        flight.draw(t);
        if (t > flight.bare) el.removeAttribute("data-hold");
        return t >= flight.end;
      }, stop.signal);
    };

    const fade = async () => {
      open.current();
      el.removeAttribute("data-hold");
      await el.animate({ opacity: [1, 0] }, { duration: 400, fill: "forwards" }).finished;
    };

    wind()
      .then(() => (reduce ? fade() : fly()))
      .then(() => live() && setGone(true));
    return () => {
      stop.abort();
      flock?.cancel();
    };
  }, [reduce]);

  if (gone) return null;
  return (
    <div ref={root} className="loader" data-hold="" data-lenis-prevent="" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100}>
      <Order value={SKY}>
        <Art name="sky-night" fit="cover" className="ground loader-sky" />
      </Order>
      <Order value={CLOCK}>
        <div ref={clock} className="loader-clock">
          <div ref={well} className="loader-well" />
          {GEARS.map(([name, place]) => (
            <Art key={name} name={name} className={`loader-gear ${place}`} />
          ))}
          <Art name="dial-track" className="dial-face" />
          {/* one painted quarter of gold, four times round */}
          <div className="dial-face loader-share">
            {[0, 90, 180, 270].map((turn) => (
              <Art key={turn} name="dial-share" className="dial-face" style={{ rotate: `${turn}deg` }} />
            ))}
          </div>
          <Art name="dial" className="dial-face" />
          <Art name="hand-hour" className="hand hand-hour" />
          <Art name="hand-minute" className="hand hand-minute" />
        </div>
      </Order>
      <canvas ref={sheet} className="loader-sheet" />
      <canvas ref={glass} className="loader-sheet" />
    </div>
  );
}
