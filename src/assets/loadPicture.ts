import { Texture } from "three";
import { fetchSteadily } from "./fetchSteadily";

const fetched = new Map<string, Promise<ImageBitmap>>();

export async function loadPicture(url: string): Promise<Texture> {
  const texture = new Texture(await bitmapAt(url));
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}

export async function sharpen(texture: Texture, url: string): Promise<void> {
  const bitmap = await bitmapAt(url);
  texture.dispose();
  texture.image = bitmap;
  texture.needsUpdate = true;
}

function bitmapAt(url: string): Promise<ImageBitmap> {
  const known = fetched.get(url);
  if (known !== undefined) return known;
  const bitmap = fetchBitmap(url);
  fetched.set(url, bitmap);
  return bitmap;
}

async function fetchBitmap(url: string): Promise<ImageBitmap> {
  const response = await fetchSteadily(url);
  if (!response.ok) throw new Error(`Picture ${url} failed with status ${response.status}`);
  return createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
}
