import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planDormers, slopeToward } from "./dormers";

const rect = { x: 0, z: 0, alongX: 1, alongZ: 0, length: 20, width: 10 };

describe("dormers", () => {
  it("stand on the slope, under the ridge and inside the roof", async () => {
    const look = fc.record({ count: fc.integer({ min: 1, max: 9 }), width: fc.double({ min: 1, max: 4, noNaN: true }), height: fc.double({ min: 0.2, max: 2, noNaN: true }) });
    await fc.assert(fc.property(look, fc.double({ min: 1.5, max: 6, noNaN: true }), (dormers, rise) => {
      for (const { left, right, foot, eave, ridge, back } of planDormers({ rect, eaves: 6, rise, dormers })) {
        expect(left).toBeGreaterThanOrEqual(-10);
        expect(right).toBeLessThanOrEqual(10);
        expect(foot).toBeGreaterThanOrEqual(6);
        expect(eave).toBeGreaterThan(foot);
        expect(ridge).toBeLessThanOrEqual(6 + rise + 1e-9);
        expect(back).toBeGreaterThanOrEqual(-1e-9);
      }
    }));
  });

  it("spreads a row evenly along the roof", () => {
    const middles = planDormers({ rect, eaves: 6, rise: 5, dormers: { count: 4, width: 1.5, height: 1.4 } }).map(({ left, right }) => (left + right) / 2);
    expect(middles).toEqual([-7.5, -2.5, 2.5, 7.5]);
  });

  it("uses the end slope of a hipped roof when the street is at the end", () => {
    expect(slopeToward({ rect, isHipped: true, street: [40, 0] })).toMatchObject({ x: 5, z: 0, length: 10, width: 10 });
    expect(slopeToward({ rect, isHipped: true, street: [0, 40] })).toEqual(rect);
    expect(slopeToward({ rect, isHipped: false, street: [40, 0] })).toEqual(rect);
  });

  it("lowers a wide gable until it fits under the ridge", () => {
    const [gable] = planDormers({ rect, eaves: 6, rise: 3, dormers: { count: 1, width: 3.6, height: 1.5 } });
    expect(gable?.ridge).toBeCloseTo(9, 6);
  });

  it("leaves a row out when it does not fit", () => {
    expect(planDormers({ rect, eaves: 6, rise: 5, dormers: { count: 9, width: 3, height: 1.4 } })).toEqual([]);
    expect(planDormers({ rect, eaves: 6, rise: 0.6, dormers: { count: 2, width: 1.5, height: 1.4 } })).toEqual([]);
  });
});
