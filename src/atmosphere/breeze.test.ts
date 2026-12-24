import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { breezeAt } from "./breeze";

const seconds = fc.double({ min: 0, max: 36_000, noNaN: true });

describe("the breeze that grass, leaves and sound share", () => {
  it("stays between a lull and a full gust", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(breezeAt(at)).toBeGreaterThanOrEqual(0);
      expect(breezeAt(at)).toBeLessThanOrEqual(1);
    }));
  });

  it("swells slowly, never in a jolt", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(Math.abs(breezeAt(at + 0.5) - breezeAt(at))).toBeLessThan(0.16);
    }));
  });

  it("has both quiet spells and gusts within any two minutes", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (from) => {
      const spell = Array.from({ length: 120 }, (_, index) => breezeAt(from + index));
      expect(Math.min(...spell)).toBeLessThan(0.2);
      expect(Math.max(...spell)).toBeGreaterThan(0.6);
    }));
  });
});
