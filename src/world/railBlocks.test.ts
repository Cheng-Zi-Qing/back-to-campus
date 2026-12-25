import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createHeightGrid } from "./heightGrid";
import { railBlocks } from "./railBlocks";
import { createWalkWorld } from "./surface";

const SIDE = 20;
const terrain = createHeightGrid({ west: 0, east: SIDE, north: 0, south: SIDE }, new Int16Array(SIDE * SIDE));
const landing = { points: [{ x: 5, y: 3, z: 10 }, { x: 15, y: 3, z: 10 }], width: 3, kind: "path" } as const;
const world = createWalkWorld(terrain, railBlocks([[[5, 3, 11.5], [15, 3, 11.5]]]), [landing]);

describe("railings that stop walkers", () => {
  it("stop someone on the landing who walks toward the edge", () => {
    expect(world.isBlocked(10, 11.4, 3)).toBe(true);
    expect(world.isBlocked(10, 10.5, 3)).toBe(false);
  });

  it("let someone pass on the ground below", () => {
    fc.assert(fc.property(fc.double({ min: 1, max: 19, noNaN: true }), fc.double({ min: 1, max: 19, noNaN: true }), (x, z) => !world.isBlocked(x, z, 0)));
  });

  it("follow a stair, so its railing stops people at every step", () => {
    const stair = createWalkWorld(terrain, railBlocks([[[5, 0, 10], [15, 6, 10]]]), []);
    expect([5.5, 8, 10, 12.3, 14.5].map((x) => stair.isBlocked(x, 10.1, (x - 5) * 0.6))).toEqual([true, true, true, true, true]);
    expect(stair.isBlocked(14.5, 10.1, 0)).toBe(false);
  });
});
