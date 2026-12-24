import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createHeightGrid } from "./heightGrid";

const area = { west: -2, east: 2, north: -1, south: 2 };
const centimeters = Int16Array.from({ length: 12 }, (_, index) => (index % 4) * 100 + Math.floor(index / 4) * 10);

describe("createHeightGrid", () => {
  const grid = createHeightGrid(area, centimeters);

  it("returns the measured height at a cell centre", () => {
    expect(grid.heightAt(-1.5, -0.5)).toBeCloseTo(0);
    expect(grid.heightAt(1.5, 1.5)).toBeCloseTo(3.2);
  });

  it("blends between neighbouring cells", () => {
    expect(grid.heightAt(-1, -0.5)).toBeCloseTo(0.5);
  });

  it("never leaves the measured range, even outside the area", async () => {
    await fc.assert(
      fc.property(fc.double({ min: -50, max: 50, noNaN: true }), fc.double({ min: -50, max: 50, noNaN: true }), (x, z) => {
        const height = grid.heightAt(x, z);
        expect(height).toBeGreaterThanOrEqual(0);
        expect(height).toBeLessThanOrEqual(3.2 + 1e-9);
      }),
    );
  });

  it("rejects a file whose size does not match the area", () => {
    expect(() => createHeightGrid(area, new Int16Array(5))).toThrow();
  });
});
