import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildTrowbridgeFront, TROWBRIDGE_FACE, TROWBRIDGE_ID, TROWBRIDGE_STEPS } from "./trowbridgeHall";

const map = JSON.parse(rawMap) as MapSummary;
const parts = buildTrowbridgeFront();

describe("the east front of Trowbridge Hall", () => {
  it("stands just outside the walls of the ordinary building", () => {
    const building = map.buildings.find(({ id }) => id === TROWBRIDGE_ID);
    const east = Math.max(...(building?.ring ?? []).map(([x]) => x));
    const south = Math.max(...(building?.ring ?? []).map(([, z]) => z));
    expect(building?.isLandmark).toBe(false);
    for (const gap of [TROWBRIDGE_FACE.x - east, TROWBRIDGE_FACE.south - south]) {
      expect(gap).toBeGreaterThan(0.25);
      expect(gap).toBeLessThan(0.7);
    }
  });

  it("has sound geometry up to the roof the laser found", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    parts.get("paleMetal")?.computeBoundingBox();
    expect(parts.get("paleMetal")?.boundingBox?.max.y).toBeCloseTo(14.6, 1);
    expect(parts.get("paleMetal")?.boundingBox?.max.x).toBeCloseTo(-12.2, 0);
  });

  it("widens the steps on the way down", () => {
    const widths = TROWBRIDGE_STEPS.map(({ right, left }) => right - left);
    expect(widths.slice(1).every((width, index) => width > (widths[index] ?? 0))).toBe(true);
  });
});
