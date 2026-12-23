import type { Fit } from "./render";
import { EDITION, type PlateName } from "./sizes";

type Job = { id: number; order: number; name: PlateName; width: number; height: number; fit: Fit; done: (bitmap: ImageBitmap | null) => void };

let jobs: Job[] = [];
/** What each worker is on. The same plate at the same size is painted once for all who asked. */
const active = new Map<number, Job[]>();
let idle: Worker[] | null = null;
let next = 0;

function pump() {
  if (!idle) {
    const count = Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 2));
    idle = Array.from({ length: count }, () => {
      const worker = new Worker(new URL("./ink.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: number; bitmaps?: ImageBitmap[]; error?: string }>) => {
        if (data.error) console.error(data.error);
        active.get(data.id)?.forEach((job, i) => job.done(data.bitmaps?.[i] ?? null));
        active.delete(data.id);
        idle?.push(worker);
        pump();
      };
      return worker;
    });
  }
  while (idle.length && jobs.length) {
    // nearest scene first, and the big plates of each before the small ones,
    // so no worker is left alone with a sky at the end
    const job = jobs.reduce((a, b) => (b.order < a.order || (b.order === a.order && b.width * b.height > a.width * a.height) ? b : a));
    const same = jobs.filter((j) => j.name === job.name && j.width === job.width && j.height === job.height && j.fit === job.fit);
    jobs = jobs.filter((j) => !same.includes(j));
    active.set(job.id, same);
    const { id, name, width, height, fit } = job;
    idle.pop()?.postMessage({ id, url: new URL(`/ink/${name}.ink?v=${EDITION}`, location.href).href, width, height, fit, copies: same.length });
  }
}

/** Ask for a plate at an exact pixel size. Returns a cancel function. */
export function requestInk(job: Omit<Job, "id">) {
  const full = { ...job, id: next++ };
  jobs.push(full);
  // let every plate mounted in this pass queue up before the first is chosen
  queueMicrotask(pump);
  return () => {
    jobs = jobs.filter((j) => j !== full);
    full.done = (bitmap) => bitmap?.close();
  };
}
