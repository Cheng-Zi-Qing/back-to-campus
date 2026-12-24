import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { ARCADE_ID, COPPER_BRIDGE_ID, buildMedicalWalks, medicalWalkWalls } from "./medicalEducationWalks";

const map = JSON.parse(rawMap) as MapSummary;
const isBlocked = (x: number, z: number): boolean => medicalWalkWalls.some((wall) => isInsideRing(wall, x, z));

describe("the walks of the medical campus", () => {
  it("are marked as crafted on the map", () => {
    expect([ARCADE_ID, COPPER_BRIDGE_ID].map((walk) => map.buildings.find(({ id }) => id === walk)?.isLandmark)).toEqual([true, true]);
  });

  it("reach the heights the laser measured", () => {
    const tops = buildMedicalWalks().map((parts) => Math.max(...[...parts.values()].map((geometry) => {
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? NaN;
    })));
    expect(tops[0]).toBeCloseTo(16.5, 1);
    expect(tops[1]).toBeCloseTo(15.8, 1);
  });

  it("let a walker pass through the arcade and under the bridge", () => {
    const throughPortal = [-2, 0, 1.5, 3, 5].map((across) => ({ x: -742 + 39 * 0.9892 - across * 0.1465, z: -135.5 + 39 * 0.1465 + across * 0.9892 }));
    expect(throughPortal.filter(({ x, z }) => isBlocked(x, z))).toEqual([]);
    expect(isBlocked(-762, -80)).toBe(false);
    expect(isBlocked(-760.9, -90.5)).toBe(true);
  });
});
