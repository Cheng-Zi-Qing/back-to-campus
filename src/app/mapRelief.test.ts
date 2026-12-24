import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { paintRelief } from "./mapRelief";
import { MAP_STYLES } from "./mapStyle";

const drawn = MAP_STYLES.drawn.terrain;
const pixel = (pixels: Uint8ClampedArray, index: number): number[] => [...pixels.slice(index * 4, index * 4 + 4)];
const flat = (meters: number): Int16Array => new Int16Array(16).fill(meters * 100);

describe("the relief under the campus map", () => {
  it("leaves dry land see-through on the plain map and paints only the water", () => {
    const heights = new Int16Array([100, 900, 100, 900]);
    const pixels = paintRelief({ width: 2, centimeters: heights, waterLevel: 5 }, MAP_STYLES.real.terrain);
    expect([0, 1, 2, 3].map((index) => pixel(pixels, index)[3])).toEqual([255, 0, 255, 0]);
  });

  it("draws level ground in one tone", async () => {
    await fc.assert(fc.property(fc.integer({ min: 6, max: 60 }), (meters) => {
      const pixels = paintRelief({ width: 4, centimeters: flat(meters), waterLevel: 5 }, drawn);
      expect(new Set(Array.from({ length: 16 }, (_, index) => pixel(pixels, index).join())).size).toBe(1);
    }));
  });

  it("draws a contour line where the ground passes a contour height, and nowhere else", () => {
    const { contourMeters } = drawn.relief ?? { contourMeters: Number.NaN };
    const step = (low: number, high: number): Int16Array => Int16Array.from({ length: 16 }, (_, index) => (index % 4 < 2 ? low : high) * 100);
    const tones = (heights: Int16Array): Set<string> => {
      const pixels = paintRelief({ width: 4, centimeters: heights, waterLevel: 0 }, drawn);
      return new Set([5, 6].map((index) => pixel(pixels, index).join()));
    };
    expect(tones(step(contourMeters * 4 - 0.1, contourMeters * 4 + 0.1)).size).toBe(2);
    expect(tones(flat(contourMeters * 4 + 0.5)).size).toBe(1);
  });
});
