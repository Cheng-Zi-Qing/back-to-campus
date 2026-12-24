import { describe, expect, it } from "vitest";
import { createHeightGrid } from "../../../src/world/heightGrid";
import { createWalkWorld } from "../../../src/world/surface";
import { memorialUnionWalls } from "./memorialUnion";
import { unionTerraceDecks } from "./memorialUnionTerrace";
import { unionWalkwayDecks } from "./memorialUnionWalkway";

const ground = createHeightGrid({ west: -280, east: -160, north: -280, south: -160 }, new Int16Array(120 * 120).fill(-1450));
const world = createWalkWorld(ground, memorialUnionWalls.map((ring) => ({ ring })), [...unionWalkwayDecks, ...unionTerraceDecks]);
const FLOOR = -11.92;

function walk(route: readonly (readonly [number, number])[], start: number): number[] {
  const spots = route.slice(1).flatMap(([x, z], index) => {
    const [fromX, fromZ] = route[index] ?? [x, z];
    const steps = Math.ceil(Math.hypot(x - fromX, z - fromZ) / 0.2);
    return Array.from({ length: steps }, (_, step) => [fromX + ((x - fromX) * (step + 1)) / steps, fromZ + ((z - fromZ) * (step + 1)) / steps] as const);
  });
  return spots.reduce<number[]>((heights, [x, z]) => {
    const y = heights.at(-1) ?? start;
    expect(world.isBlocked(x, z, y), `blocked at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
    return [...heights, world.surfaceAt(x, z, y)];
  }, [start]);
}
const largestStep = (heights: readonly number[]): number => Math.max(...heights.slice(1).map((y, index) => Math.abs(y - (heights[index] ?? y))));

describe("the river terrace of Iowa Memorial Union", () => {
  it("is reached from the north walkway by the curved ramp", () => {
    const heights = walk([[-205.5, -247], [-207.6, -246.9], [-211.6, -246.1], [-215.4, -244.2], [-218.5, -241.6], [-220.6, -238.4], [-221.3, -236], [-219, -230]], -13.1);
    expect(largestStep(heights)).toBeLessThan(0.3);
    expect(heights.at(-1)).toBeCloseTo(FLOOR, 2);
  });

  it("runs along the hotel to its south end without a gap", () => {
    const heights = walk([[-219, -230], [-219.5, -221], [-222.4, -215], [-230.5, -199], [-236, -188.5], [-250, -185]], FLOOR);
    expect(new Set(heights.map((y) => y.toFixed(2)))).toEqual(new Set([FLOOR.toFixed(2)]));
  });

  it("carries a walker into its north corner beside the sun porch", () => {
    const heights = walk([[-216, -230], [-213, -238], [-210.5, -243]], FLOOR);
    expect(Math.min(...heights)).toBeCloseTo(FLOOR, 2);
  });

  it("is left by the double steps toward the river in both directions", () => {
    for (const end of [[-234.9, -200.1], [-229.1, -208.4]] as const) {
      const heights = walk([[-227.8, -201.9], [-231.6, -204.65], end], FLOOR);
      expect(largestStep(heights)).toBeLessThan(0.3);
      expect(heights.at(-1)).toBeLessThan(-14);
    }
  });

  it("is closed by its railing everywhere else", () => {
    for (const [x, z] of [[-243.34, -191.55], [-222.85, -226.3], [-223.75, -219.1]] as const) expect(world.isBlocked(x, z, FLOOR)).toBe(true);
  });
});
