import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { MEDICAL_EDUCATION_ID, buildMedicalEducation, medicalEducationWalls } from "./medicalEducation";
import { WEDGES, prowRoofAt } from "./medicalEducationPlan";

const map = JSON.parse(rawMap) as MapSummary;
const isBlocked = (x: number, z: number): boolean => medicalEducationWalls.some((wall) => isInsideRing(wall, x, z));

describe("Medical Education Research Facility", () => {
  it("is marked as a crafted building on the map", () => {
    expect(map.buildings.find(({ id }) => id === MEDICAL_EDUCATION_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates and tops out where the laser says", () => {
    const tops = [...buildMedicalEducation().values()].map((geometry) => {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? 0;
    });
    expect(Math.max(...tops)).toBeCloseTo(31.4, 1);
  });

  it("tilts its roofs as the laser measured them", () => {
    expect(prowRoofAt({ x: -752, z: -132 })).toBeCloseTo(28.3, 0);
    expect(WEDGES[0]?.heightAt({ x: -757, z: -110 })).toBeCloseTo(18, 0);
    expect(WEDGES[1]?.heightAt({ x: -735, z: -118 })).toBeCloseTo(16.3, 0);
  });

  it.each([["the stone wing", -757, -170], ["the pointed tower", -755, -125], ["the west fan", -757, -109], ["the east fan", -736, -117], ["the link to Carver", -735, -198]] as const)("blocks a walker inside %s", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(true);
  });

  it.each([["the main doors", -773.5, -120], ["under the curved front", -775.5, -130], ["the courtyard", -734, -160], ["the south plaza", -745, -98]] as const)("leaves %s open", (_, x, z) => {
    expect(isBlocked(x, z)).toBe(false);
  });
});
