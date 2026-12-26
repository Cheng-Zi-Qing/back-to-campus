import { describe, expect, it } from "vitest";
import { createNearbySolids } from "../../physics/nearbySolids";
import { stepFlyerOutside } from "../../walk/flyer";
import RAPIER from "@dimforge/rapier3d-compat";
import { standingSides } from "./passages";
import { createVolumes } from "./volumes";

const box = (west: number, east: number, north: number, south: number): [number, number][] => [[west, north], [east, north], [east, south], [west, south]];
const way = box(8, 14, -1, 21);
const ring = box(0, 30, 0, 20);
const hall = { id: 1, type: "campus" as const, ring, eaves: 12, roof: 12, isRoofMeasured: false, passages: [{ ring: way, clearance: 4 }] };
const area = { west: -40, east: 60, north: -40, south: 60 };
const terrain = { area, heightAt: () => 0 };

describe("a way through a building", () => {
  it("has walls on both sides and none across it", () => {
    const across = standingSides({ ring, open: [way] }).filter(([from, to]) => from[1] === to[1]);
    expect(across.some(([from, to]) => Math.min(from[0], to[0]) < 13 && Math.max(from[0], to[0]) > 9)).toBe(false);
    const along = standingSides({ ring, open: [way] }).filter(([from, to]) => from[0] === to[0]).map(([from]) => from[0]);
    expect(along.toSorted((a, b) => a - b)).toEqual([0, 8, 14, 30]);
  });

  it("lets a ray through where one walks, and stops it at the wall beside", async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    createNearbySolids(world, terrain, [{ kind: "wall", ring, open: [way], foot: -1, top: 4 }]).gather(11, 0);
    const hits = (x: number): boolean => world.castRay(new RAPIER.Ray({ x, y: 1, z: -5 }, { x: 0, y: 0, z: 1 }), 30, true) !== null;
    expect(hits(11)).toBe(false);
    expect(hits(4)).toBe(true);
  });

  it("can be flown through under its ceiling, and not up through it", () => {
    const { topAt } = createVolumes([hall], { withOwnWalls: new Set(), walls: [], roofAt: () => 12, groundAt: () => 0 });
    const fly = (start: { x: number; y: number; z: number }, up: number): { x: number; y: number; z: number } => Array.from({ length: 60 }).reduce<{ x: number; y: number; z: number }>((at) => stepFlyerOutside(at, { forward: 1, right: 0, up, heading: Math.PI, pitch: 0, isRunning: false, seconds: 0.1 }, { groundAt: () => 0, topAt }).position, start);
    expect(fly({ x: 11, y: 1, z: -5 }, 0).z).toBeGreaterThan(20);
    expect(fly({ x: 4, y: 1, z: -5 }, 0).z).toBeLessThan(0);
    const inside = Array.from({ length: 40 }).reduce<{ x: number; y: number; z: number }>((at) => stepFlyerOutside(at, { forward: 0, right: 0, up: 1, heading: 0, pitch: 0, isRunning: false, seconds: 0.1 }, { groundAt: () => 0, topAt }).position, { x: 11, y: 1, z: 10 });
    expect(inside.y).toBeLessThanOrEqual(4 - 1.75);
  });
});
