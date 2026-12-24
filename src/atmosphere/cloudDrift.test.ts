import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { roamingDrift, tetheredDrift } from "./cloudDrift";

const seconds = fc.double({ min: 0, max: 36_000, noNaN: true });
const TETHER_TURNS = 10 / 360;

describe("clouds in the wind", () => {
  it("start where the picture has them and visibly move within ten seconds", () => {
    for (const drift of [roamingDrift, tetheredDrift]) {
      expect(drift(0)).toBe(0);
      expect(Math.abs(drift(10)) * 360).toBeGreaterThan(1);
    }
  });

  it("stay near the photographed sun when the sun is part of the picture", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(Math.abs(tetheredDrift(at))).toBeLessThanOrEqual(TETHER_TURNS + 1e-9);
    }));
  });

  it("never jump from one frame to the next", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      for (const drift of [roamingDrift, tetheredDrift]) expect(Math.abs(drift(at + 1 / 60) - drift(at)) * 360).toBeLessThan(0.01);
    }));
  });
});
