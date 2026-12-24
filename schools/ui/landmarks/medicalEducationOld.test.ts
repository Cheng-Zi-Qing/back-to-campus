import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { OLD_MEDICAL_EDUCATION_ID, buildOldMedicalEducation, oldMedicalEducationWalls } from "./medicalEducationOld";
import { SITE } from "./medicalEducationOldPlan";

const map = JSON.parse(rawMap) as MapSummary;
const isBlocked = (x: number, z: number): boolean => {
  const spot = SITE.spotAt({ x, z });
  return oldMedicalEducationWalls.some((wall) => isInsideRing(wall, spot.x, spot.z));
};

describe("Medical Education Building", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === OLD_MEDICAL_EDUCATION_ID)?.isLandmark).toBe(true);
  });

  it("has sound geometry and slate up to the ridge the laser measured", () => {
    const parts = buildOldMedicalEducation();
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const slate = parts.get("slateRoof");
    slate?.computeBoundingBox();
    expect(slate?.boundingBox?.max.y).toBeCloseTo(20.3, 1);
  });

  it.each([["the main house", 0, -4], ["the west wing", -26, 0], ["the east arm", 45, -23], ["the corner house", -30, -58]] as const)("blocks a walker inside %s", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(true);
  });

  it.each([["the front lawn", 0, 5], ["the west court", -14, 0], ["the east court", 14, 2], ["the inner yard", 12, -25]] as const)("leaves %s open", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(false);
  });
});
