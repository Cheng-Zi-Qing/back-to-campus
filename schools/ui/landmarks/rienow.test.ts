import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildRienow, RIENOW_ID, RIENOW_STRIPS, rienowDecks, rienowWalls } from "./rienow";

const map = JSON.parse(rawMap) as MapSummary;
const isWalled = (x: number, z: number): boolean => rienowWalls.some((ring) => isInsideRing(ring, x, z));

describe("Rienow Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === RIENOW_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates and stops at the roof box the scan found", () => {
    const parts = buildRienow();
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const highest = Math.max(...[...parts.values()].map((geometry) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never).max.y));
    expect(highest).toBeCloseTo(40.9, 1);
  });

  it("has seven strips on each long side, evenly spaced", () => {
    for (const strips of [RIENOW_STRIPS.north, RIENOW_STRIPS.south]) {
      expect(strips).toHaveLength(7);
      const steps = strips.slice(1).map(({ x }, index) => x - (strips[index]?.x ?? 0));
      for (const step of steps) expect(step).toBeCloseTo(steps[0] ?? 0, 5);
    }
  });

  it("lets one walk up the steps and the ramp to both doors", () => {
    for (const { points } of rienowDecks) for (const { x, z } of points) expect(isWalled(x, z)).toBe(false);
  });
});
