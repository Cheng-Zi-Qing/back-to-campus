import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildCambus, CAMBUS_ID, cambusWalls } from "./cambus";

const map = JSON.parse(rawMap) as MapSummary;
const isWalled = (x: number, z: number): boolean => cambusWalls.some((wall) => isInsideRing(wall, x, z));

describe("Cambus Maintenance Facility", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === CAMBUS_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildCambus().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("carries the solar roof from the ridge the scan found down to the street", () => {
    const { min, max } = new Box3().setFromBufferAttribute(buildCambus().get("slatePanel")?.getAttribute("position") as never);
    expect(max.y).toBeCloseTo(-5.4, 0);
    expect(min.y).toBeCloseTo(-8.6, 0);
  });

  it("lets a bus drive in from the street and through the south half", () => {
    for (let x = -147; x > -195; x -= 0.5) expect(isWalled(x, 749), `x ${x}`).toBe(false);
    expect(isWalled(-149.4, 710)).toBe(false);
    expect(isWalled(-150, 720)).toBe(true);
  });
});
