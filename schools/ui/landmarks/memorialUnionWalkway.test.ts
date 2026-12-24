import { describe, expect, it } from "vitest";
import { createHeightGrid } from "../../../src/world/heightGrid";
import { createWalkWorld } from "../../../src/world/surface";
import { unionWalkwayDecks, unionWalkwayWalls } from "./memorialUnionWalkway";

const ground = createHeightGrid({ west: -240, east: -160, north: -280, south: -220 }, new Int16Array(80 * 60).fill(-1500));
const world = createWalkWorld(ground, unionWalkwayWalls.map((ring) => ({ ring })), unionWalkwayDecks);

describe("the raised walkway north of Iowa Memorial Union", () => {
  it("is climbed by its steps without a jump", () => {
    const heights = Array.from({ length: 90 }, (_, index) => -203 + index * 0.2).reduce<number[]>((climbed, x) => {
      expect(world.isBlocked(x, -251.6, climbed.at(-1) ?? -15)).toBe(false);
      return [...climbed, world.surfaceAt(x, -251.6, climbed.at(-1) ?? -15)];
    }, []);
    expect(Math.max(...heights.slice(1).map((y, index) => y - (heights[index] ?? y)))).toBeLessThan(0.35);
    expect(heights.at(-1)).toBeCloseTo(-13.1, 2);
  });

  it("is closed by its parapet on the side of the lawn", () => {
    expect(world.isBlocked(-202, -250.4, -15)).toBe(true);
    expect(world.isBlocked(-192, -253, -13.1)).toBe(true);
  });
});
