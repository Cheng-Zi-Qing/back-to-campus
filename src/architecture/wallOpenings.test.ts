import { describe, expect, it } from "vitest";
import { wallGeometry } from "./parts";

const wallWith = (x: number, bottom = 1) => () => wallGeometry({ width: 6, bottom: 0, top: 4, reveal: 0.2, openings: [{ x, bottom, width: 2, height: 1.5 }] });

describe("openings of a wall", () => {
  it("may reach the edges of the wall", () => {
    expect(wallWith(1)).not.toThrow();
    expect(wallWith(5, 2.5)).not.toThrow();
  });
  it("may not stick out past either end, where their reveal would hang in the air", () => {
    expect(wallWith(0.5)).toThrow("past the end of a wall 6.00 m wide");
    expect(wallWith(5.5)).toThrow("past the end of a wall 6.00 m wide");
  });
});
