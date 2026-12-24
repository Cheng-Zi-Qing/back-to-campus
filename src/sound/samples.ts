import type { Random } from "../random";

type Recording = Readonly<{ rate: number; seconds: number }>;

const SEAM_SECONDS = 1;
const SOFT_ABOVE_HERTZ = 480;
const WIND_PEAK = 0.8;

export function windSamples({ rate, seconds }: Recording, random: Random): Float32Array<ArrayBuffer> {
  const length = Math.round(rate * seconds);
  const seam = Math.round(rate * SEAM_SECONDS);
  const raw = new Float32Array(length + seam);
  const smoothing = 1 - Math.exp((-2 * Math.PI * SOFT_ABOVE_HERTZ) / rate);
  let [first, second] = [0, 0];
  for (let index = 0; index < raw.length; index++) {
    first += (random() * 2 - 1 - first) * smoothing;
    second += (first - second) * smoothing;
    raw[index] = second;
  }
  const looped = Float32Array.from({ length }, (_, index) => {
    if (index >= seam) return raw[index] ?? 0;
    const share = index / seam;
    return (raw[index] ?? 0) * Math.sqrt(share) + (raw[length + index] ?? 0) * Math.sqrt(1 - share);
  });
  const loudest = looped.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  return looped.map((sample) => (sample / loudest) * WIND_PEAK);
}
