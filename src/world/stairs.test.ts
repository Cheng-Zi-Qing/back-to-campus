import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { planStairs } from "./stairs";

const line = { kind: "steps", bridge: false, tunnel: false, width: 2.8, points: [[0, 0], [0, 6]] as [number, number][] };
const slope = (rise: number) => (_: number, z: number): number => (rise * Math.min(6, Math.max(0, z))) / 6;

describe("stairs on slopes", () => {
  it("has treads that cover the slope without floating more than one riser above it", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.4, max: 4, noNaN: true }), (rise) => {
      const [flight] = planStairs({ lines: [line], buildings: [], terrainCuts: [] }, slope(rise));
      return (flight?.treads ?? []).length > 1 && (flight?.treads ?? []).every(({ from, to, top }) => {
        const [low, high] = [slope(rise)(0, from.z), slope(rise)(0, to.z)];
        return top > high && top - low < 0.165 * 2 + 0.04 + rise / 45;
      });
    }));
  });

  it("leaves level paths alone", () => {
    expect(planStairs({ lines: [line], buildings: [], terrainCuts: [] }, () => 3)).toEqual([]);
  });

  it("leaves out steps replaced by a hand-built terrace or hidden in a building", () => {
    const ring: [number, number][] = [[-2, 2], [2, 2], [2, 4], [-2, 4]];
    expect(planStairs({ lines: [line], buildings: [], terrainCuts: [ring] }, slope(2))).toEqual([]);
    expect(planStairs({ lines: [line], buildings: [{ ring }], terrainCuts: [] }, slope(2))).toEqual([]);
  });
});
