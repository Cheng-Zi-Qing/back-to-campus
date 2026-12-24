import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { distanceToPath, distanceToRing, distanceToSegment, nearestOnSegment } from "./segments";

const spot = fc.tuple(fc.integer({ min: -500, max: 500 }), fc.integer({ min: -500, max: 500 }));

describe("the nearest point on a segment", () => {
  it("is the foot of the perpendicular, or the closer end", () => {
    expect(nearestOnSegment([0, 0], [10, 0], [4, 3])).toEqual({ share: 0.4, x: 4, z: 0, distance: 3 });
    expect(distanceToSegment([0, 0], [10, 0], [13, 4])).toBe(5);
    expect(distanceToSegment([2, 2], [2, 2], [5, 6])).toBe(5);
  });

  it("is never farther than either end, and does not depend on the direction", async () => {
    await fc.assert(fc.asyncProperty(spot, spot, spot, async (from, to, at) => {
      const distance = distanceToSegment(from, to, at);
      expect(distance).toBeLessThanOrEqual(Math.min(Math.hypot(at[0] - from[0], at[1] - from[1]), Math.hypot(at[0] - to[0], at[1] - to[1])) + 1e-9);
      expect(distance).toBeCloseTo(distanceToSegment(to, from, at));
    }));
  });
});

describe("the distance to a line of points", () => {
  const corners = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;

  it("counts the closing side of a ring but not of a path", () => {
    expect(distanceToRing(corners, [-2, 5])).toBe(2);
    expect(distanceToPath(corners, [-2, 5])).toBeCloseTo(Math.hypot(2, 5));
  });
});
