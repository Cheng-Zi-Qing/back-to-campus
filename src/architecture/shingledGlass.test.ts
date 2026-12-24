import { describe, expect, it } from "vitest";
import { paneGrid } from "./shingledGlass";

describe("shingled glass", () => {
  it("fills the wall from the sill to a sloping top with no gaps", () => {
    const panes = paneGrid({ width: 12, bottom: 2, rows: 5, columns: 4, tops: [12, 14] });
    expect(panes).toHaveLength(20);
    expect(Math.min(...panes.map(({ lowLeft }) => lowLeft))).toBeCloseTo(2);
    expect(panes[4]?.highLeft).toBeCloseTo(12);
    expect(panes[19]?.highRight).toBeCloseTo(14);
    expect(panes[5]?.left).toBeCloseTo(panes[0]?.right ?? NaN);
    expect(panes[1]?.lowRight).toBeCloseTo(panes[0]?.highRight ?? NaN);
  });
});
