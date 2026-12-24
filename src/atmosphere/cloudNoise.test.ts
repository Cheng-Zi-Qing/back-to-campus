import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../random";
import { cloudNoiseTexels } from "./cloudNoise";

describe("cloudNoiseTexels", () => {
  const size = 16;
  const texels = cloudNoiseTexels(size, createSeededRandom(1));
  const channel = (offset: number): number[] => Array.from({ length: size ** 3 }, (_, index) => texels[index * 2 + offset] ?? 0);

  it.each([["billows", 0], ["cells", 1]])("fills the range for %s", (_, offset) => {
    const values = channel(offset);
    expect(Math.min(...values)).toBeLessThan(40);
    expect(Math.max(...values)).toBeGreaterThan(215);
  });

  it("wraps around without a seam", () => {
    const billows = channel(0);
    const at = (x: number): number => billows[x + size * 5 + size * size * 5] ?? 0;
    expect(Math.abs(at(0) - at(size - 1))).toBeLessThan(110);
  });
});
