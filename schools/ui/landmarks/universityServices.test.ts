import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildUniversityServices, STONE_WINDOWS, UNIVERSITY_SERVICES_ID, universityServicesPlants, universityServicesWalls } from "./universityServices";

const map = JSON.parse(rawMap) as MapSummary;
const [outline = []] = universityServicesWalls;

describe("University Services Building", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === UNIVERSITY_SERVICES_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates and stops at the curved roof the scan found", () => {
    const parts = buildUniversityServices();
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const highest = Math.max(...[...parts.values()].map((geometry) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never).max.y));
    expect(highest).toBeCloseTo(4.1, 0);
  });

  it.each([[-65.1, 780.5], [-68, 791.5], [-68.9, 805.5], [-67.4, 818.5], [-64.7, 827.5]])("bows out to the west like the scan at (%f, %f)", (x, z) => {
    expect(isInsideRing(outline, x + 0.8, z)).toBe(true);
    expect(isInsideRing(outline, x - 0.8, z)).toBe(false);
  });

  it("steps back for the glass between the two stone walls", () => {
    expect(isInsideRing(outline, -68, 797)).toBe(false);
    expect(isInsideRing(outline, -66, 797)).toBe(true);
  });

  it("keeps the shrubs outside the walls", () => {
    for (const { x, z } of universityServicesPlants) expect(universityServicesWalls.some((ring) => isInsideRing(ring, x, z))).toBe(false);
  });

  it("has four windows in the north stone wall and six in the south one", () => {
    expect(STONE_WINDOWS.map((group) => group.length)).toEqual([4, 6]);
  });
});
