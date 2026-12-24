import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { baysAlong } from "./bayWall";

describe("baysAlong", () => {
  it("sets a narrow bay between every two wide ones and one at each end", () => {
    const bays = baysAlong(26, { unit: 8.2, wide: 3.8, narrow: 1 });
    expect(bays.map(({ kind }) => kind)).toEqual(["end", "wide", "narrow", "wide", "narrow", "wide", "end"]);
  });

  it("is mirrored about the middle and never lets two bays touch", async () => {
    await fc.assert(fc.property(fc.double({ min: 7, max: 60, noNaN: true }), (width) => {
      const bays = baysAlong(width, { unit: 8.2, wide: 3.8, narrow: 1 });
      bays.forEach(({ x }, index) => expect(x + (bays.at(-1 - index)?.x ?? Number.NaN)).toBeCloseTo(width, 6));
      bays.slice(1).forEach((bay, index) => expect(bay.x - bay.width / 2).toBeGreaterThan((bays[index]?.x ?? 0) + (bays[index]?.width ?? 0) / 2));
      expect((bays[0]?.x ?? 0) - (bays[0]?.width ?? 0) / 2).toBeGreaterThan(0);
    }));
  });
});
