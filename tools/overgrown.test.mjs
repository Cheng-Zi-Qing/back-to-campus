import { describe, expect, it } from "vitest";
import { overgrownFloors } from "./overgrownFaults.mjs";

const field = ({ gap, isLawn = () => true }) => ({ columns: 6, west: 10, north: 20, cellMeters: 1, gaps: Array(36).fill(gap), lawn: Array.from({ length: 36 }, (_, cell) => isLawn(cell)) });

describe("grass coming through a floor", () => {
  it("finds a floor laid lower over a lawn than the blades are high", () => {
    const [fault, ...others] = overgrownFloors(field({ gap: 0.04 }));
    expect(others).toEqual([]);
    expect(fault).toMatchObject({ area: 36, span: { x: [10, 16], z: [20, 26] } });
    expect(fault.x).toBeGreaterThan(10);
    expect(fault.z).toBeGreaterThan(20);
  });

  it("lets the lawn itself, a floor above the blades and a floor on paving be", () => {
    expect(overgrownFloors(field({ gap: 0 }))).toEqual([]);
    expect(overgrownFloors(field({ gap: 0.09 }))).toEqual([]);
    expect(overgrownFloors(field({ gap: 0.04, isLawn: () => false }))).toEqual([]);
  });

  it("does not report a few blades at an edge", () => {
    expect(overgrownFloors(field({ gap: 0.04, isLawn: (cell) => cell < 3 }))).toEqual([]);
  });
});
