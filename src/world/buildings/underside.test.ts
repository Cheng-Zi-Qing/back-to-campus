import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../mapPackage";
import { planBuilding } from "./massing";
import { SURFACE_KEYS } from "./meshWriter";
import type { Corners, Writers } from "./meshWriter";
import { undersideTriangles } from "./underside";
import { writeBuilding } from "./writeBuilding";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };

const facingDownArea = ([[ax, , az], [bx, , bz], [cx, , cz]]: Corners): number => ((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / 2;

function downwardAreaAt(building: Building, height: number): number {
  const quads: Corners[] = [];
  const writers = Object.fromEntries(SURFACE_KEYS.map((key) => [key, { quad: (corners: Corners) => quads.push(corners), geometry: () => null }])) as unknown as Writers;
  writeBuilding(writers, planBuilding(building, () => building.ground), { detail: "far", roofAt: () => 0 });
  return quads.filter((corners) => corners.every(([, y]) => Math.abs(y - height) < 1e-6)).reduce((total, corners) => total + Math.max(0, facingDownArea(corners)), 0);
}

describe("the underside of an upper storey", () => {
  it("covers the whole outline and looks down, whichever way the outline runs", async () => {
    const size = fc.double({ min: 2, max: 60, noNaN: true });
    await fc.assert(fc.property(size, size, fc.boolean(), (wide, deep, isReversed) => {
      const corners = [{ x: 0, z: 0 }, { x: wide, z: 0 }, { x: wide, z: deep }, { x: 0, z: deep }];
      const triangles = undersideTriangles(isReversed ? corners.reverse() : corners, 5);
      expect(triangles.every((triangle) => facingDownArea(triangle) > 0)).toBe(true);
      expect(triangles.reduce((total, triangle) => total + facingDownArea(triangle), 0)).toBeCloseTo(wide * deep, 4);
    }));
  });

  it("closes a storey that hangs over the one below", () => {
    const hall: Building = {
      id: 9, name: "Hall", type: "campus", facade: "redBrick", ring: [[0, 0], [30, 0], [30, 20], [0, 20]], ground: 0, eaves: 6, roof: 14, isLandmark: false, isRoofMeasured: true, isOpenRoof: false,
      street: null, roofColor: null, isPitched: false, year: 1960, address: null, isUniversity: true, tiers: [{ ring: [[0, -1], [30, -1], [30, 20], [0, 20]], base: 6, top: 14 }],
    };
    expect(downwardAreaAt(hall, 6)).toBeCloseTo(30 * 21, 3);
  });

  it("leaves no stepped building of the campus open from below", () => {
    const open = buildings.filter(({ tiers, isOpenRoof, type }) => tiers.length > 0 && !isOpenRoof && type !== "shelter").filter((building) => building.tiers.some(({ base }) => downwardAreaAt(building, base) < 1));
    expect(open.map(({ name, id }) => name ?? id)).toEqual([]);
  });
});
