import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildIndoorTrack, INDOOR_TRACK_ID, INDOOR_TRACK_SIGN, indoorTrackWalls } from "./indoorTrack";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === INDOOR_TRACK_ID);

describe("Hawkeye Indoor Track Facility", () => {
  it("is marked as a crafted building on the map", () => {
    expect(hall?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildIndoorTrack().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("covers the outline that the map gives", () => {
    const ring = hall?.ring ?? [];
    const [x, z] = [0, 1].map((axis) => ring.reduce((sum, corner) => sum + (corner[axis] ?? 0), 0) / ring.length);
    expect(indoorTrackWalls.some((wall) => isInsideRing(wall, x ?? 0, z ?? 0))).toBe(true);
    for (const corner of indoorTrackWalls[0] ?? []) expect(Math.min(...ring.map(([cornerX, cornerZ]) => Math.hypot(cornerX - corner[0], cornerZ - corner[1])))).toBeLessThan(1);
  });

  it("shows the gold screen and the name on the south side only", () => {
    const gold = buildIndoorTrack().get("goldPanel")?.getAttribute("position");
    const south = Array.from({ length: gold?.count ?? 0 }, (_, vertex) => gold?.getZ(vertex) ?? 0);
    expect(south.length).toBeGreaterThan(1000);
    expect(Math.min(...south)).toBeGreaterThan(215);
    expect(INDOOR_TRACK_SIGN.elements[14]).toBeGreaterThan(215);
  });
});
