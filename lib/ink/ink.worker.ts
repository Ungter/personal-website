import { type Fit, load, type Plate, render } from "./render";

const plates = new Map<string, Promise<Plate>>();

self.onmessage = async ({ data }: MessageEvent<{ id: number; url: string; width: number; height: number; fit: Fit }>) => {
  const { id, url, width, height, fit } = data;
  try {
    let plate = plates.get(url);
    if (!plate) plates.set(url, (plate = load(url)));
    const bitmap = render(await plate, width, height, fit).transferToImageBitmap();
    self.postMessage({ id, bitmap }, { transfer: [bitmap] });
  } catch (error) {
    plates.delete(url);
    self.postMessage({ id, error: String(error) });
  }
};
