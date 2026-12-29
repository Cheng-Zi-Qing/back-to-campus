import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FARTHEST_REACH, NEAREST_REACH, USUAL_REACH, canZoom, zoomedReach } from "./minimapReach";

describe("how many meters the small map shows", () => {
  it("shows less when zooming in and comes back to the same width when zooming out", () => {
    const nearer = zoomedReach(USUAL_REACH, 1);
    expect(nearer).toBeLessThan(USUAL_REACH);
    expect(zoomedReach(nearer, -1)).toBeCloseTo(USUAL_REACH);
  });

  it("reaches a single building and the whole campus, and never passes those ends", () => {
    fc.assert(fc.property(fc.array(fc.double({ min: -3, max: 3, noNaN: true })), (steps) => {
      const reach = steps.reduce(zoomedReach, USUAL_REACH);
      expect(reach).toBeGreaterThanOrEqual(NEAREST_REACH);
      expect(reach).toBeLessThanOrEqual(FARTHEST_REACH);
    }));
  });

  it("says when a button has nothing left to do", () => {
    expect(canZoom(USUAL_REACH)).toEqual({ isInLeft: true, isOutLeft: true });
    expect(canZoom(NEAREST_REACH)).toEqual({ isInLeft: false, isOutLeft: true });
    expect(canZoom(FARTHEST_REACH)).toEqual({ isInLeft: true, isOutLeft: false });
  });
});
