import { describe, expect, it } from "vitest";
import { glareShare, headingToward, hueTurn, isSunBlocked, mirroredPairs, sunsetFaults } from "./sunsetWater.mjs";

const WEST = { azimuthDegrees: 270, elevationDegrees: 3 };
const land = (things) => ({ buildings: [], trees: [], waterLevel: 0, groundAt: () => 0, ...things });
const tree = { x: -100, z: 0, height: 15, crownRadius: 4 };
const hall = { ring: [[-140, -10], [-120, -10], [-120, 10], [-140, 10]], eaves: 12 };
const none = { count: 0, degrees: 0 };

describe("water at sunset", () => {
  it("knows that the sun hides behind a tree, a building or a hill", () => {
    const [here, elsewhere] = [{ x: 0, z: 0 }, { x: 0, z: 40 }];
    expect(isSunBlocked(land({ trees: [tree] }), here, WEST)).toBe(true);
    expect(isSunBlocked(land({ buildings: [hall] }), here, WEST)).toBe(true);
    expect(isSunBlocked(land({ groundAt: (x) => (x < -200 ? 30 : 0) }), here, WEST)).toBe(true);
    expect(isSunBlocked(land({ trees: [tree], buildings: [hall] }), elsewhere, WEST)).toBe(false);
  });

  it("looks west with a quarter turn", () => {
    expect(headingToward(WEST)).toBeCloseTo(Math.PI / 2);
  });

  it("reports white glare only while the sun is hidden", () => {
    const glare = glareShare([[250, 240, 230], [40, 30, 60], [40, 30, 60], [40, 30, 60]]);
    expect(glare).toBe(0.25);
    expect(sunsetFaults({ at: "here", isBlocked: true, glare, turn: none }).join()).toMatch("glares white");
    expect(sunsetFaults({ at: "here", isBlocked: false, glare, turn: none })).toEqual([]);
  });

  it("compares each piece of water with the sky it mirrors", () => {
    const rows = [[1, 0, 0], [2, 0, 0], [3, 0, 0], [4, 0, 0]];
    expect(mirroredPairs(rows.flatMap((row) => [row, row, row, row]), 4)[0]).toEqual({ water: [4, 0, 0], sky: [1, 0, 0] });
  });

  it("reports clouds that are redder in the water than in the sky", () => {
    const pairsOf = (water) => Array.from({ length: 20 }, () => ({ water, sky: [235, 120, 90] }));
    const faultsOf = (water) => sunsetFaults({ at: "here", isBlocked: true, glare: 0, turn: hueTurn(pairsOf(water)) });
    expect(faultsOf([170, 10, 40]).join()).toMatch("another color");
    expect(faultsOf([150, 72, 52])).toEqual([]);
  });
});
