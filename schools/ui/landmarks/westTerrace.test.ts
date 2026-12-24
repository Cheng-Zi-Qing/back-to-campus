import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createHeightGrid } from "../../../src/world/heightGrid";
import { createWalkWorld } from "../../../src/world/surface";
import { stepWalker } from "../../../src/walk/walker";
import { drapedHeight } from "../../../src/world/streets/drape";
import { buildWestTerrace, PLAZA_SLAB, TERRACE_LEVELS, westTerraceDecks, westTerraceWalls } from "./westTerrace";

const area = { west: -60, east: 0, north: -40, south: 40 };
const isCut = (x: number, z: number): boolean => x > -28.2 && x < -22.6 && Math.abs(z) < 29;
const heights = Int16Array.from({ length: 60 * 80 }, (_, index) => {
  const [x, z] = [area.west + (index % 60) + 0.5, area.north + Math.floor(index / 60) + 0.5];
  if (isCut(x, z)) return -370;
  return x < -28 ? -340 : -80;
});
const terrain = createHeightGrid(area, heights);
const world = createWalkWorld(terrain, [...westTerraceWalls()].map((ring) => ({ ring })), westTerraceDecks());

function walk(route: readonly (readonly [number, number])[], startY: number): { x: number; y: number; z: number } {
  const [first = [0, 0], ...rest] = route;
  return rest.reduce((start, [x, z]) => {
    let position = start;
    for (let step = 0; step < 900 && Math.hypot(x - position.x, z - position.z) > 0.15; step++) {
      const heading = Math.atan2(-(x - position.x), -(z - position.z));
      position = stepWalker(position, { forward: 1, right: 0, heading, isRunning: false, seconds: 0.03 }, world);
    }
    return position;
  }, { x: first[0], y: startY, z: first[1] });
}

describe("west terrace of Old Capitol", () => {
  it("keeps the surveyed levels", () => {
    expect(world.surfaceAt(-21.5, 15, 0)).toBeCloseTo(TERRACE_LEVELS.plaza, 1);
    expect(world.surfaceAt(-26, 0, 0)).toBeCloseTo(TERRACE_LEVELS.landing, 1);
    expect(world.surfaceAt(-26, 17.5, 0)).toBeCloseTo(TERRACE_LEVELS.corridor, 1);
    expect(world.surfaceAt(-26, -16.5, 0)).toBeCloseTo(TERRACE_LEVELS.corridor, 1);
  });

  it("lets a walker go from the plaza down both stairs to the lawn", () => {
    for (const side of [1, -1]) {
      const end = walk([[-19, 0.3], [-26, 0.3], [-26, side * 17.5], [-33, side * 17.5]], -0.8);
      expect(end.x).toBeCloseTo(-33, 0);
      expect(end.y).toBeCloseTo(-3.4, 1);
    }
  });

  it("stops a walker at the bow instead of letting them fall off", () => {
    expect(walk([[-26, 0.3], [-36, 0.3]], -1.5).x).toBeGreaterThan(-31.1);
  });

  it("buries the inner edge of the plaza slab in the drawn ground so no cut side shows", () => {
    const drawn = drapedHeight(terrain);
    for (let z = PLAZA_SLAB.north; z <= PLAZA_SLAB.south; z += 0.5) expect(drawn(PLAZA_SLAB.east, z)).toBeGreaterThan(TERRACE_LEVELS.plaza - 0.03);
  });

  it("carries the plaza up to the walls of the halls on both ends", () => {
    expect(PLAZA_SLAB.north).toBeLessThan(-30.6);
    expect(PLAZA_SLAB.south).toBeGreaterThan(30.9);
  });

  it("stops a walker from stepping off the plaza between the corner stairs and the hall", () => {
    for (const side of [1, -1]) expect(walk([[-20, side * 30.2], [-30, side * 30.2]], -0.8).x).toBeGreaterThan(-24);
  });

  it("closes the outer wall between the bow and the stairs so nobody sees through a seam", () => {
    const stone = new Mesh(buildWestTerrace().get("smoothStone"), new MeshBasicMaterial({ side: DoubleSide }));
    const open = Array.from({ length: 80 }, (_, index) => 4.8 + index * 0.05).flatMap((reach) =>
      [1, -1].map((side) => 0.3 + side * reach).filter((z) => {
        const [hit] = new Raycaster(new Vector3(-36, -2.2, z), new Vector3(1, 0, 0)).intersectObject(stone);
        return hit === undefined || hit.point.x > -28;
      }),
    );
    expect(open).toEqual([]);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildWestTerrace().values()) {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    }
  });
});
