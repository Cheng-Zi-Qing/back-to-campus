import { describe, expect, it } from "vitest";
import { drawnHeight, slumpedCells } from "./drawnGround";

const pit = (x: number, z: number): number => (x >= 4 && x <= 6 && z >= 4 && z <= 6 ? -2 : 0);
const area = { west: 0, east: 12, north: 0, south: 12 };

describe("the ground as it is drawn, in cells of two meters", () => {
  it("slumps one whole cell beyond the edge of a pit", () => {
    const cells = slumpedCells(pit, { area, level: 0, least: 0.15 });
    expect(Math.min(...cells.map(({ west }) => west))).toBe(2);
    expect(Math.max(...cells.map(({ east }) => east))).toBe(8);
    expect(cells).toHaveLength(9);
  });

  it("lies on a straight line between the corners of a cell, whatever the finer ground does", () => {
    const step = (x: number): number => (x >= 4 ? 6 : 0);
    expect([2, 3, 3.5, 4].map((x) => drawnHeight(step)(x, 5))).toEqual([0, 3, 4.5, 6]);
  });

  it("finds nothing on level ground", () => {
    expect(slumpedCells(() => 0.1, { area, level: 0, least: 0.15 })).toEqual([]);
  });
});
