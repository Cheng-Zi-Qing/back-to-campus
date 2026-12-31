import * as fc from "fast-check";
import { Object3D } from "three";
import { describe, expect, it } from "vitest";
import { createGrowth } from "./growth";

const viewer = { x: 0, z: 0 };
const spot = fc.record({ x: fc.integer({ min: -900, max: 900 }), z: fc.integer({ min: -900, max: 900 }), reach: fc.integer({ min: 0, max: 100 }) });

function growing(spots: readonly Readonly<{ x: number; z: number; reach: number }>[]) {
  const built: number[] = [];
  const clock = { milliseconds: 0 };
  const growth = createGrowth(spots.map((place, index) => ({ ...place, build: () => { built.push(index); clock.milliseconds += 10; return [new Object3D()]; } })), { place: () => undefined, now: () => clock.milliseconds });
  return { growth, built };
}

const gapOf = ({ x, z, reach }: Readonly<{ x: number; z: number; reach: number }>): number => Math.hypot(x, z) - reach;

describe("growing the campus outward", () => {
  it("builds exactly what reaches into the first view", async () => {
    await fc.assert(fc.property(fc.array(spot), (spots) => {
      const { growth, built } = growing(spots);
      growth.growWithin(viewer, 300);
      expect([...built].sort((a, b) => a - b)).toEqual(spots.flatMap((place, index) => (gapOf(place) < 300 ? [index] : [])));
    }));
  });

  it("builds the first view in steps and lets the page breathe between them", async () => {
    await fc.assert(fc.asyncProperty(fc.array(spot), async (spots) => {
      const { growth, built } = growing(spots);
      const steps: number[] = [];
      await growth.growNearby(viewer, { meters: 300, milliseconds: 15, breathe: async () => { steps.push(built.length); } });
      expect([...built].sort((a, b) => a - b)).toEqual(spots.flatMap((place, index) => (gapOf(place) < 300 ? [index] : [])));
      expect(steps.every((count, index) => count - (steps[index - 1] ?? 0) <= 2)).toBe(true);
    }));
  });

  it("builds everything once, nearest first", async () => {
    await fc.assert(fc.property(fc.array(spot), (spots) => {
      const { growth, built } = growing(spots);
      for (let frame = 0; frame <= spots.length; frame++) growth.growFor(viewer, 15);
      expect(growth.isDone()).toBe(true);
      expect(new Set(built).size).toBe(spots.length);
      const gaps = built.map((index) => gapOf(spots[index] ?? { x: 0, z: 0, reach: 0 }));
      expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    }));
  });

  it("stops once the time for this frame is used", () => {
    const { growth, built } = growing(Array.from({ length: 9 }, (_, x) => ({ x, z: 0, reach: 0 })));
    growth.growFor(viewer, 25);
    expect(built).toHaveLength(3);
  });

  it("follows the viewer to a new place", () => {
    const { growth, built } = growing([{ x: 0, z: 0, reach: 0 }, { x: 800, z: 0, reach: 0 }]);
    growth.growFor({ x: 790, z: 0 }, 5);
    expect(built).toEqual([1]);
  });

  it("is not done while more is on its way, and builds what arrives", () => {
    const { growth, built } = growing([{ x: 0, z: 0, reach: 0 }]);
    const deliver = growth.awaitMore();
    growth.growFor(viewer, 100);
    expect(growth.isDone()).toBe(false);
    deliver([{ x: 5, z: 0, reach: 0, build: () => { built.push(99); return []; } }]);
    expect(growth.isDone()).toBe(false);
    growth.growFor(viewer, 100);
    expect(built).toEqual([0, 99]);
    expect(growth.isDone()).toBe(true);
  });
});
