import { Texture } from "three";

export async function loadPicture(url: string): Promise<Texture> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Picture ${url} failed with status ${response.status}`);
  const bitmap = await createImageBitmap(await response.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.needsUpdate = true;
  return texture;
}
