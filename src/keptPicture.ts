import { Texture } from "three";
import { requirePresent } from "./invariant";

const READ_BACK_ONCE: CanvasRenderingContext2DSettings = { willReadFrequently: true };

export type KeptTexture = Texture;

export const penOf = (canvas: HTMLCanvasElement, what: string): CanvasRenderingContext2D => requirePresent(canvas.getContext("2d", READ_BACK_ONCE), what);

export function keptTexture(canvas: HTMLCanvasElement): KeptTexture {
  const texture = new Texture(penOf(canvas, "finished picture").getImageData(0, 0, canvas.width, canvas.height));
  texture.needsUpdate = true;
  return texture;
}
