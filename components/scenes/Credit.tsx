"use client";

import { useReducedMotion } from "motion/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Art } from "@/components/stage/Art";
import { play } from "@/lib/flock";
import { load, replay } from "@/lib/ink/render";
import { EDITION, SIZES } from "@/lib/ink/sizes";

const STEPS = [
  ["Model", "Clocks, wheels and trains are built in 3D and lit from 88 directions. Skies and paper begin as fields of colour."],
  ["Grade", "Everything is pulled into one palette: midnight, ultramarine, bone and a little ochre."],
  ["Paint", "A program lays broad strokes along the forms, then finer ones wherever the picture is still off. Each stroke is pressed, dragged and lifted, so it swells and ends in split tails."],
  ["Replay", "Only a line, a width and a colour are kept for each stroke. Your browser paints them again at the size of your screen, as it is doing with these poppies."],
];
/** Seconds the poppies take from bare paper to the last highlight. */
const SITTING = 14;

/** A plate painted in front of the visitor, stroke by stroke in the order it was made. */
function Sitting() {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useReducedMotion() ?? false;
  const [w, h] = SIZES.poppies;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = new AbortController();
    load(`/ink/poppies.ink?v=${EDITION}`).then((plate) => {
      if (stop.signal.aborted) return;
      const k = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(el.offsetWidth * k);
      el.height = Math.round((el.offsetWidth * k * h) / w);
      const paint = replay(plate, el);
      if (reduce) return paint(1);
      let t = 0;
      // a few careful strokes first, then the hand warms up
      play((dt) => {
        t = Math.min(1, t + dt / SITTING);
        paint(t ** 1.4);
        return t === 1;
      }, stop.signal);
    });
    return () => stop.abort();
  }, [reduce, w, h]);

  return <canvas ref={ref} aria-hidden className="making-plate" style={{ aspectRatio: `${w} / ${h}` }} />;
}

export function Credit({ style }: { style?: CSSProperties }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <div className="card card-credit rv rv-up" style={style}>
      <p>
        Credit to Element A's Silver Palace for the theme inspiration.
        <br />
        How the assets were made:
      </p>
      <button
        type="button"
        className="plaque plaque-ink plaque-small"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <Art name="swatch-ink" />
        <Art name="swatch-gold" className="plaque-hot" />
        Details
      </button>
      <dialog
        ref={dialog}
        className="making"
        aria-labelledby="making-title"
        data-lenis-prevent=""
        onClose={() => setOpen(false)}
        // the sheet fills the dialog, so a click on the dialog itself is on the backdrop
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
      >
        <div className="making-sheet">
          <Art name="ground-paper" fit="cover" className="ground" />
          {open && <Sitting />}
          <div className="making-text">
            <h2 id="making-title">How the assets were made</h2>
            <p>Every picture here is painted by code, one brushstroke at a time.</p>
            <ol>
              {STEPS.map(([name, text]) => (
                <li key={name}>
                  <h3>{name}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
            <div className="making-close">
              <button type="button" className="plaque plaque-ink plaque-small" onClick={() => dialog.current?.close()}>
                <Art name="swatch-ink" />
                <Art name="swatch-gold" className="plaque-hot" />
                Close
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  );
}
