import { describe, expect, it } from "vitest";
import { earthFaults } from "./earthwork";

const house = { name: "Hall", ring: [[0, 0], [20, 0], [20, 12], [0, 12]] as const };
const isUnder = (x: number, z: number, spare = 0): boolean => x > -spare && x < 20 + spare && z > -spare && z < 12 + spare;

describe("the earth around a building", () => {
  it("reports earth that stands higher under a building than anywhere around it, and the bank it pushes out", () => {
    const faults = earthFaults([house], (x, z) => (isUnder(x, z, 1) ? 9 : 0));
    expect(faults.map(({ kind }) => kind)).toEqual(["heap", "bank"]);
    expect(faults[0]).toMatchObject({ name: "Hall", rise: 9 });
  });

  it("accepts a building on a slope, one on a hill top and one with a cellar", () => {
    expect(earthFaults([house], (x) => x * 0.3)).toEqual([]);
    expect(earthFaults([house], (x, z) => -0.02 * Math.hypot(x - 10, z - 6))).toEqual([]);
    expect(earthFaults([house], (x, z) => (isUnder(x, z) ? -3 : 0))).toEqual([]);
  });

  it("tells where the low ground of a bank is, so that a pit dug on purpose can be recognized", () => {
    const bank = earthFaults([house], (x, z) => (isUnder(x, z, 1.9) ? 0 : -5)).find(({ kind }) => kind === "bank");
    expect(bank?.kind).toBe("bank");
    expect(isUnder(bank?.low?.x ?? 0, bank?.low?.z ?? 0, 2)).toBe(false);
  });

  it("reports a wall whose foot hangs above the ground", () => {
    expect(earthFaults([{ ...house, foot: -1 }], (x) => -0.3 * x)).toMatchObject([{ kind: "gap", name: "Hall" }]);
    expect(earthFaults([{ ...house, foot: -8 }], (x) => -0.3 * x)).toEqual([]);
  });

  it("does not take the ground of a joined neighbor for the surroundings", () => {
    const wing = { name: "Wing", ring: [[20, 0], [40, 0], [40, 12], [20, 12]] as const };
    const faults = earthFaults([house, wing], (x, z) => (isUnder(x, z) || (x >= 20 && x < 41 && z > -1 && z < 13) ? 5 : 0));
    expect(new Set(faults.map(({ name }) => name))).toEqual(new Set(["Hall", "Wing"]));
  });
});
