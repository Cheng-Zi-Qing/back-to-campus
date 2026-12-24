import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { recipeFor } from "./recipe";
import { planHillsideWall, planWall } from "./wallPlan";
import type { WallSpan } from "./wallPlan";
import type { Building } from "../mapPackage";

const hall: Building = {
  id: 5, name: null, type: "campus", facade: "redBrick", ring: [[0, 0], [30, 0], [30, 20], [0, 20]], ground: 0, eaves: 12, roof: 12,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, isPitched: false, year: null, address: null, isUniversity: false, tiers: [],
};
const recipe = recipeFor(hall);
const wallOn = (groundAt: WallSpan["groundAt"], top = 12): WallSpan => ({ length: 30, bottom: 0, top, isStreet: false, groundAt });
const plan = (wall: WallSpan): ReturnType<typeof planHillsideWall> => planHillsideWall(recipe, wall, createSeededRandom(5));

describe("windows of a wall that runs into a hill", () => {
  it("is the usual wall where the ground is low", () => {
    const wall = wallOn(() => 0);
    expect(plan(wall)).toEqual(planWall(recipe, wall, createSeededRandom(5)));
  });

  it("shortens the lowest windows instead of leaving the wall blank", () => {
    const [lowest] = plan(wallOn(() => 1.4));
    expect(lowest?.openings.length).toBeGreaterThan(3);
    expect(lowest?.bottom).toBeCloseTo(1.7);
  });

  it("keeps every window above the ground and inside its row, however the hill runs", async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 0.3, noNaN: true }), fc.double({ min: 0, max: 9, noNaN: true }), fc.double({ min: 3, max: 30, noNaN: true }), (slope, start, top) => {
      const wall = wallOn((along) => start + along * slope, top);
      const rows = plan(wall);
      rows.forEach((row, index) => {
        expect(row.bottom).toBeGreaterThanOrEqual(rows[index - 1]?.top ?? 0);
        expect(row.top).toBeLessThanOrEqual(top);
        for (const { right, raised } of row.openings) {
          const [low, high] = [raised?.base ?? row.bottom, raised?.ceiling ?? row.top];
          expect(low).toBeGreaterThan(wall.groundAt(right));
          expect(low).toBeGreaterThanOrEqual(row.bottom);
          expect(high).toBeLessThanOrEqual(row.top);
          expect(high).toBeGreaterThan(low);
        }
      });
    }));
  });
});
