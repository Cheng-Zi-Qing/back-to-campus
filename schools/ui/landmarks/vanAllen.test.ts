import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildVanAllen, VAN_ALLEN_ID, vanAllenPlants, vanAllenWalls } from "./vanAllen";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === VAN_ALLEN_ID);
const parts = buildVanAllen();
const isWalled = (x: number, z: number): boolean => vanAllenWalls.some((ring) => isInsideRing(ring, x, z));
const highestNear = (x: number, z: number, reach: number): number =>
  Math.max(...[...parts.values()].flatMap((geometry) => {
    const position = geometry.getAttribute("position");
    return Array.from({ length: position.count }, (_, index) => index).filter((index) => Math.abs(position.getX(index) - x) < reach && Math.abs(position.getZ(index) - z) < reach).map((index) => position.getY(index));
  }));

describe("Van Allen Hall", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker nearly everywhere inside the outline of the map", () => {
    const ring = hall?.ring ?? [];
    const spots = Array.from({ length: 60 * 50 }, (_, index) => [275 + (index % 60) * 1.5, -113 + Math.floor(index / 60) * 1.4] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    const isUnderPorch = (z: number): boolean => z > -61.6;
    const solid = spots.filter(([x, z]) => !(x > 330 && isUnderPorch(z)));
    expect(solid.length).toBeGreaterThan(500);
    expect(solid.filter(([x, z]) => !isWalled(x, z)).length / solid.length).toBeLessThan(0.04);
  });

  it("lets a walker stand under the porch of the lecture hall and at the west doors", () => {
    expect(isWalled(348, -48)).toBe(false);
    expect(isWalled(272, -100)).toBe(false);
  });

  it("carries the domes as high as the scan shows them", () => {
    expect(highestNear(336.9, -96, 1)).toBeCloseTo(29.6, 0);
    expect(highestNear(329.2, -94, 1)).toBeCloseTo(27.2, 0);
  });

  it("keeps the shrubs outside the walls", () => {
    for (const { x, z } of vanAllenPlants) expect(isWalled(x, z)).toBe(false);
  });
});
