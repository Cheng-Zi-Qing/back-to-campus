import { describe, expect, it } from "vitest";
import { dormerRows } from "./dormers";

const range = (x: number, z: number, isAcross: boolean): Readonly<{ rect: { x: number; z: number; alongX: number; alongZ: number; length: number; width: number }; rise: number }> =>
  ({ rect: { x, z, alongX: isAcross ? 1 : 0, alongZ: isAcross ? 0 : 1, length: 60, width: 14 }, rise: 4 });
const court = { building: { roofForm: undefined, street: [100, 0] as [number, number] }, roof: [range(30, 0, false), range(0, 30, true), range(0, -30, true)] };

describe("rows of dormers", () => {
  it("runs a long row round every range of a courtyard hall, looking outward", () => {
    const rows = dormerRows(court, { count: 12, width: 1.5, height: 1.3 });
    expect(rows.map(({ dormers }) => dormers.count)).toEqual([12, 12, 12]);
    expect(rows[1]?.street?.[1]).toBeGreaterThan(30);
    expect(rows[2]?.street?.[1]).toBeLessThan(-30);
  });

  it("keeps the few dormers of a house on its main roof", () => {
    expect(dormerRows(court, { count: 2, width: 1.5, height: 1.3 })).toHaveLength(1);
  });

  it("is empty without dormers", () => {
    expect(dormerRows(court, undefined)).toEqual([]);
  });
});
