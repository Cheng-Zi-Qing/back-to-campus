import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { washBelow, WASH_REACH } from "./downwash";

describe("the wind of the wings on the ground below", () => {
  it("is felt near the ground, wider and weaker the higher one flies, and not at all out of reach", () => {
    const [low, high] = [washBelow({ height: 0.5, power: 1 }), washBelow({ height: 4, power: 1 })];
    expect(low.strength).toBeGreaterThan(high.strength);
    expect(low.radius).toBeLessThan(high.radius);
    expect(washBelow({ height: WASH_REACH, power: 1.5 }).strength).toBe(0);
  });

  it("needs beating wings", () => {
    expect(washBelow({ height: 0.5, power: 0 }).strength).toBe(0);
  });

  it("never grows with height", () => {
    const height = () => fc.double({ min: 0, max: 20, noNaN: true });
    fc.assert(fc.property(height(), height(), (one, other) => washBelow({ height: Math.max(one, other), power: 1 }).strength <= washBelow({ height: Math.min(one, other), power: 1 }).strength + 1e-9));
  });
});
