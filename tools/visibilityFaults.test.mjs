import { describe, expect, it } from "vitest";
import { seenIn, visibilityFaults } from "./visibilityFaults.mjs";

const wanted = { look: "drawn", time: "sunset", leastMiddle: 25 };
const picture = (blackShare) => Array.from({ length: 100 }, (_, index) => (index < blackShare * 100 ? [20, 24, 40] : [90, 100, 140]));
const viewsWith = (blackShare) => Array.from({ length: 12 }, () => ({ place: "hall", facing: "north", ...seenIn(picture(blackShare)) }));

describe("what can be made out", () => {
  it("accepts views in which shapes can be told", () => {
    expect(visibilityFaults(viewsWith(0.1), wanted)).toEqual([]);
  });

  it("names the views that are nearly black", () => {
    const faults = visibilityFaults([...viewsWith(0.1), { place: "old hall", facing: "west", ...seenIn(picture(0.8)) }], wanted);
    expect(faults).toEqual(["drawn sunset: 80% cannot be made out from old hall, facing west"]);
  });

  it("reports a campus that is dark as a whole, even with nothing quite black", () => {
    const dim = Array.from({ length: 12 }, () => ({ place: "hall", facing: "north", ...seenIn(picture(0).map(() => [50, 54, 70])) }));
    expect(visibilityFaults(dim, wanted)[0]).toContain("too dark as a whole");
  });

  it("allows deep shade more often in the realistic look", () => {
    expect(visibilityFaults(viewsWith(0.35), { ...wanted, look: "real" })).toEqual([]);
    expect(visibilityFaults(viewsWith(0.35), wanted).length).toBeGreaterThan(0);
  });

  it("does not judge by a handful of views", () => {
    expect(visibilityFaults(viewsWith(0.1).slice(0, 3), wanted)[0]).toContain("only 3 views");
  });
});
