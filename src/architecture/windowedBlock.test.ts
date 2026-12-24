import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gridOf } from "./windowedBlock";

const grid = { rows: [{ sill: 1, height: 2 }, { sill: 5, height: 2 }], bay: 3, width: 1.4, panes: [2, 2] as const };

describe("a grid of windows on a wall", () => {
  it("keeps every window inside the wall, evenly spaced from both ends", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.5, max: 80, noNaN: true }), (length) => {
      const edges = gridOf(grid, length).map(({ opening: { x, width } }) => [x - width / 2, x + width / 2] as const);
      if (edges.length === 0) return;
      const [left, right] = [Math.min(...edges.map(([low]) => low)), Math.max(...edges.map(([, high]) => high))];
      expect(left).toBeGreaterThanOrEqual(0.6 - 1e-9);
      expect(length - right).toBeCloseTo(left);
    }));
  });

  it("leaves a wall blank when no window fits", () => {
    expect(gridOf(grid, 2)).toEqual([]);
  });
});
