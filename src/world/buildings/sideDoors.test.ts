import { describe, expect, it } from "vitest";
import terrainData from "../../../public/schools/ui/terrain.i16?inline";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../invariant";
import { createHeightGrid } from "../heightGrid";
import type { Building, MapSummary } from "../mapPackage";
import { planBuilding } from "./massing";
import type { WallSide } from "./massing";
import { wallFrame } from "./meshWriter";
import { doorsOf } from "./sideDoors";

const map = JSON.parse(rawMap) as MapSummary;
const terrain = createHeightGrid(map.areaMeters, new Int16Array(await (await fetch(terrainData)).arrayBuffer()));
const campus = map.buildings.filter(({ type, isLandmark }) => type === "campus" && !isLandmark);
const hall: Building = {
  ...requirePresent(campus[0], "campus building"), id: 5, name: "Hall", facade: "redBrick", look: null, year: 1960, street: [30, -80], isPitched: false, roofForm: null, floorMeters: null,
  ring: [[0, 0], [60, 0], [60, 20], [0, 20]], ground: 0, eaves: 12, roof: 12, tiers: [], roofBoxes: [], gates: [], isRoofMeasured: false, isOpenRoof: false,
};
const sidesOf = (building: Building): WallSide[] => planBuilding(building, () => 0).masses.flatMap(({ sides }) => sides);
const spotsOf = (sides: readonly WallSide[]): (readonly [number, number])[] => sides.flatMap((side) => doorsOf(side).map(({ along }) => {
  const [x, , z] = wallFrame(side.from, side.to).at(along, 0, 0);
  return [x, z] as const;
}));

describe("doors where the map shows them", () => {
  it("puts the main entrance at the first mapped door instead of the middle of the street front", () => {
    const main = sidesOf({ ...hall, doors: [[12, 20]] }).filter(({ entrance }) => entrance !== null);
    expect(main).toHaveLength(1);
    const [spot] = spotsOf(main);
    expect(spot?.[0]).toBeCloseTo(12);
    expect(spot?.[1]).toBeCloseTo(20);
  });

  it("adds the other doors beside it, two on one wall if need be", () => {
    const sides = sidesOf({ ...hall, doors: [[12, 20], [40, 20], [60, 10]] });
    expect(sides.filter(({ entrance }) => entrance !== null)).toHaveLength(1);
    expect(spotsOf(sides)).toHaveLength(3);
  });

  it("leaves no window behind any door", () => {
    for (const side of sidesOf({ ...hall, doors: [[12, 20], [40, 20]] })) {
      for (const door of doorsOf(side)) {
        const behind = side.rows.filter(({ bottom, top }) => bottom < door.top && top > door.bottom).flatMap(({ openings }) => openings);
        expect(behind.filter(({ left, right }) => right > door.along - door.width / 2 && left < door.along + door.width / 2)).toEqual([]);
      }
    }
  });

  it("falls back to the street front when no mapped door fits a wall", () => {
    expect(spotsOf(sidesOf({ ...hall, doors: [[30, 60]] }))).toEqual(spotsOf(sidesOf({ ...hall, doors: [] })));
  });

  it("finds a wall for nearly every door on the real map", () => {
    const wanted = campus.flatMap((building) => building.doors ?? []).length;
    const made = campus.filter(({ doors = [] }) => doors.length > 0).flatMap((building) => planBuilding(building, terrain.heightAt).masses.flatMap(({ sides }) => sides.flatMap(doorsOf))).length;
    expect(wanted).toBeGreaterThan(50);
    expect(made / wanted).toBeGreaterThan(0.85);
  });
});
