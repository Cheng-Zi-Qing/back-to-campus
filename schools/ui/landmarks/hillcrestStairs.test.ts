import { describe, expect, it } from "vitest";
import { createWalkWorld } from "../../../src/world/surface";
import { hillcrestWalls } from "./hillcrestPlan";
import { hillcrestDecks, hillcrestStairWalls } from "./hillcrestStairs";

const BELOW = -13;
const area = { west: -540, east: -500, north: 255, south: 275 };
const world = createWalkWorld({ area, heightAt: () => BELOW }, [...hillcrestWalls, ...hillcrestStairWalls].map((ring) => ({ ring })), hillcrestDecks);
const DOWN = [[-532, 262.8], [-526, 262.8], [-526, 268.3], [-524.1, 268.3], [-524.1, 262.8], [-517.2, 262.8], [-517.2, 268.3], [-515.3, 268.3], [-515.3, 262.8], [-511, 262.8]] as const;
const STRIDE = 0.2;

function walk(route: readonly (readonly [number, number])[], start: number): readonly number[] {
  return route.slice(1).reduce<readonly number[]>((heights, [toX, toZ], leg) => {
    const [fromX, fromZ] = route[leg] ?? [toX, toZ];
    const count = Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / STRIDE);
    return Array.from({ length: count }, (_, index) => (index + 1) / count).reduce<readonly number[]>((walked, share) => {
      const [x, z] = [fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share];
      expect({ x, z, isBlocked: world.isBlocked(x, z, walked.at(-1) ?? start) }).toEqual({ x, z, isBlocked: false });
      return [...walked, world.surfaceAt(x, z, walked.at(-1) ?? start)];
    }, heights);
  }, [start]);
}

describe("the zigzag stairs beside the Hillcrest dining hall", () => {
  it("lead from the hill down to the loading dock without a jump", () => {
    const heights = walk(DOWN, -3.05);
    const jumps = heights.slice(1).map((height, index) => Math.abs(height - (heights[index] ?? height)));
    expect(Math.max(...jumps)).toBeLessThan(0.4);
    expect(heights.at(-1)).toBeLessThan(-12.4);
  });

  it("lead back up again", () => {
    expect(walk([...DOWN].reverse(), -12.55).at(-1)).toBeCloseTo(-3.05, 1);
  });

  it("have railings that stop a walker at the edges", () => {
    for (const [x, z] of [[-525.05, 262.8], [-516.2, 262.8], [-524, 269.2], [-516, 269.2]] as const) expect(world.isBlocked(x, z, 0)).toBe(true);
  });
});
