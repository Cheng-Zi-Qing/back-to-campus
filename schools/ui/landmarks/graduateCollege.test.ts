import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { requirePresent } from "../../../src/invariant";
import { buildGraduateCollege, GRADUATE_COLLEGE_ID, graduateCollegeWalls, RIVER_DOOR } from "./graduateCollege";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const hall = buildings.find(({ id }) => id === GRADUATE_COLLEGE_ID);
const parts = buildGraduateCollege();
const verticesOf = (names: readonly string[]) => [...parts].filter(([name]) => names.includes(name)).flatMap(([, geometry]) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
});

describe("Graduate College Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(hall?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker everywhere inside the outline of the map", () => {
    const ring = requirePresent(hall, "hall").ring;
    const spots = Array.from({ length: 40 * 124 }, (_, index) => [-392 + (index % 40), -387 + Math.floor(index / 40)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(1500);
    expect(spots.filter(([x, z]) => !graduateCollegeWalls.some((wall) => isInsideRing(wall, x, z))).length / spots.length).toBeLessThan(0.03);
  });

  it("sets the terracotta screen in the middle of the river front, taller than two storeys", () => {
    const screen = verticesOf(["terracotta"]);
    const [south, north] = [Math.max(...screen.map(({ z }) => z)), Math.min(...screen.map(({ z }) => z))];
    expect((south + north) / 2).toBeCloseTo(RIVER_DOOR.z, 1);
    expect(south - north).toBeGreaterThan(2.8);
    expect(south - north).toBeLessThan(3.3);
    expect(Math.max(...screen.map(({ y }) => y)) - RIVER_DOOR.floor).toBeGreaterThan(6.8);
  });

  it("rises to the height the laser measured over the central hall only", () => {
    const brick = verticesOf(["brownBrick", "smoothStone"]);
    const highest = (inside: (z: number) => boolean) => Math.max(...brick.filter(({ z }) => inside(z)).map(({ y }) => y));
    expect(highest((z) => z > -338.5 && z < -313)).toBeCloseTo(1.4, 1);
    expect(highest((z) => z > -309)).toBeLessThan(-3.5);
    expect(highest((z) => z > -300 && z < -277)).toBeCloseTo(-7.4, 1);
  });
});
