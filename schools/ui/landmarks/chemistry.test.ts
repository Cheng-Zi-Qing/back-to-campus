import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { bayCenters, buildChemistry, CHEMISTRY_ID, chemistryWalls } from "./chemistry";
import { COLUMNS_AT } from "./chemistryPortico";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const chemistry = buildings.find(({ id }) => id === CHEMISTRY_ID);
const parts = buildChemistry();
const stone = requirePresent(parts.get("smoothStone"), "stone").getAttribute("position");

describe("Chemistry Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(chemistry?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the outline and leaves both courtyards open", () => {
    const { ring } = requirePresent(chemistry, "chemistry");
    const isWalled = (x: number, z: number): boolean => chemistryWalls.some((wall) => isInsideRing(wall, x, z));
    const spots = Array.from({ length: 80 * 102 }, (_, index) => [-90 + (index % 80), -370 + Math.floor(index / 80)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(4000);
    expect(spots.filter(([x, z]) => !isWalled(x, z)).length / spots.length).toBeLessThan(0.03);
    expect(isWalled(-42, -355)).toBe(false);
    expect(isWalled(-42, -278)).toBe(false);
  });

  it("has fourteen windows on each half of the front, as in the photograph", () => {
    expect(bayCenters(39.65)).toHaveLength(14);
  });

  it("stands four columns in front of the doors, evenly about the middle", () => {
    expect(COLUMNS_AT).toHaveLength(4);
    expect(COLUMNS_AT.reduce((sum, x) => sum + x, 0)).toBeCloseTo(0);
    const furthest = Array.from({ length: stone.count }, (_, vertex) => vertex).filter((vertex) => stone.getY(vertex) > 9 && stone.getY(vertex) < 11).map((vertex) => stone.getX(vertex));
    expect(Math.max(...furthest)).toBeGreaterThan(-11.1);
  });
});
