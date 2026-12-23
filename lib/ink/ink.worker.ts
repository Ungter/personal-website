import { type Fit, load, type Plate, render } from "./render";

const plates = new Map<string, Promise<Plate>>();

self.onmessage = async ({ data }: MessageEvent<{ id: number; url: string; width: number; height: number; fit: Fit; copies: number }>) => {
  const { id, url, width, height, fit, copies } = data;
  try {
    let plate = plates.get(url);
    if (!plate) plates.set(url, (plate = load(url)));
    const canvas = render(await plate, width, height, fit);
    const bitmaps = await Promise.all(Array.from({ length: copies - 1 }, () => createImageBitmap(canvas)));
    bitmaps.push(canvas.transferToImageBitmap());
    self.postMessage({ id, bitmaps }, { transfer: bitmaps });
  } catch (error) {
    plates.delete(url);
    self.postMessage({ id, error: String(error) });
  }
};
