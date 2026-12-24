import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildPharmacy, PHARMACY_ID, pharmacyWalls } from "./pharmacy";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const pharmacy = buildings.find(({ id }) => id === PHARMACY_ID);
const parts = buildPharmacy();

describe("College of Pharmacy Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(pharmacy?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the outline and nowhere far outside it", () => {
    const { ring } = requirePresent(pharmacy, "pharmacy");
    const spots = Array.from({ length: 90 * 90 }, (_, index) => [-787 + (index % 90), 153 + Math.floor(index / 90)] as const);
    const isBlocked = ([x, z]: readonly [number, number]): boolean => pharmacyWalls.some((wall) => isInsideRing(wall, x, z));
    const inside = spots.filter(([x, z]) => isInsideRing(ring, x, z));
    expect(inside.filter(isBlocked).length / inside.length).toBeGreaterThan(0.96);
    expect(spots.filter((spot) => isBlocked(spot) && !isInsideRing(ring, ...spot)).length / inside.length).toBeLessThan(0.06);
  });

  it("rises to the height the laser measured", () => {
    const heights = [...parts.values()].map((geometry) => {
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? 0;
    });
    expect(Math.max(...heights)).toBeCloseTo(42.6, 0);
  });
});
