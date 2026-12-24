import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createWalkWorld } from "../../../src/world/surface";
import { createHeightGrid } from "../../../src/world/heightGrid";
import { buildFootbridge, footbridgeDecks, footbridgeWalls, girderDepth } from "./footbridge";

const AREA = { west: -400, east: -180, north: -300, south: -220 };
const ground = createHeightGrid(AREA, new Int16Array(220 * 80).fill(-1500));
const world = createWalkWorld(ground, footbridgeWalls.map((ring) => ({ ring })), footbridgeDecks);

function walk(path: readonly (readonly [number, number])[]): number[] {
  const steps = path.slice(1).flatMap(([x1, z1], index) => {
    const [x0, z0] = path[index] ?? [x1, z1];
    const count = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
    return Array.from({ length: count + 1 }, (_, part) => [x0 + ((x1 - x0) * part) / count, z0 + ((z1 - z0) * part) / count] as const);
  });
  return steps.reduce<number[]>((heights, [x, z]) => {
    expect(world.isBlocked(x, z, heights.at(-1) ?? -15), `blocked at ${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
    return [...heights, world.surfaceAt(x, z, heights.at(-1) ?? -15)];
  }, []);
}
const largestStep = (heights: readonly number[]): number => Math.max(...heights.slice(1).map((y, index) => Math.abs(y - (heights[index] ?? y))));

describe("the footbridge beside Iowa Memorial Union", () => {
  it.each([["north", -267.4], ["south", -251.4]])("can be walked from the ground on the %s side up the steps and across the river", (_, z) => {
    const heights = walk([[-209.2, z], [-209.2, -259.4], [-217, -259.2], [-282, -259.8], [-348, -260.4]]);
    expect(largestStep(heights)).toBeLessThan(0.35);
    expect(Math.max(...heights)).toBeCloseTo(-12.4, 1);
  });

  it("can be reached by the ramp without a step", () => {
    const heights = walk([[-212, -268.35], [-230, -268.35], [-230, -259.4]]);
    expect(largestStep(heights)).toBeLessThan(0.35);
    expect(heights.at(-1)).toBeCloseTo(-13, 1);
  });

  it("has girders that are deep at the piers and shallow in the middle of the river", () => {
    expect(girderDepth(-282)).toBeLessThan(girderDepth(-256));
  });

  it("stays a light model with no broken points", () => {
    const parts = [...buildFootbridge().values()];
    const corner = new Vector3();
    for (const part of parts) for (let index = 0; index < part.getAttribute("position").count; index++) expect(Number.isFinite(corner.fromBufferAttribute(part.getAttribute("position"), index).length())).toBe(true);
    expect(parts.reduce((sum, part) => sum + part.getAttribute("position").count / 3, 0)).toBeLessThan(40_000);
  });
});
