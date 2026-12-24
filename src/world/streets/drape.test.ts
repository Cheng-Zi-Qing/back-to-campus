import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { drapedHeight } from "./drape";

const area = { west: -40, east: 40, north: -40, south: 40 };
const inside = fc.double({ min: -35, max: 35, noNaN: true });

describe("drapedHeight", () => {
  it("matches the ground exactly on an even slope", async () => {
    const slope = (x: number, z: number): number => 3 + x * 0.2 - z * 0.1;
    await fc.assert(fc.property(inside, inside, (x, z) => {
      expect(drapedHeight({ area, heightAt: slope })(x, z)).toBeCloseTo(slope(x, z), 6);
    }));
  });

  it("lies on the flat triangles that are drawn, not on the finer survey between them", () => {
    const bump = (x: number, z: number): number => (x === 1 && z === 0 ? 5 : 0);
    expect(drapedHeight({ area, heightAt: bump })(1, 0)).toBe(0);
  });
});
