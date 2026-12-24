import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildHansen, HANSEN_ID, HANSEN_LETTERS, hansenPlants, hansenWalls } from "./hansen";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === HANSEN_ID);
const parts = buildHansen();
const isWalled = (x: number, z: number): boolean => hansenWalls.some((ring) => isInsideRing(ring, x, z));

describe("Hansen Football Performance Center", () => {
  it("is marked as a crafted building on the map", () => {
    expect(hall?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker nearly everywhere inside the outline of the map", () => {
    const ring = hall?.ring ?? [];
    const spots = Array.from({ length: 50 * 50 }, (_, index) => [-1656 + (index % 50) * 4, 88 + Math.floor(index / 50) * 4.3] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(300);
    expect(spots.filter(([x, z]) => !isWalled(x, z)).length / spots.length).toBeLessThan(0.03);
  });

  it("leaves the pavement in front of the entrance free under the roof", () => {
    expect(isWalled(-1468.6, 259)).toBe(false);
  });

  it("puts the lettering above the entrance on the east side", () => {
    const [x, y, z] = [12, 13, 14].map((index) => HANSEN_LETTERS.elements[index] ?? 0);
    expect(y).toBeGreaterThan(12.5);
    expect(isWalled((x ?? 0) + 0.5, (z ?? 0) - 0.3)).toBe(false);
  });

  it("carries the brick wing as far south as the scan shows it", () => {
    expect(isWalled(-1474, 255.5)).toBe(true);
  });

  it("keeps the shrubs outside the walls and close to them", () => {
    expect(hansenPlants.length).toBeGreaterThan(50);
    for (const { x, z } of hansenPlants) {
      expect(isWalled(x, z)).toBe(false);
      expect(isWalled(x - 2, z - 4) || isWalled(x - 4, z + 2) || isWalled(x - 4, z - 2)).toBe(true);
    }
  });
});
