import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { placeSigns } from "../../../src/world/signs/placeSigns";
import { CARVER_RESEARCH_ID, carverResearchWalls, buildCarverResearch } from "./carverResearch";
import { SITE } from "./carverResearchPlan";

const map = JSON.parse(rawMap) as MapSummary;
const parts = buildCarverResearch();
const isBlocked = (x: number, z: number): boolean => {
  const spot = SITE.spotAt({ x, z });
  return carverResearchWalls.some((wall) => isInsideRing(wall, spot.x, spot.z));
};

describe("Carver Biomedical Research Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(map.buildings.find(({ id }) => id === CARVER_RESEARCH_ID)?.isLandmark).toBe(true);
  });

  it("has a sign with its name, clear of the walls", () => {
    const sign = placeSigns(map, () => 0).find(({ title }) => title === "Carver Biomedical Research Building");
    expect(sign).toBeDefined();
    expect(carverResearchWalls.some((wall) => isInsideRing(wall, sign?.x ?? 0, sign?.z ?? 0))).toBe(false);
  });

  it("contains no broken coordinates and tops out where the laser says", () => {
    const tops = [...parts.values()].map((geometry) => {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? 0;
    });
    expect(Math.max(...tops)).toBeCloseTo(36.4, 1);
  });

  it.each([["the stone wings", 0, 0], ["the west wing", -30, -15], ["the glass tower", 40, 0], ["the leaning skirt", 45, -13]] as const)("blocks a walker inside %s", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(true);
  });

  it.each([["the street doors", 41.8, -16.5], ["the east doors", 46.6, -2], ["the courtyard", 0, 20]] as const)("leaves %s open", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(false);
  });
});
