import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { BEDELL_ID, BEDELL_RIDGE, bedellWalls, buildBedell } from "./bedell";

const map = JSON.parse(rawMap) as MapSummary;

describe("Bedell Entrepreneurship Learning Laboratory", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === BEDELL_ID)?.isLandmark).toBe(true);
  });

  it("has sound geometry and a ridge where the laser found it", () => {
    const parts = buildBedell();
    for (const part of parts) for (const geometry of part.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const roof = parts[0]?.get("woodShingle");
    roof?.computeBoundingBox();
    expect(roof?.boundingBox?.max.y).toBeCloseTo(BEDELL_RIDGE);
  });

  it("turns its timbered gable to the inner corner in the south-west", () => {
    const timber = buildBedell()[1]?.get("paleMetal");
    timber?.computeBoundingBox();
    const box = timber?.boundingBox;
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo((box?.max.z ?? 0) - (box?.min.z ?? 0), 1);
  });

  it("blocks the house and leaves the parking yard open", () => {
    const isBlocked = (x: number, z: number): boolean => bedellWalls.some((wall) => isInsideRing(wall, x, z));
    expect([isBlocked(160, -457), isBlocked(170, -447), isBlocked(157, -445)]).toEqual([true, true, false]);
  });
});
