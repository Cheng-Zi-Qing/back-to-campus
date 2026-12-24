import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { driftOnArrival, passingClouds, roamingDrift } from "./cloudDrift";

const seconds = fc.double({ min: 0, max: 36_000, noNaN: true });
const TETHER_TURNS = 10 / 360;

describe("clouds in the wind", () => {
  it("start where the picture has them and visibly move within ten seconds", () => {
    for (const drift of [roamingDrift, (at: number) => passingClouds(at).drift]) {
      expect(drift(0)).toBeCloseTo(0, 9);
      expect(Math.abs(drift(10)) * 360).toBeGreaterThan(1);
    }
  });

  it("stay near the photographed sun when the sun is part of the picture", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      const { drift, before, beforeShare } = passingClouds(at);
      expect(Math.abs(drift)).toBeLessThanOrEqual(TETHER_TURNS + 1e-9);
      if (beforeShare > 0) expect(Math.abs(before)).toBeLessThanOrEqual(TETHER_TURNS + 1e-9);
    }));
  });

  it("never jump from one frame to the next", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(Math.abs(roamingDrift(at + 1 / 60) - roamingDrift(at)) * 360).toBeLessThan(0.01);
      const [now, next] = [passingClouds(at), passingClouds(at + 1 / 60)];
      const isReplaced = next.drift < now.drift;
      const [followed, share] = isReplaced ? [next.before, next.beforeShare] : [next.drift, 1 - next.beforeShare];
      expect((followed - now.drift) * 360).toBeGreaterThan(0);
      expect((followed - now.drift) * 360).toBeLessThan(0.01);
      expect(Math.abs(share - (1 - now.beforeShare))).toBeLessThan(0.01);
    }));
  });

  it("shows other clouds on each visit, and the same ones for the same visit", () => {
    const visits = Array.from({ length: 50 }, (_, visit) => driftOnArrival(1_766_000_000_000 + visit));
    expect(visits.every((share) => share >= 0 && share < 1)).toBe(true);
    expect(new Set(visits.map((share) => Math.floor(share * 10))).size).toBe(10);
    expect(driftOnArrival(42)).toBe(driftOnArrival(42));
  });
});
