import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stepWalker } from "../walk/walker";
import type { WalkerPosition } from "../walk/walker";
import { createHeightGrid } from "./heightGrid";
import { createWalkWorld, withWater } from "./surface";

const RIVER_FROM = 10;
const LEVEL = -2;
const area = { west: 0, east: 40, north: 0, south: 40 };
const SIDE = 40;
const heights = Int16Array.from({ length: SIDE * SIDE }, (_, index) => (index % SIDE >= RIVER_FROM ? -500 : 0));
const terrain = createHeightGrid(area, heights);
const bridge = { points: [{ x: 5, y: 0.2, z: 20 }, { x: 35, y: 0.2, z: 20 }], width: 4, kind: "path" } as const;
const world = withWater(createWalkWorld(terrain, [], [bridge]), LEVEL);
const east = { forward: 0, right: 1, heading: 0, isRunning: false, seconds: 0.05 } as const;

const walkEast = (start: WalkerPosition): WalkerPosition => Array.from({ length: 160 }).reduce<WalkerPosition>((position) => stepWalker(position, east, world), start);

describe("walking beside water", () => {
  it("stops at the bank instead of walking into the river", () => {
    expect(walkEast({ x: 4, y: 0, z: 5 }).x).toBeLessThan(RIVER_FROM + 1);
  });

  it("crosses the river on a bridge", () => {
    const end = walkEast({ x: 4, y: 0, z: 20 });
    expect(end.x).toBeGreaterThan(25);
    expect(end.y).toBeCloseTo(0.2);
  });

  it("walks back to the bank from a spot out on the water", () => {
    const start = { x: 14, y: LEVEL, z: 5 };
    const end = Array.from({ length: 80 }).reduce<WalkerPosition>((position) => stepWalker(position, { ...east, right: -1 }, world), start);
    expect(end.x).toBeLessThan(RIVER_FROM);
  });

  it("never lets anyone stand below the surface", async () => {
    await fc.assert(fc.property(fc.double({ min: 1, max: 38, noNaN: true }), fc.double({ min: 1, max: 38, noNaN: true }), (x, z) => world.surfaceAt(x, z, Number.POSITIVE_INFINITY) >= LEVEL));
  });

  it("follows the nearest part of a deck where its slope changes", () => {
    const flat = createHeightGrid({ west: 0, east: 40, north: 0, south: 20 }, new Int16Array(40 * 20).fill(-500));
    const deck = { kind: "path" as const, width: 4, points: [{ x: 5, y: 0, z: 10 }, { x: 15, y: 0, z: 10 }, { x: 25, y: -1, z: 10 }] };
    expect(createWalkWorld(flat, [], [deck]).surfaceAt(16.5, 10, 0)).toBeCloseTo(-0.15, 5);
  });
});

describe("a wall that ends below a bridge", () => {
  const TOP = -1;
  const wall = [[14, 15], [14.3, 15], [14.3, 25], [14, 25]] as const;
  const over = createWalkWorld(terrain, [{ ring: wall, top: TOP }], [{ ...bridge, points: bridge.points.map((point) => ({ ...point, y: 3 })) }]);

  it("does not stop who walks on the bridge", () => {
    expect(over.isBlocked(14.1, 20, 3)).toBe(false);
  });

  it("stops who comes from its foot or stands on its edge", () => {
    expect(over.isBlocked(14.1, 20, -5)).toBe(true);
    expect(over.isBlocked(14.1, 20, TOP)).toBe(true);
  });

  it("is still taken ground when nobody says from what height", () => {
    expect(over.isBlocked(14.1, 20, Number.POSITIVE_INFINITY)).toBe(true);
  });
});
