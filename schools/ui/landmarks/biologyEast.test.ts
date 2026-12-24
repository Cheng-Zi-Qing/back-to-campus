import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { BIOLOGY_EAST_ID, biologyEastWalls, buildBiologyEast } from "./biologyEast";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === BIOLOGY_EAST_ID);
const parts = buildBiologyEast();
const isWalled = (x: number, z: number): boolean => biologyEastWalls.some((ring) => isInsideRing(ring, x, z));

describe("Biology Building East", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker nearly everywhere inside the outline of the map, except under the canopy", () => {
    const ring = hall?.ring ?? [];
    const spots = Array.from({ length: 60 * 50 }, (_, index) => [267.2 + (index % 60) * 0.95, -66 + Math.floor(index / 60)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    const isUnderCanopy = ([x, z]: readonly [number, number]): boolean => x < 288 && z > -30;
    const solid = spots.filter((spot) => !isUnderCanopy(spot));
    expect(solid.length).toBeGreaterThan(500);
    expect(solid.filter(([x, z]) => !isWalled(x, z)).length / solid.length).toBeLessThan(0.05);
  });

  it("lets a walker reach the doors under the canopy", () => {
    expect(isWalled(275, -20.5)).toBe(false);
    expect(isWalled(268.5, -26)).toBe(false);
  });
});
