import { Vector3 } from "three";
import type { Camera, WebGLRenderer } from "three";

type Shading = Readonly<{ draw: () => void; camera: Camera; shadeAround: (spot: Vector3) => void }>;

const CHANNELS = 4;
const CLEARLY_DARKER = 14;

export function shareDarker(before: Uint8Array, after: Uint8Array): number {
  const brightness = (picture: Uint8Array, at: number): number => ((picture[at] ?? 0) * 2 + (picture[at + 1] ?? 0) * 5 + (picture[at + 2] ?? 0)) / 8;
  let darker = 0;
  for (let at = 0; at < before.length; at += CHANNELS) if (brightness(before, at) - brightness(after, at) > CLEARLY_DARKER) darker++;
  return (darker * CHANNELS) / before.length;
}

export function lateShadows(renderer: WebGLRenderer, { draw, camera, shadeAround }: Shading, metersAhead: number): number {
  const card = renderer.getContext();
  const pictureShadedAround = (spot: Vector3): Uint8Array => {
    shadeAround(spot);
    draw();
    const picture = new Uint8Array(card.drawingBufferWidth * card.drawingBufferHeight * CHANNELS);
    card.readPixels(0, 0, card.drawingBufferWidth, card.drawingBufferHeight, card.RGBA, card.UNSIGNED_BYTE, picture);
    return picture;
  };
  const ahead = camera.getWorldDirection(new Vector3()).setY(0).normalize();
  const withoutSharp = pictureShadedAround(camera.position.clone().addScaledVector(ahead, -metersAhead));
  const withSharp = pictureShadedAround(camera.position.clone().addScaledVector(ahead, metersAhead));
  shadeAround(camera.position.clone());
  return shareDarker(withoutSharp, withSharp);
}
