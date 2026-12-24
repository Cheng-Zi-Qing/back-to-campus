import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildParklawn, PARKLAWN_ENTRANCES, PARKLAWN_ID, PARKLAWN_WINDOWS } from "./parklawn";

const map = JSON.parse(rawMap) as MapSummary;
const LENGTH = 61.1;

describe("Parklawn Residence Hall", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === PARKLAWN_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates and stops at the ridge the scan found", () => {
    const parts = buildParklawn();
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    const highest = Math.max(...[...parts.values()].map((geometry) => new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never).max.y));
    expect(highest).toBeCloseTo(15.7, 0);
  });

  it.each(["east", "west"] as const)("is the same from both ends on the %s side", (side) => {
    const columns = PARKLAWN_WINDOWS[side].map(({ x }) => x).toSorted((a, b) => a - b);
    columns.forEach((x, index) => expect(x + (columns.at(-1 - index) ?? 0)).toBeCloseTo(LENGTH, 1));
  });

  it("keeps the windows clear of each other and of the stone entrances", () => {
    for (const side of ["east", "west"] as const) {
      const spans = [...PARKLAWN_WINDOWS[side].map(({ x, width }) => [x - width / 2, x + width / 2] as const), ...PARKLAWN_ENTRANCES[side].map((x) => [x - 1, x + 1] as const)].toSorted((a, b) => a[0] - b[0]);
      spans.slice(1).forEach(([left], index) => expect(left).toBeGreaterThan(spans[index]?.[1] ?? 0));
    }
  });
});
