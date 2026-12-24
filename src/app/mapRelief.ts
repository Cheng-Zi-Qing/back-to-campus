import type { ReliefStyle, TerrainStyle, Tone } from "./mapStyle";

const CENTIMETERS = 100;
const HIGH_GROUND_METERS = 45;
const DARKEST = 0.62;
const LIGHTEST = 1.4;
const OPAQUE = 255;

type Heights = Readonly<{ width: number; centimeters: Int16Array; waterLevel: number }>;

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

export function paintRelief({ width, centimeters, waterLevel }: Heights, { water, relief }: TerrainStyle): Uint8ClampedArray<ArrayBuffer> {
  const pixels = new Uint8ClampedArray(centimeters.length * 4);
  const put = (index: number, [red, green, blue]: Tone): void => {
    const start = index * 4;
    pixels[start] = red;
    pixels[start + 1] = green;
    pixels[start + 2] = blue;
    pixels[start + 3] = OPAQUE;
  };
  const metersAt = (index: number, otherwise: number): number => (centimeters[index] ?? otherwise * CENTIMETERS) / CENTIMETERS;
  centimeters.forEach((height, index) => {
    const meters = height / CENTIMETERS;
    if (meters < waterLevel) return put(index, water);
    if (relief === null) return;
    const east = (index + 1) % width === 0 ? meters : metersAt(index + 1, meters);
    put(index, landTone({ meters, above: meters - waterLevel, east, south: metersAt(index + width, meters) }, relief));
  });
  return pixels;
}

type Ground = Readonly<{ meters: number; above: number; east: number; south: number }>;

function landTone({ meters, above, east, south }: Ground, { low, high, contour, contourMeters, contourShare, shading }: ReliefStyle): Tone {
  const level = Math.floor(meters / contourMeters);
  const isContour = Math.floor(east / contourMeters) !== level || Math.floor(south / contourMeters) !== level;
  const light = Math.min(LIGHTEST, Math.max(DARKEST, 1 + (east - meters + south - meters) * shading));
  const rise = Math.min(1, above / HIGH_GROUND_METERS);
  const channel = (index: 0 | 1 | 2): number => mix(mix(low[index], high[index], rise) * light, contour[index], isContour ? contourShare : 0);
  return [channel(0), channel(1), channel(2)];
}
