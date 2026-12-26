import { describe, expect, it } from "vitest";
import { sunDirection } from "../sunset/sunDirection";
import { createHeightGrid } from "./heightGrid";
import type { Building, MapSummary } from "./mapPackage";
import { measureSkyline, sunReach } from "./sunOnWater";

const area = { west: -200, east: 200, north: -100, south: 100 };
const flat = createHeightGrid(area, new Int16Array(400 * 200));
const LOW_WEST = sunDirection({ azimuthDegrees: 270, elevationDegrees: 5 });
const tree = { x: -100, z: 0, height: 10, crownRadius: 6, species: "oak" } as unknown as MapSummary["trees"][number];
const hall = { ring: [[-20, -20], [20, -20], [20, 20], [-20, 20]], eaves: 10 } as unknown as Building;
const reachOver = (things: Partial<Pick<MapSummary, "buildings" | "trees">>, sun = LOW_WEST) => {
  const skyline = measureSkyline({ buildings: [], trees: [], ...things }, flat);
  const reach = sunReach(skyline, sun, 0.8);
  return (x: number, z: number): number => reach[Math.floor((z - area.north) / 2) * skyline.columns + Math.floor((x - area.west) / 2)] ?? -1;
};

describe("sun on the water", () => {
  it("shines on open water", () => {
    expect(reachOver({})(0, 0)).toBe(255);
  });

  it("is kept away behind a tree, as far as its shadow is long", () => {
    const at = reachOver({ trees: [tree] });
    expect([at(-120, 0), at(-60, 0), at(-60, 30), at(60, 0)]).toEqual([255, 0, 255, 255]);
  });

  it("is kept away behind a building, on the side turned from the sun", () => {
    const fromTheSouth = reachOver({ buildings: [hall] }, sunDirection({ azimuthDegrees: 180, elevationDegrees: 20 }));
    expect([fromTheSouth(0, -30), fromTheSouth(0, 30), fromTheSouth(0, -70)]).toEqual([0, 255, 255]);
  });

  it("follows a sun that stands between two directions", () => {
    const at = reachOver({ buildings: [hall] }, sunDirection({ azimuthDegrees: 225, elevationDegrees: 5 }));
    expect([at(50, -50), at(50, 50), at(-50, -50)]).toEqual([0, 255, 255]);
  });
});
