import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { loopOf } from "./samples";

const SEAM = 4000;

describe("the wind", () => {
  const random = createSeededRandom(5);
  let level = 0;
  const recording = Float32Array.from({ length: 48000 }, () => (level += (random() * 2 - 1 - level) * 0.05));
  const wind = loopOf(recording, SEAM);

  it("loops without a click", () => {
    const steps = Array.from(wind.slice(1), (sample, index) => Math.abs(sample - (wind[index] ?? 0)));
    const largest = steps.reduce((most, step) => Math.max(most, step), 0);
    expect(Math.abs((wind[0] ?? 0) - (wind.at(-1) ?? 0))).toBeLessThanOrEqual(largest * 1.5);
  });

  it("leaves the recording alone away from the seam", () => {
    expect(wind.slice(SEAM)).toEqual(recording.slice(SEAM, wind.length));
  });
});
