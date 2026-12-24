import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../mapPackage";
import { overlap, planBuilding } from "./massing";
import { wallFrame } from "./meshWriter";
import { SURFACE_KEYS } from "./meshWriter";
import type { Corners, Writers } from "./meshWriter";
import { openStretches, writeBuilding } from "./writeBuilding";
import { doorsOf } from "./sideDoors";
import { isBuriedEnd } from "./pitchedRoof";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const house: Building = {
  id: 11, name: null, type: "house", facade: "redBrick", ring: [[0, 0], [12, 0], [12, 9], [0, 9]], ground: 0, eaves: 6, roof: 7.5,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [6, 30], roofColor: null, isPitched: true, year: null, address: null, isUniversity: false, tiers: [],
};

describe("building massing", () => {
  it("puts the front on the side that looks at the street", () => {
    for (const [street, axis] of [[[6, 30], "z"], [[6, -20], "z"], [[40, 4], "x"]] as const) {
      const front = planBuilding({ ...house, street: [street[0], street[1]] }, () => 0).masses[0]?.sides.find(({ isFront }) => isFront);
      if (front === undefined) throw new Error("house has no front");
      const [x, , z] = wallFrame(front.from, front.to).at(1, 0, 1);
      const [insideX, , insideZ] = wallFrame(front.from, front.to).at(1, 0, 0);
      const moved = axis === "z" ? z - insideZ : x - insideX;
      expect(Math.sign(moved)).toBe(Math.sign(axis === "z" ? street[1] : street[0]));
    }
  });

  it("stands as tall as the laser says when no tree hides the roof, and as a plain house when one does", () => {
    const tall = { ...house, eaves: 12, roof: 13 };
    const topOf = (building: Building): number => planBuilding(building, () => 0).masses[0]?.top ?? 0;
    expect(topOf({ ...tall, isRoofClear: true })).toBeGreaterThan(10);
    expect(topOf({ ...tall, isRoofClear: false })).toBeLessThan(7);
  });

  it("keeps shop glass off a tower that stands on the roof", () => {
    const tower = { ring: [[1, 1], [11, 1], [11, 8], [1, 8]] as Building["ring"], base: 8, top: 16 };
    const [ground, upper] = planBuilding({ ...house, type: "shop", isPitched: false, eaves: 8, roof: 8, tiers: [tower] }, () => 0).masses;
    const kinds = (mass: typeof ground): string[] => (mass?.sides ?? []).flatMap(({ rows }) => rows.flatMap(({ openings }) => openings.map(({ kind }) => kind)));
    expect(kinds(ground)).toContain("shopWindow");
    expect(new Set(kinds(upper))).toEqual(new Set(["window"]));
  });

  it("hides the wing's gable where it runs into the main roof", () => {
    const main = { x: 0, z: 0, alongX: 1, alongZ: 0, length: 16, width: 10 };
    const wing = { x: 0, z: 4, alongX: 0, alongZ: 1, length: 14, width: 6 };
    expect(isBuriedEnd(wing, -1, [main])).toBe(true);
    expect(isBuriedEnd(wing, 1, [main])).toBe(false);
    expect(isBuriedEnd(main, 1, [wing])).toBe(false);
  });

  it("gives a door to the front only", () => {
    const sides = planBuilding(house, () => 0).masses[0]?.sides ?? [];
    const withDoors = sides.filter(({ rows }) => rows.some(({ openings }) => openings.some(({ kind }) => kind === "door")));
    expect(withDoors).toHaveLength(1);
    expect(withDoors[0]?.isFront).toBe(true);
  });

  it("gives every campus building one entrance that a visitor can reach", () => {
    const campus = buildings.filter(({ type, isLandmark, isOpenRoof }) => type === "campus" && !isLandmark && !isOpenRoof).filter(({ name }) => !name?.endsWith("Booth"));
    const entrances = campus.map((item) => ({ name: item.name, sides: planBuilding(item, () => item.ground).masses.flatMap(({ sides }) => sides).filter(({ entrance, rows }) => entrance !== null || rows.some(({ openings }) => openings.some(({ kind }) => kind === "door"))) }));
    expect(entrances.filter(({ sides }) => sides.length !== 1).map(({ name }) => name)).toEqual([]);
  });

  it("opens the engineering building towards the mall across the street", () => {
    const seamans = buildings.find(({ name }) => name === "Seamans Center");
    if (seamans === undefined) throw new Error("Seamans Center is missing");
    const hillside = (x: number): number => Math.min(-2, Math.max(-13, -2 + (x + 20) * 0.12));
    const [door] = planBuilding(seamans, hillside).masses.flatMap(({ sides }) => sides).filter(({ entrance }) => entrance !== null);
    expect(door?.from.x).toBeGreaterThan(-18);
    expect(door?.to.x).toBeGreaterThan(-18);
  });

  it("treats a wall set back by half a metre as carrying on, but not one three metres back", () => {
    const wall = { from: { x: 30, z: 0 }, to: { x: 0, z: 0 } };
    const behind = (z: number) => ({ from: { x: 40, z }, to: { x: 10, z } });
    expect(overlap(wall, behind(-0.5))).toEqual({ left: 10, right: 30 });
    expect(overlap(wall, behind(-3))).toBeNull();
  });

  it("has no wall without length", () => {
    const flat = buildings.filter(({ isLandmark }) => !isLandmark).filter((item) => planBuilding(item, () => item.ground).masses.some(({ sides }) => sides.some(({ from, to }) => !(Math.hypot(from.x - to.x, from.z - to.z) > 0.01))));
    expect(flat.map(({ id }) => id)).toEqual([]);
  });

  describe("a hall stepping down a hill", () => {
    const upper = { ring: [[20, 0], [40, 0], [40, 20], [20, 20]] as Building["ring"], base: -0.4, top: 11 };
    const hall: Building = { ...house, type: "campus", isPitched: false, ring: [[0, 0], [40, 0], [40, 20], [0, 20]], ground: -13, eaves: -0.4, roof: 11, street: [70, 10], tiers: [upper] };
    const plan = planBuilding(hall, (x) => -13 + (11 * Math.max(0, Math.min(40, x))) / 40);

    it("opens its door on the uphill street, on the upper part", () => {
      const doors = plan.masses.map(({ sides }) => sides.filter(({ entrance }) => entrance !== null));
      expect(doors.map(({ length }) => length)).toEqual([0, 1]);
      expect(doors[1]?.[0]?.entrance?.bottom).toBeCloseTo(-1.9, 1);
    });

    it("does not cover the lower windows with the foundation of the upper part", () => {
      const heights: number[] = [];
      const record = { quad: (corners: Corners) => { if (corners.every(([x]) => Math.abs(x - 40) < 0.01)) heights.push(Math.min(...corners.map(([, y]) => y))); }, geometry: () => null };
      const writers = Object.fromEntries(SURFACE_KEYS.map((key) => [key, record])) as unknown as Writers;
      writeBuilding(writers, { ...plan, masses: plan.masses.slice(0, 1) }, { detail: "far", roofAt: () => 0 });
      const below = heights.length;
      writeBuilding(writers, plan, { detail: "far", roofAt: () => 0 });
      expect(heights.slice(2 * below).every((y) => y >= -0.41)).toBe(true);
    });

    it("leaves no parapet where the upper wall carries on", () => {
      const covered = plan.masses[0]?.sides.flatMap((side) => side.covered.map(({ left, right }) => right - left)) ?? [];
      expect([...covered].sort((a, b) => a - b)).toEqual([20, 20, 20]);
      expect(openStretches([{ left: 20, right: 40 }], 40)).toEqual([{ left: 0, right: 20 }]);
    });
  });

  it.each(["ramp", "shop", "block"] as const)("gives a %s a door at every entrance on the public map", (type) => {
    const doors = [[8, 0], [30, 12]] as Building["doors"];
    const block: Building = { ...house, type, isPitched: false, ring: [[0, 0], [30, 0], [30, 20], [0, 20]], eaves: 12, roof: 12, street: [15, 60], doors };
    const spots = planBuilding(block, () => 0).masses.flatMap(({ sides }) => sides.flatMap((side) => doorsOf(side).map(({ along }) => wallFrame(side.from, side.to).at(along, 0, 0).map(Math.round))));
    expect(spots.map(([x, , z]) => [x, z]).sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0))).toEqual(doors);
  });

  it("raises the entrance with the ground outside and clears the windows behind it", () => {
    const hall: Building = { ...house, type: "campus", isPitched: false, ring: [[0, 0], [30, 0], [30, 20], [0, 20]], eaves: 14, roof: 14, street: [15, 60] };
    const front = planBuilding(hall, () => 2.5).masses[0]?.sides.find(({ isFront }) => isFront);
    const entrance = front?.entrance;
    if (front === undefined || entrance === null || entrance === undefined) throw new Error("hall has no entrance");
    expect(entrance.bottom).toBeCloseTo(2.62, 1);
    const [left, right] = [entrance.along - entrance.width / 2, entrance.along + entrance.width / 2];
    const behind = front.rows.filter(({ bottom, top }) => bottom < entrance.top && top > entrance.bottom).flatMap(({ openings }) => openings.filter((opening) => opening.right > left && opening.left < right));
    expect(behind).toEqual([]);
  });

  it("plans every building on the map with openings inside each wall", () => {
    const broken = buildings.filter(({ isLandmark }) => !isLandmark).filter((item) =>
      planBuilding(item, () => item.ground).masses.some(({ sides, top }) =>
        sides.some(({ from, to, rows }) => {
          const length = Math.hypot(from.x - to.x, from.z - to.z);
          return rows.some((row, index) =>
            row.top > top || row.bottom < (rows[index - 1]?.top ?? Number.NEGATIVE_INFINITY) ||
            row.openings.some(({ left, right }, at) => left < -1e-6 || right > length + 1e-6 || left < (row.openings[at - 1]?.right ?? 0)));
        })));
    expect(broken.map(({ id }) => id)).toEqual([]);
  });
});
