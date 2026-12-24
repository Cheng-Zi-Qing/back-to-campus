import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { ECKSTEIN_IDS, buildEckstein, ecksteinWalls } from "./eckstein";
import { SITE } from "./ecksteinPlan";

const map = JSON.parse(rawMap) as MapSummary;
const isBlocked = (x: number, z: number): boolean => {
  const spot = SITE.spotAt({ x, z });
  return ecksteinWalls.some((wall) => isInsideRing(wall, spot.x, spot.z));
};

describe("Eckstein Medical Research Building", () => {
  it("is marked as crafted together with its arcade", () => {
    expect(ECKSTEIN_IDS.map((own) => map.buildings.find(({ id }) => id === own)?.isLandmark)).toEqual([true, true]);
  });

  it("contains no broken coordinates and tops out where the laser says", () => {
    const tops = [...buildEckstein().values()].map((geometry) => {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? 0;
    });
    expect(Math.max(...tops)).toBeCloseTo(38.7, 1);
  });

  it.each([["the main block", 0, -5], ["the west wing", -35, -4], ["the east wing", 39, -4], ["the glass corner", -22, -9]] as const)("blocks a walker inside %s", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(true);
  });

  it.each([["the arcade", 0, -23], ["the west pavilion", -24, -25], ["the east pavilion", 28, -25], ["the inner court", 2, 11]] as const)("leaves %s open", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(false);
  });
});
