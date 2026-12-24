import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { OBERMANN_ID, buildObermann, obermannWalls } from "./obermann";

const map = JSON.parse(rawMap) as MapSummary;

describe("Obermann Center", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === OBERMANN_ID)?.isLandmark).toBe(true);
  });

  it("has sound geometry and a ridge where the laser found it", () => {
    const parts = buildObermann();
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const roof = parts.get("woodShingle");
    roof?.computeBoundingBox();
    expect(roof?.boundingBox?.max.y).toBeCloseTo(19.4, 1);
  });

  it("blocks the house but not the garden in front of the door", () => {
    const isBlocked = (x: number, z: number): boolean => obermannWalls.some((wall) => isInsideRing(wall, x, z));
    expect([isBlocked(191, -718), isBlocked(184, -716), isBlocked(185.5, -726)]).toEqual([true, true, false]);
  });
});
