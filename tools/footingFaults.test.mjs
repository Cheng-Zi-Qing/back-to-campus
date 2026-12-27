import { describe, expect, it } from "vitest";
import { describeFooting, stoodOn, wrongFootings } from "./footingFaults.mjs";

const COLUMNS = 20;
const field = (gapAt) => ({ gaps: Array.from({ length: COLUMNS * COLUMNS }, (_, cell) => gapAt(cell % COLUMNS, Math.floor(cell / COLUMNS))), columns: COLUMNS, west: 100, north: 50, cellMeters: 1 });

describe("what is drawn underfoot", () => {
  it("is reported once where a whole field lies above the feet", () => {
    const [fault, ...others] = wrongFootings(field((x, z) => (x > 4 && z > 4 ? 0.39 : 0)));
    expect(others).toEqual([]);
    expect(fault).toMatchObject({ gap: 0.39, area: 225 });
    expect(describeFooting(fault)).toContain("feet sink into");
  });

  it("is reported where the feet hang above it", () => {
    const faults = wrongFootings(field(() => -0.2));
    expect(faults).toHaveLength(1);
    expect(describeFooting(faults[0])).toContain("feet hang above");
  });

  it("is fine where it agrees with the feet, and beside small or tall things", () => {
    expect(wrongFootings(field(() => 0.03))).toEqual([]);
    expect(wrongFootings(field((x, z) => (x < 4 && z < 4 ? 0.4 : 0)))).toEqual([]);
    expect(wrongFootings(field(() => 6))).toEqual([]);
  });

  it("is not reported for a slope or a row of steps that only passes through the range", () => {
    expect(wrongFootings(field((x) => x * 0.1))).toEqual([]);
  });

  it("is fine where a deck carries the feet as high as it is drawn", () => {
    const [fault] = wrongFootings(field(() => 0.3));
    expect(stoodOn(fault, () => 0)).toEqual([]);
    expect(stoodOn(fault, () => 0.3)).toHaveLength(1);
  });
});
