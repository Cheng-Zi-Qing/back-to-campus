import type { Rgb } from "./catalog";

const SRGB_KNEE = 0.04045;

export function linearGain(average: Rgb, target: Rgb): Rgb {
  const gain = (channel: 0 | 1 | 2): number => toLinear(target[channel]) / toLinear(average[channel]);
  return [gain(0), gain(1), gain(2)];
}

function toLinear(byte: number): number {
  const value = byte / 255;
  return value <= SRGB_KNEE ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}
