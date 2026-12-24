import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { placeSigns } from "../../../src/world/signs/placeSigns";
import { BIOMEDICAL_ID, biomedicalWalls, buildBiomedicalDiscovery } from "./biomedicalDiscovery";
import { SITE } from "./biomedicalPlan";

const map = JSON.parse(rawMap) as MapSummary;
const parts = buildBiomedicalDiscovery();
const isBlocked = (x: number, z: number): boolean => {
  const spot = SITE.spotAt({ x, z });
  return biomedicalWalls.some((wall) => isInsideRing(wall, spot.x, spot.z));
};

describe("Pappajohn Biomedical Discovery Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(map.buildings.find(({ id }) => id === BIOMEDICAL_ID)?.isLandmark).toBe(true);
  });

  it("shows the real name on its sign, clear of the walls", () => {
    const sign = placeSigns(map, () => 0).find(({ title }) => title === "Pappajohn Biomedical Discovery Building");
    expect(sign).toBeDefined();
    expect(biomedicalWalls.some((wall) => isInsideRing(wall, sign?.x ?? 0, sign?.z ?? 0))).toBe(false);
  });

  it("contains no broken coordinates and tops out where the laser says", () => {
    const tops = [...parts.values()].map((geometry) => {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? 0;
    });
    expect(Math.max(...tops)).toBeCloseTo(43, 0);
  });

  it.each([["the stone block", 0, 0], ["the drum", -24, 34], ["the north curve", 8, -36], ["the street podium", 13, 0], ["the entrance pavilion", 5, 35]] as const)("blocks a walker inside %s", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(true);
  });

  it.each([["the street doors", 10.5, 34], ["the west lawn", -26, 0], ["the sidewalk", 18, 0]] as const)("leaves %s open", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(false);
  });
});
