import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildCurrier, currierWalls } from "./currier";
import { CURRIER_ID, PAVILION_SITE, RIDGE } from "./currierPlan";

const map = JSON.parse(rawMap) as MapSummary;

describe("Currier Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === CURRIER_ID)?.isLandmark).toBe(true);
  });

  it("has sound geometry and wings as high as the laser found them", () => {
    const [wings, ...corners] = buildCurrier();
    for (const parts of [wings, ...corners]) for (const geometry of parts?.values() ?? []) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const roof = wings?.get("greenShingle");
    roof?.computeBoundingBox();
    expect(roof?.boundingBox?.max.y).toBeCloseTo(RIDGE);
  });

  it("turns its entrance to the street corner in the south-east", () => {
    const [door, street] = [PAVILION_SITE.spotAt({ x: 0, z: 0 }), PAVILION_SITE.spotAt({ x: 0, z: 10 })];
    expect(street.x).toBeGreaterThan(door.x + 5);
    expect(street.z).toBeGreaterThan(door.z + 5);
  });

  it("blocks all three wings and leaves the courtyard and the steps open", () => {
    const isBlocked = (x: number, z: number): boolean => currierWalls.some((wall) => isInsideRing(wall, x, z));
    expect([isBlocked(60, -525), isBlocked(60, -600), isBlocked(106, -560), isBlocked(108, -525)]).toEqual([true, true, true, true]);
    expect([isBlocked(50, -560), isBlocked(115, -517)]).toEqual([false, false]);
  });
});
