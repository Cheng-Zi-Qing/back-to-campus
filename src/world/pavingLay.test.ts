import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { layAt, planPavingLay, SLAB_METERS } from "./pavingLay";

const AREA = { west: -100, east: 100, north: -100, south: 100 };
const walk = (points: [number, number][], width = 2.6): Parameters<typeof planPavingLay>[0][number] => ({ kind: "footway", surface: null, bridge: false, tunnel: false, width, points });

describe("paving lay", () => {
  it("lays plain ground square to the map", () => {
    expect(layAt(planPavingLay([], AREA), AREA, [10, 10])).toMatchObject({ angle: 0, phase: 0 });
  });

  it("turns the slabs with the walk and puts a joint on its edge", async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: Math.PI, noNaN: true }), fc.double({ min: 1.5, max: 6, noNaN: true }), (turn, width) => {
      const [alongX, alongZ] = [Math.cos(turn), Math.sin(turn)];
      const { angle, slab, phase } = layAt(planPavingLay([walk([[20 - alongX * 30, 5 - alongZ * 30], [20 + alongX * 30, 5 + alongZ * 30]], width)], AREA), AREA, [20, 5]);
      expect(Math.abs(Math.sin(angle - turn))).toBeLessThan(0.001);
      const [edgeX, edgeZ] = [20 - Math.sin(angle) * (width / 2), 5 + Math.cos(angle) * (width / 2)];
      const joints = (edgeZ * Math.cos(angle) - edgeX * Math.sin(angle) + phase) / slab;
      expect(Math.abs(joints - Math.round(joints))).toBeLessThan(0.06);
    }), { numRuns: 60 });
  });

  it("keeps slabs near their usual size", () => {
    for (const width of [1.2, 2.4, 2.6, 4, 7]) expect(layAt(planPavingLay([walk([[-20, 0], [20, 0]], width)], AREA), AREA, [0, 0]).slab).toBeGreaterThan(SLAB_METERS * 0.6);
  });

  it("gives a spot between two walks to the nearer one and leaves the lawn beyond alone", () => {
    const lay = planPavingLay([walk([[-50, 0], [50, 0]]), walk([[-50, -53], [50, 47]])], AREA);
    expect(layAt(lay, AREA, [-40, 1]).angle).toBeCloseTo(0, 3);
    expect(layAt(lay, AREA, [40, 37]).angle).toBeCloseTo(Math.PI / 4, 3);
    expect(layAt(lay, AREA, [-40, 30]).angle).toBe(0);
  });

  it("lays walks that run side by side or meet square on one grid", () => {
    const lay = planPavingLay([walk([[-60, 0], [60, 0]]), walk([[-20, 5.3], [30, 5.9]], 3), walk([[10, 0], [10, 40]], 2)], AREA);
    const grid = layAt(lay, AREA, [-40, 0.5]);
    expect(layAt(lay, AREA, [5, 6.5])).toEqual(grid);
    expect(layAt(lay, AREA, [10, 25])).toEqual(grid);
  });

  it("keeps the slabs of a long walk along it even when a neighbor runs four degrees off", () => {
    const four = (4 * Math.PI) / 180;
    const lay = planPavingLay([walk([[-80, 0], [80, 0]]), walk([[-40, 5], [-40 + 80 * Math.cos(four), 5 + 80 * Math.sin(four)]])], AREA);
    expect(layAt(lay, AREA, [30, 9.9]).angle).toBeCloseTo(four, 3);
  });

  it("does not share a grid between walks far from each other", () => {
    const lay = planPavingLay([walk([[-50, -60], [50, -60]]), walk([[-40, 60.7], [40, 60.7]])], AREA);
    expect(layAt(lay, AREA, [0, 60.5]).phase).not.toBeCloseTo(layAt(lay, AREA, [0, -60.5]).phase, 1);
  });
});
