import { describe, expect, it } from "vitest";
import { heightTable, readBox } from "./heightTable.mjs";

const box = { west: 0, north: 10, east: 4, south: 12 };

describe("the table of ground heights", () => {
  it("has a column for every step to the east and a row for every step to the south", () => {
    const rows = heightTable({ box, step: 2, drawnAt: (x, z) => x + z / 10, mapAt: (x, z) => x + z / 10 });
    expect(rows.map((row) => row.trim().split(/\s+/))).toEqual([["0", "2", "4"], ["10", "1.0", "3.0", "5.0"], ["12", "1.2", "3.2", "5.2"]]);
  });

  it("marks where the drawn ground leaves the heights of the map, because it only bends every 2 m", () => {
    const [, row] = heightTable({ box, step: 2, drawnAt: () => 0, mapAt: (x) => (x === 2 ? 0.5 : 0.1) });
    expect(row.trim().split(/\s+/)).toEqual(["10", "0.0", "0.0!", "0.0"]);
  });

  it("refuses a box that is empty or upside down", () => {
    expect(readBox("-10,-20,5,8")).toEqual({ west: -10, north: -20, east: 5, south: 8 });
    expect(() => readBox("5,8,-10,-20")).toThrow("west,north,east,south");
    expect(() => readBox("1,2,3")).toThrow("west,north,east,south");
  });
});
