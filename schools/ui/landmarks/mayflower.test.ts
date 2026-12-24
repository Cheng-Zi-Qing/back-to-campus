import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildMayflower } from "./mayflower";
import { MAYFLOWER_ID, MAYFLOWER_SITE, mayflowerWalls } from "./mayflowerPlan";

const map = JSON.parse(rawMap) as MapSummary;
const isWalled = (x: number, z: number): boolean => mayflowerWalls.some((wall) => isInsideRing(wall, x, z));

describe("Mayflower Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === MAYFLOWER_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildMayflower().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("stands where the map has it and leaves the walk to the entrance open", () => {
    const { x, z } = MAYFLOWER_SITE.spotAt({ x: 8, z: -60 });
    const ring = map.buildings.find(({ id }) => id === MAYFLOWER_ID)?.ring ?? [];
    expect(isInsideRing(ring, x, z)).toBe(true);
    expect(isWalled(x, z)).toBe(true);
    const walk = MAYFLOWER_SITE.spotAt({ x: -6, z: -95 });
    expect(isWalled(walk.x, walk.z)).toBe(false);
  });

  it("is as high as the scan found it", () => {
    const roof = buildMayflower().get("roof");
    roof?.computeBoundingBox();
    expect(roof?.boundingBox?.max.y).toBeCloseTo(15.55, 1);
  });
});
