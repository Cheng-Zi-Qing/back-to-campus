import { describe, expect, it } from "vitest";
import { WORTH_FIXING, isStalled, plainBuildings, scoreOf, totalOf, verdict, worseThan, worstFaults } from "./scores.mjs";

const fault = (points) => ({ kind: "missing", x: 1, z: 2, area: 10, scanned: 3, modelled: 0, is_thin: false, points });
const kept = (points, rules = "a") => ({ rules, places: Object.fromEntries(Object.entries(points).map(([id, value]) => [id, { faults: value === 0 ? [] : [fault(value)], placement: [] }])) });

describe("the score of a campus", () => {
  it("counts faults against the scan and faults of placement", () => {
    expect(scoreOf({ faults: [fault(100)], placement: [{}] })).toBeGreaterThan(100);
    expect(totalOf(kept({ hall: 100, library: 50 }))).toBe(150);
  });

  it("counts a way that cannot be walked as worth a round of its own", () => {
    const blocked = { rules: "a", places: { ways: { faults: [], placement: [{ kind: "a wall across the walk", x: 1, z: 2, detail: "footway" }] } } };
    expect(worstFaults(blocked)[0].points).toBeGreaterThanOrEqual(WORTH_FIXING);
    expect(totalOf(blocked)).toBe(worstFaults(blocked)[0].points);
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

  it("counts the school's buildings that nobody has made by hand yet", () => {
    const building = (name, isUniversity, isLandmark) => ({ name, isUniversity, isLandmark });
    expect(plainBuildings([building("Hall", true, false), building("Library", true, true), building("Shop", false, false)])).toEqual(["Hall"]);
  });

  it("accepts a building made by hand as progress, although the score only sees volumes", () => {
    const before = { ...kept({ hall: 100 }), plain: ["Library", "Gym"] };
    const now = { ...kept({ hall: 100, library: 0 }), plain: ["Gym"] };
    expect(verdict(before, now, {})).toEqual({ was: 100, is: 100, plain: { was: 2, is: 1 } });
    expect(verdict(before, { ...now, plain: ["Library", "Gym"] }, {}).refusal).toContain("did not improve");
    expect(isStalled([{ score: { was: 9, is: 9 } }, { score: { was: 9, is: 9 }, plain: { was: 2, is: 1 } }])).toBe(false);
  });

  it("accepts fewer paper-thin sheets as progress and refuses more of them", () => {
    const [before, now] = [{ ...kept({ hall: 100 }), sheets: 41 }, { ...kept({ hall: 100 }), sheets: 35 }];
    expect(verdict(before, now, {})).toMatchObject({ was: 100, is: 100, sheets: { was: 41, is: 35 } });
    expect(verdict(now, before, { unmeasured: "new window frames" }).refusal).toContain("35 -> 41");
    expect(verdict(kept({ hall: 100 }), now, {}).refusal).toContain("did not improve");
    expect(isStalled([{ score: { was: 9, is: 9 } }, { score: { was: 9, is: 9 }, sheets: { was: 41, is: 35 } }])).toBe(false);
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
