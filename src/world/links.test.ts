import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { doorsOffThePaths, entrancesWithoutDoor, linesBetween, pathsIntoWalls, pathsThroughBuildings, routeBetween } from "./links";
import type { LinkLine } from "./links";
import type { Ring } from "./rings";

const square = (x: number, z: number, size = 20): Ring => [[x, z], [x + size, z], [x + size, z + size], [x, z + size]];
const line = (points: Ring, more: Partial<LinkLine> = {}): LinkLine => ({ kind: "footway", bridge: false, tunnel: false, width: 2.6, surface: null, points, ...more });
const hall = { id: 1, name: "Hall", ring: square(0, 0) };
const library = { id: 2, name: "Library", ring: square(60, 0) };

describe("links between buildings", () => {
  it("reports a walk that ends at a wall without a door, and none where there is a door", () => {
    const walk = line([[30, 10], [20.4, 10]]);
    expect(pathsIntoWalls([walk], [hall], []).map(({ building, x }) => [building.name, x])).toEqual([["Hall", 20.4]]);
    expect(pathsIntoWalls([walk], [hall], [{ x: 20, z: 11 }])).toEqual([]);
  });

  it("does not take a walk that goes on, a bridge or a road for one that ends at a wall", () => {
    const [first, second] = [line([[30, 10], [20.4, 10]]), line([[20.4, 10], [20.4, 30]])];
    expect(pathsIntoWalls([first, second], [hall], [])).toEqual([]);
    expect(pathsIntoWalls([line([[30, 10], [20.4, 10]], { bridge: true }), line([[30, 10], [20.4, 10]], { kind: "service" })], [hall], [])).toEqual([]);
  });

  it("reports a walk drawn straight through a building, but not a passage or a walk that touches it", () => {
    expect(pathsThroughBuildings([line([[-10, 10], [30, 10]])], [hall]).map(({ meters }) => Math.round(meters))).toEqual([20]);
    expect(pathsThroughBuildings([line([[-10, 10], [30, 10]], { tunnel: true }), line([[-10, 10], [1, 10]])], [hall])).toEqual([]);
  });

  it("reports a door that no path comes near", () => {
    const doors = [{ x: 20, z: 10 }, { x: 0, z: 10 }];
    expect(doorsOffThePaths(doors, [line([[40, 10], [22, 10]])])).toEqual([{ x: 0, z: 10 }]);
  });

  it("reports a mapped entrance whose door is missing or far off", () => {
    expect(entrancesWithoutDoor([{ x: 0, z: 0 }, { x: 50, z: 0 }], [{ x: 2, z: 0 }])).toEqual([{ x: 50, z: 0 }]);
  });

  it("finds the ways between two buildings and says which facts are only guessed", () => {
    const road = line([[40, -30], [40, 50]], { kind: "service", width: 5 });
    const elsewhere = line([[200, 0], [200, 40]]);
    expect(linesBetween([hall, library], [road, elsewhere]).map(({ kind, isSurfaceKnown }) => [kind, isSurfaceKnown])).toEqual([["service", false]]);
  });

  it("walks from door to door along joined paths, and gives up when they do not meet", () => {
    const [first, second] = [line([[20, 10], [40, 10]]), line([[40, 10], [60, 10]])];
    expect(routeBetween({ x: 20, z: 10 }, { x: 60, z: 10 }, [first, second])).toBeCloseTo(40);
    expect(routeBetween({ x: 20, z: 10 }, { x: 60, z: 10 }, [first])).toBeNull();
  });

  it("never finds a route shorter than the straight line", async () => {
    const spot = fc.tuple(fc.integer({ min: 0, max: 30 }), fc.integer({ min: 0, max: 30 }));
    await fc.assert(fc.property(fc.array(spot, { minLength: 2, maxLength: 12 }), (points) => {
      const [first = [0, 0], last = [0, 0]] = [points[0], points.at(-1)];
      const [from, to] = [{ x: first[0], z: first[1] }, { x: last[0], z: last[1] }];
      const route = routeBetween(from, to, [line(points)]);
      expect(route).not.toBeNull();
      expect(route ?? 0).toBeGreaterThanOrEqual(Math.hypot(from.x - to.x, from.z - to.z) - 1e-6);
    }));
  });
});
