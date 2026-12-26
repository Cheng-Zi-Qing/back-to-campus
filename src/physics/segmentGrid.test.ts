import { describe, expect, it } from "vitest";
import { gridOfSegments, meet } from "./segmentGrid";
import type { Segment } from "./segmentGrid";

const across: Segment = [[-1, 0], [1, 0]];

describe("the grid of walk segments", () => {
  it("finds the segments close by and leaves out the far ones", () => {
    const grid = gridOfSegments([[[0, -5], [0, 5]], [[500, 500], [510, 500]]]);
    expect(grid.near(across, 0)).toEqual([[[0, -5], [0, 5]]]);
  });

  it("finds a segment just over the border of a cell when a margin is given", () => {
    const grid = gridOfSegments([[[16.5, 0], [20, 0]]]);
    expect(grid.near([[14, 1], [15, 1]], 0)).toEqual([]);
    expect(grid.near([[14, 1], [15, 1]], 2)).toHaveLength(1);
  });

  it("knows whether two segments cross", () => {
    expect(meet(across, [[0, -1], [0, 1]])).toBe(true);
    expect(meet(across, [[3, -1], [3, 1]])).toBe(false);
  });
});
