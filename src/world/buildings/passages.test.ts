import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { createHeightGrid } from "../heightGrid";
import { createWalkWorld } from "../surface";
import { planBuilding } from "./massing";
import { createWriters } from "./meshWriter";
import { holesIn, openGround, outsideHoles, planPassages } from "./passages";
import { writeBuilding } from "./writeBuilding";

const through = { ring: [[15, 0], [21, 0], [21, 30], [15, 30]] as [number, number][], clearance: 3.5, columns: [[18, 15]] as [number, number][] };
const hall: Building = {
  id: 7, name: "Hall", type: "campus", facade: "redBrick", ring: [[0, 0], [40, 0], [40, 30], [0, 30]], ground: 0, eaves: 12, roof: 12,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: [20, 60], roofColor: null, isPitched: false, year: null, address: null, isUniversity: true, tiers: [], passages: [through],
};
const flat = (): number => 0;

function trianglesOf(building: Building): number[][][] {
  const writers = createWriters();
  writeBuilding(writers, planBuilding(building, flat), { detail: "near", roofAt: flat });
  return Object.values(writers).flatMap((writer) => {
    const geometry = writer.geometry();
    if (geometry === null) return [];
    const [spots, index] = [geometry.getAttribute("position"), geometry.getIndex()];
    if (index === null) return [];
    return Array.from({ length: index.count / 3 }, (_, triangle) => [0, 1, 2].map((corner) => {
      const at = index.getX(triangle * 3 + corner);
      return [spots.getX(at), spots.getY(at), spots.getZ(at)];
    }));
  });
}

const middleOf = (triangle: number[][]): number[] => [0, 1, 2].map((axis) => triangle.reduce((sum, corner) => sum + (corner[axis] ?? 0), 0) / 3);

describe("ways that lead through a building", () => {
  it("open the walls at both ends up to the ceiling and nowhere else", () => {
    const inTheWay = trianglesOf(hall).map(middleOf).filter(([x = 0, y = 0, z = 0]) => x > 15.3 && x < 20.7 && y > 0.05 && y < 3.4 && (Math.abs(z) < 0.6 || Math.abs(z - 30) < 0.6));
    expect(inTheWay).toEqual([]);
    const closed = trianglesOf({ ...hall, passages: [] }).map(middleOf).filter(([x = 0, y = 0, z = 0]) => x > 15.3 && x < 20.7 && y > 0.05 && y < 3.4 && Math.abs(z) < 0.6);
    expect(closed.length).toBeGreaterThan(0);
  });

  it("hand the main entrance to another mapped door when the way opens the wall it stood in", () => {
    const sides = planBuilding({ ...hall, doors: [[18, 0], [0, 15]] }, flat).masses.flatMap((mass) => mass.sides);
    expect(sides.filter(({ entrance }) => entrance !== null).map(({ from, to }) => [from.x, to.x])).toEqual([[0, 0]]);
    expect(sides.flatMap(({ sideDoors }) => sideDoors)).toEqual([]);
  });

  it("have walls along both sides, a ceiling over them and columns where they were seen", () => {
    const spots = trianglesOf(hall).flat();
    const lies = (test: (x: number, y: number, z: number) => boolean): boolean => spots.some(([x = 0, y = 0, z = 0]) => test(x, y, z));
    expect(lies((x, y, z) => Math.abs(x - 15) < 0.01 && Math.abs(y - 3.5) < 0.01 && z < 0.5)).toBe(true);
    expect(lies((x, y, z) => Math.abs(x - 21) < 0.01 && y < 0 && z > 29.5)).toBe(true);
    expect(lies((x, y, z) => Math.hypot(x - 18, z - 15) < 0.6 && Math.abs(y - 3.5) < 0.01)).toBe(true);
  });

  it("stand on square piers where square ones were seen", () => {
    const atPier = trianglesOf({ ...hall, passages: [{ ...through, columnShape: "square" }] }).flat().filter(([x = 0, y = 0, z = 0]) => Math.hypot(x - 18, z - 15) < 0.8 && Math.abs(y - 3.5) < 0.01);
    expect(new Set(atPier.map(([x = 0, , z = 0]) => `${x.toFixed(2)},${z.toFixed(2)}`)).size).toBe(4);
    expect(new Set(atPier.map(([x = 0]) => x.toFixed(2))).size).toBe(2);
  });

  it("turn square piers with the first side of the way", () => {
    const turned: [number, number][] = [[20, 5], [30, 15], [20, 25], [10, 15]];
    const spots = trianglesOf({ ...hall, passages: [{ ring: turned, clearance: 3.5, columns: [[20, 15]], columnShape: "square" }] }).flat();
    const atPier = spots.filter(([x = 0, y = 0, z = 0]) => Math.hypot(x - 20, z - 15) < 0.8 && Math.abs(y - 3.5) < 0.01);
    expect(new Set(atPier.map(([x = 0]) => (x - 20 + 0.001).toFixed(1).replace("-0.0", "0.0"))).size).toBe(3);
  });

  it("take the ground they lead over, so that a sloping way keeps its head room", () => {
    const [passage] = planPassages(hall, (x, z) => z / 30);
    expect(passage?.top).toBeCloseTo(4.5, 5);
  });

  it("leave a wall alone that they do not reach", () => {
    const [passage] = planPassages(hall, flat);
    if (passage === undefined) throw new Error("no passage");
    expect(holesIn({ from: { x: 40, z: 0 }, to: { x: 40, z: 30 } }, [passage])).toEqual([]);
    expect(holesIn({ from: { x: 0, z: 0 }, to: { x: 40, z: 0 } }, [passage]).map(({ left, right }) => right - left)).toEqual([expect.closeTo(6, 1)]);
  });

  it("cut a wall into the parts that stay", () => {
    const parts = outsideHoles({ left: 0, right: 10, bottom: 0, top: 6 }, [{ left: 4, right: 7, top: 3 }]);
    expect(parts.reduce((area, { left, right, bottom, top }) => area + (right - left) * (top - bottom), 0)).toBeCloseTo(60 - 9, 6);
    expect(outsideHoles({ left: 0, right: 10, bottom: 4, top: 6 }, [{ left: 4, right: 7, top: 3 }])).toEqual([{ left: 0, right: 10, bottom: 4, top: 6 }]);
  });

  it("let a walker through, but not through the walls or a column", () => {
    const terrain = createHeightGrid({ west: -10, east: 60, north: -10, south: 60 }, new Int16Array(70 * 70));
    const world = createWalkWorld(terrain, openGround(hall), []);
    expect(world.isBlocked(16.3, 5, 0)).toBe(false);
    expect(world.isBlocked(16.3, 0, 0)).toBe(false);
    expect(world.isBlocked(5, 5, 0)).toBe(true);
    expect(world.isBlocked(15.1, 5, 0)).toBe(true);
    expect(world.isBlocked(18, 15, 0)).toBe(true);
  });
});
