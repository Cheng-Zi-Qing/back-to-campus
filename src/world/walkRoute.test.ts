import { describe, expect, it } from "vitest";
import { walkRoute } from "./walkRoute";

const worldOf = (surfaceAt: (x: number) => number, wallFrom = Number.POSITIVE_INFINITY) => ({ surfaceAt, isBlocked: (x: number) => x > wallFrom });

describe("walking along a route", () => {
  it("passes a ramp and tells the height at its end", () => {
    const { faults, endY } = walkRoute(worldOf((x) => x / 4), [[0, 0], [8, 0]], 0);
    expect(faults).toEqual([]);
    expect(endY).toBeCloseTo(2);
  });

  it("reports a bridge end that hangs above the ground", () => {
    expect(walkRoute(worldOf((x) => (x < 4 ? 3 : 0)), [[0, 0], [8, 0]], 3).faults).toMatchObject([{ what: "drop", meters: 3 }]);
  });

  it("reports a wall across the way", () => {
    expect(walkRoute(worldOf(() => 0, 7.9), [[0, 0], [8, 0]], 0).faults.map(({ what }) => what)).toEqual(["blocked"]);
  });
});
