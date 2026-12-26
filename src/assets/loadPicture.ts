import { Texture } from "three";
import { fetchSteadily } from "./fetchSteadily";
import type { Urgency } from "./fetchSteadily";

const fetched = new Map<string, Promise<ImageBitmap>>();

export async function loadPicture(url: string): Promise<Texture> {
  const texture = new Texture(await bitmapAt(url));
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

const onTheWay = new Set<Promise<void>>();

export function arrivesIn(texture: Texture, contents: Promise<ImageBitmap>): void {
  const arrival = contents.then((bitmap) => {
    texture.dispose();
    texture.image = bitmap;
    texture.needsUpdate = true;
  });
  onTheWay.add(arrival);
  arrival.then(() => onTheWay.delete(arrival), () => undefined);
}

export function pictureSoon(url: string): Texture<ImageBitmap | null> {
  const texture = new Texture<ImageBitmap | null>(null);
  texture.flipY = false;
  arrivesIn(texture, bitmapAt(url));
  return texture;
}

export const picturesArrived = async (): Promise<void> => {
  await Promise.all(onTheWay);
};

export async function sharpen(texture: Texture, url: string): Promise<void> {
  const bitmap = await bitmapAt(url);
  texture.dispose();
  texture.image = bitmap;
  texture.needsUpdate = true;
}

export function expectPictures(urls: readonly string[], urgency: Urgency): void {
  for (const url of urls) bitmapAt(url, urgency).catch(() => undefined);
}

function bitmapAt(url: string, urgency: Urgency = "auto"): Promise<ImageBitmap> {
  const known = fetched.get(url);
  if (known !== undefined) return known;
  const bitmap = fetchBitmap(url, urgency);
  fetched.set(url, bitmap);
  return bitmap;
}

async function fetchBitmap(url: string, urgency: Urgency): Promise<ImageBitmap> {
  const response = await fetchSteadily(url, { urgency });
  if (!response.ok) throw new Error(`Picture ${url} failed with status ${response.status}`);
  return createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
}
