import { describe, expect, it } from "vitest";
import { indexRamps, KERB, planKerb } from "./kerbs";

const edge = [[5, 0], [5, 30]] as const;

describe("planKerb", () => {
  it("stands at full height away from crossings", () => {
    expect(planKerb(edge, indexRamps([])).every(({ rise }) => rise === KERB.rise)).toBe(true);
  });

  it("comes down to the street where a path crosses", () => {
    const stations = planKerb(edge, indexRamps([[5, 15, 2.6]]));
    const nearest = stations.reduce((best, station) => (Math.abs(station.z - 15) < Math.abs(best.z - 15) ? station : best));
    expect(nearest.rise).toBeCloseTo(KERB.lowered);
    expect(stations[0]?.rise).toBeCloseTo(KERB.rise);
  });

  it("leans away from the street", () => {
    expect(planKerb(edge, indexRamps([])).every(({ sideX }) => sideX === 1)).toBe(true);
  });
});
