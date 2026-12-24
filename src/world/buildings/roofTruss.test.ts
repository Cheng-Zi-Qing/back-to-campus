import { describe, expect, it } from "vitest";
import { isInsideRing } from "../rings";
import { createWriter } from "./meshWriter";
import { planRoofTruss, writeRoofTruss } from "./roofTruss";

const ring: [number, number][] = [[0, 0], [60, 0], [60, 40], [0, 40]];
const truss = { module: 10, height: 6, tint: "#6b4634" };

describe("an exposed roof truss", () => {
  const beams = planRoofTruss({ ring, roofTop: 12, truss });

  it("stands on the roof and rises to its full height", () => {
    const heights = beams.flatMap(({ from, to }) => [from[1], to[1]]);
    expect(Math.min(...heights)).toBeCloseTo(12, 6);
    expect(Math.max(...heights)).toBeCloseTo(18, 6);
  });

  it("stays above its own roof", () => {
    for (const [x, , z] of beams.flatMap(({ from, to }) => [from, to])) expect(isInsideRing(ring, x, z)).toBe(true);
  });

  it("carries every peak on four legs and ties neighbouring peaks together", () => {
    const legs = beams.filter(({ from, to }) => from[1] !== to[1]);
    const ties = beams.filter(({ from, to }) => from[1] === to[1]);
    const peaks = new Set(legs.map(({ to }) => to.join()));
    expect(peaks.size).toBeGreaterThan(6);
    expect(legs).toHaveLength(peaks.size * 4);
    expect(ties.length).toBeGreaterThan(peaks.size);
  });

  it("draws each beam as four sides", () => {
    const writer = createWriter();
    writeRoofTruss(writer, beams, truss.tint);
    expect(writer.geometry()?.getAttribute("position").count).toBe(beams.length * 16);
  });

  it("is left out where the roof is too small for one bay", () => {
    expect(planRoofTruss({ ring: [[0, 0], [8, 0], [8, 8], [0, 8]], roofTop: 5, truss })).toEqual([]);
  });
});
