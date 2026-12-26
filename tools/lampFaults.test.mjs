import { describe, expect, it } from "vitest";
import { lampFaults } from "./lampFaults.mjs";

const SEEN = { name: "The main walk", lamps: [[10, 3], [10, -3]] };
const WALK = { width: 2.6, points: [[0, 0], [40, 0]] };
const at = (x, z) => ({ x, z });

describe("lamps where they really stand", () => {
  it("passes lamps drawn where they were seen", () => {
    expect(lampFaults({ drawn: [at(10.5, 3), at(10, -3.4)], cases: [SEEN], walks: [WALK] })).toEqual([]);
  });

  it("reports a lamp nobody saw", () => {
    const faults = lampFaults({ drawn: [at(10, 3), at(10, -3), at(30, 3)], cases: [SEEN], walks: [WALK] });
    expect(faults).toEqual([expect.stringMatching(/30,3.*no photo/)]);
  });

  it("reports a lamp that was seen and is not drawn", () => {
    expect(lampFaults({ drawn: [at(10, 3)], cases: [SEEN], walks: [WALK] })).toEqual([expect.stringMatching(/The main walk.*10,-3/)]);
  });

  it("reports a lamp in the way of walkers, even one that was seen, because then it was measured wrong", () => {
    const cases = [{ name: "Wrong", lamps: [[20, 0.4]] }];
    expect(lampFaults({ drawn: [at(20, 0.4)], cases, walks: [WALK] })).toEqual([expect.stringMatching(/20,0\.4.*in the way/)]);
  });

  it("lets a lamp stand on a plaza, which the map draws as a closed line", () => {
    const plaza = { kind: "pedestrian", width: 5, points: [[0, 0], [20, 0], [20, 20], [0, 0]] };
    expect(lampFaults({ drawn: [at(10, 0.5)], cases: [{ name: "Plaza", lamps: [[10, 0.5]] }], walks: [plaza] })).toEqual([]);
  });

  it("does not let one lamp answer for two that were seen", () => {
    const close = { name: "Pair", lamps: [[10, 3], [11, 3]] };
    expect(lampFaults({ drawn: [at(10.5, 3)], cases: [close], walks: [] })).toHaveLength(1);
  });

  describe("beside a drop", () => {
    const footAt = (x) => (x < 0 ? -3 : -0.8);
    const terrace = (lamp, level) => [{ name: "Terrace", lamps: [lamp], ...(level === undefined ? {} : { level }) }];

    it("reports a lamp that landed on the wrong side of the wall", () => {
      expect(lampFaults({ drawn: [at(-0.7, 5)], cases: terrace([-0.7, 5], -0.8), walks: [], footAt })).toEqual([expect.stringMatching(/-0\.7,5.*foot at -3.*seen at -0\.8/)]);
    });

    it("asks for the level when the drop is nearer than a photo can measure", () => {
      expect(lampFaults({ drawn: [at(0.8, 5)], cases: terrace([0.8, 5]), walks: [], footAt })).toEqual([expect.stringMatching(/0\.8,5.*drop.*level/)]);
    });

    it("passes a lamp on the level where it was seen, and one far from the drop", () => {
      expect(lampFaults({ drawn: [at(0.8, 5)], cases: terrace([0.8, 5], -0.8), walks: [], footAt })).toEqual([]);
      expect(lampFaults({ drawn: [at(9, 5)], cases: terrace([9, 5]), walks: [], footAt })).toEqual([]);
    });
  });

  it("passes a school with no lamps", () => {
    expect(lampFaults({ drawn: [], cases: [], walks: [WALK] })).toEqual([]);
  });
});
