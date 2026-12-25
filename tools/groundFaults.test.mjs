import { describe, expect, it } from "vitest";
import { lightnessOf, lookOf, mixedUp } from "./groundFaults.mjs";

describe("kinds of ground that cannot be told apart", () => {
  it("measures lightness from black to white", () => {
    expect(lightnessOf([[0, 0, 0]])).toBeCloseTo(0, 0);
    expect(lightnessOf([[255, 255, 255]])).toBeCloseTo(100, 0);
  });

  it("takes the middle patch, so that a few in the shade do not count", () => {
    expect(lookOf([[[0, 0, 0]], [[180, 180, 180]], [[182, 182, 182]]])).toBeCloseTo(lightnessOf([[180, 180, 180]]));
    expect(lookOf([])).toBeUndefined();
  });

  it("reports road and walk of one color, and passes when they are apart or missing", () => {
    expect(mixedUp({ road: 71, walk: 73, yard: 60 })).toEqual([expect.stringMatching("road and walk look the same")]);
    expect(mixedUp({ road: 62, walk: 73, yard: 64 })).toEqual([]);
    expect(mixedUp({ road: 62, walk: 73, yard: undefined })).toEqual([]);
  });
});
