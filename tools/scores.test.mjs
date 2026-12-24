import { describe, expect, it } from "vitest";
import { isStalled, scoreOf, totalOf, verdict, worseThan, worstFaults } from "./scores.mjs";

const fault = (points) => ({ kind: "missing", x: 1, z: 2, area: 10, scanned: 3, modelled: 0, is_thin: false, points });
const kept = (points, rules = "a") => ({ rules, places: Object.fromEntries(Object.entries(points).map(([id, value]) => [id, { faults: value === 0 ? [] : [fault(value)], placement: [] }])) });

describe("the score of a campus", () => {
  it("counts faults against the scan and faults of placement", () => {
    expect(scoreOf({ faults: [fault(100)], placement: [{}] })).toBeGreaterThan(100);
    expect(totalOf(kept({ hall: 100, library: 50 }))).toBe(150);
  });

  it("puts the worst fault of the campus first", () => {
    expect(worstFaults(kept({ hall: 100, library: 500 }))[0].id).toBe("library");
  });

  it("accepts a round that improved one place and hurt none", () => {
    expect(verdict(kept({ hall: 500, library: 50 }), kept({ hall: 20, library: 50 }), {})).toEqual({ was: 550, is: 70 });
  });

  it("refuses a round that damaged another place, even when the total went down", () => {
    const [before, now] = [kept({ hall: 500, library: 50 }), kept({ hall: 20, library: 200 })];
    expect(worseThan(before, now)).toEqual([{ id: "library", was: 50, is: 200 }]);
    expect(verdict(before, now, {}).refusal).toContain("library 50 -> 200");
  });

  it("refuses a round without improvement unless the reason is given", () => {
    const same = kept({ hall: 100 });
    expect(verdict(same, same, {}).refusal).toContain("did not improve");
    expect(verdict(same, same, { unmeasured: "new window frames" })).toEqual({ was: 100, is: 100 });
  });

  it("refuses to compare scores that were made with different checks", () => {
    expect(verdict(kept({ hall: 100 }, "a"), kept({ hall: 10 }, "b"), {}).refusal).toContain("checks changed");
    expect(verdict(undefined, kept({ hall: 10 }), {}).refusal).toContain("no kept score");
  });

  it("notices two rounds in a row without progress", () => {
    const round = (was, is) => ({ score: { was, is } });
    expect(isStalled([round(9, 9), round(9, 9)])).toBe(true);
    expect(isStalled([round(9, 9), round(9, 5)])).toBe(false);
    expect(isStalled([round(9, 9)])).toBe(false);
  });
});
