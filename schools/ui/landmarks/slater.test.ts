import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildSlater, SLATER_ID, slaterDecks, slaterWalls } from "./slater";

const map = JSON.parse(rawMap) as MapSummary;
const isWalled = (x: number, z: number): boolean => slaterWalls.some((ring) => isInsideRing(ring, x, z));

describe("Slater Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === SLATER_ID)?.isLandmark).toBe(true);
  });

  it("stands where the scan found the tower, with the porch to the south", () => {
    const boxes = buildSlater().flatMap((parts) => [...parts.values()].map((geometry) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)));
    const all = boxes.reduce((sum, box) => sum.union(box), new Box3());
    expect(all.isEmpty()).toBe(false);
    expect(all.max.y).toBeCloseTo(40.9, 1);
    expect(isWalled(-770, 346)).toBe(true);
    expect(isWalled(-770, 358)).toBe(true);
    expect(isWalled(-770, 344)).toBe(false);
    expect(isWalled(-712, 350)).toBe(true);
  });

  it("lets one walk up the steps and the ramps to every door", () => {
    for (const { points } of slaterDecks) for (const { x, z } of points) expect(isWalled(x, z)).toBe(false);
  });
});
