import type { Direction } from "./sunDirection";

type Panorama = Readonly<{ data: ArrayLike<number>; width: number; height: number }>;
const CHANNELS = 4;

export function brightestDirection({ data, width, height }: Panorama): Direction {
  let brightest = 0;
  let brightestLight = -1;
  for (let pixel = 0; pixel < width * height; pixel++) {
    const at = pixel * CHANNELS;
    const light = (data[at] ?? 0) + (data[at + 1] ?? 0) + (data[at + 2] ?? 0);
    if (light > brightestLight) {
      brightestLight = light;
      brightest = pixel;
    }
  }
  const u = ((brightest % width) + 0.5) / width;
  const v = 1 - (Math.floor(brightest / width) + 0.5) / height;
  const azimuth = (u - 0.5) * Math.PI * 2;
  const elevation = (v - 0.5) * Math.PI;
  return { x: Math.cos(azimuth) * Math.cos(elevation), y: Math.sin(elevation), z: Math.sin(azimuth) * Math.cos(elevation) };
}
