import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildVoxman, FIFTH_FLOOR_WINDOWS, FOURTH_FLOOR_WINDOWS, VOXMAN_ID, voxmanWalls } from "./voxman";
import { PANEL_BOTTOMS } from "./voxmanConcertHall";
import { CONCERT_HALL, STUDIOS } from "./voxmanPlan";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const music = buildings.find(({ id }) => id === VOXMAN_ID);
const parts = buildVoxman();

describe("Voxman Music Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(music?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker everywhere inside the outline except under the glass bulge", () => {
    const { ring } = requirePresent(music, "music building");
    const spots = Array.from({ length: 60 * 84 }, (_, index) => [50 + (index % 60), 393 + Math.floor(index / 60)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(3500);
    expect(spots.filter(([x, z]) => !voxmanWalls.some((wall) => isInsideRing(wall, x, z))).length / spots.length).toBeLessThan(0.05);
  });

  it("keeps every studio window on the wall and apart from its neighbours", () => {
    const length = STUDIOS.plot.z[1] - STUDIOS.plot.z[0];
    for (const row of [FIFTH_FLOOR_WINDOWS, FOURTH_FLOOR_WINDOWS]) {
      expect(row.every((distance) => distance > 2 && distance < length - 2)).toBe(true);
      expect(row.slice(1).every((distance, index) => distance - requirePresent(row[index], "window") > 2.45)).toBe(true);
    }
  });

  it("hangs eighteen tilted panels that dip toward the middle of the concert hall", () => {
    expect(PANEL_BOTTOMS).toHaveLength(18);
    expect(PANEL_BOTTOMS.indexOf(Math.min(...PANEL_BOTTOMS) as (typeof PANEL_BOTTOMS)[number])).toBe(9);
    expect(CONCERT_HALL.top).toBeLessThan(STUDIOS.top);
  });
});
