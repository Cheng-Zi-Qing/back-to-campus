import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { requirePresent } from "../../../src/invariant";
import { BIOLOGY_BUILDING_ID, biologyBuildingPlants, biologyBuildingWalls, buildBiologyBuilding } from "./biologyBuilding";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const ring = buildings.find(({ id }) => id === BIOLOGY_BUILDING_ID)?.ring ?? [];
const parts = buildBiologyBuilding();
const isWalled = (x: number, z: number): boolean => biologyBuildingWalls.some((wall) => isInsideRing(wall, x, z));

describe("the Biology Building", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker nearly everywhere inside the outline of the map", () => {
    const spots = Array.from({ length: 60 * 100 }, (_, index) => [196 + (index % 60) * 0.8, -114 + Math.floor(index / 60)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(1500);
    expect(spots.filter(([x, z]) => !isWalled(x, z)).length / spots.length).toBeLessThan(0.05);
  });

  it("lets a walker climb to the door on Dubuque Street", () => {
    expect(isWalled(239.5, -55)).toBe(false);
  });

  it("has a door in the middle of the courtyard side, as the picture of 2015 shows", () => {
    const position = requirePresent(parts.get("bronze"), "door frames").getAttribute("position");
    const isDoor = (index: number): boolean => Math.abs(position.getX(index) - 210.75) < 1.2 && Math.abs(position.getZ(index) + 96.7) < 0.5 && position.getY(index) < -1;
    expect(Array.from({ length: position.count }, (_, index) => index).some(isDoor)).toBe(true);
  });

  it("roofs the walk under the glass link, 1.4 m up in the scan", () => {
    const canopy = [...parts.values()].flatMap((geometry) => {
      const position = geometry.getAttribute("position");
      return Array.from({ length: position.count }, (_, index) => [position.getX(index), position.getY(index), position.getZ(index)] as const);
    }).filter(([x, , z]) => x > 224 && x < 224.5 && z > -96.5 && z < -90.3);
    expect(canopy.map(([, y]) => y).some((y) => Math.abs(y - 1.4) < 0.1)).toBe(true);
  });

  it("plants its shrubs in the raised beds, clear of the wall", () => {
    for (const { x, z } of biologyBuildingPlants) {
      expect(isWalled(x, z)).toBe(true);
      expect(x).toBeGreaterThan(238.3);
    }
  });
});
