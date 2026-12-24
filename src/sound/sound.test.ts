import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { windSamples } from "./samples";

const RATE = 48000;
const loudness = (samples: Float32Array): number => Math.sqrt(samples.reduce((sum, sample) => sum + sample ** 2, 0) / samples.length);

describe("the wind", () => {
  const wind = windSamples({ rate: RATE, seconds: 6 }, createSeededRandom(5));

  it("loops without a click", () => {
    const steps = Array.from(wind.slice(1), (sample, index) => Math.abs(sample - (wind[index] ?? 0)));
    const largest = steps.reduce((most, step) => Math.max(most, step), 0);
    expect(Math.abs((wind[0] ?? 0) - (wind.at(-1) ?? 0))).toBeLessThanOrEqual(largest * 1.5);
  });

  it("is a low murmur without hiss", () => {
    const hiss = Float32Array.from(wind.slice(1), (sample, index) => sample - (wind[index] ?? 0));
    expect(loudness(hiss)).toBeLessThan(loudness(wind) * 0.1);
  });
});
