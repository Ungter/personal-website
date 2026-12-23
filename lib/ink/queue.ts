import type { Fit } from "./render";

type Job = { id: number; order: number; url: string; width: number; height: number; fit: Fit; done: (bitmap: ImageBitmap | null) => void };

let jobs: Job[] = [];
const active = new Map<number, Job>();
let idle: Worker[] | null = null;
let next = 0;

function pump() {
  if (!idle) {
    const count = Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
    idle = Array.from({ length: count }, () => {
      const worker = new Worker(new URL("./ink.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: number; bitmap?: ImageBitmap; error?: string }>) => {
        if (data.error) console.error(data.error);
        active.get(data.id)?.done(data.bitmap ?? null);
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
    jobs = jobs.filter((j) => j !== job);
    active.set(job.id, job);
    const { id, url, width, height, fit } = job;
    idle.pop()?.postMessage({ id, url: new URL(url, location.href).href, width, height, fit });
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
