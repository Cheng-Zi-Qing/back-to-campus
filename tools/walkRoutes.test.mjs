import { describe, expect, it } from "vitest";
import { stretchesTo, walksFrom } from "./walkRoutes.mjs";

const line = (points, tunnel = false) => ({ points, tunnel });

describe("the walks that lead to every place", () => {
  const lines = [line([[0, 0], [10, 0], [20, 0]]), line([[10, 0], [10, 30]]), line([[0, 0], [0, 40], [20, 40], [20, 0]]), line([[500, 0], [500, 10]])];

  it("takes the shortest way and lists each stretch once", () => {
    const { stretches, cutOff } = stretchesTo([{ name: "Hall", spot: [21, 1] }, { name: "Gym", spot: [10, 31] }], walksFrom([0, 0], lines));
    expect(stretches).toHaveLength(3);
    expect(stretches).toContainEqual({ from: [10, 0], to: [20, 0] });
    expect(cutOff).toEqual([]);
  });

  it("names a place that no walk leads to, and does not use tunnels", () => {
    const { cutOff } = stretchesTo([{ name: "Island", spot: [500, 5] }], walksFrom([0, 0], [...lines, line([[20, 0], [500, 0]], true)]));
    expect(cutOff).toEqual(["Island"]);
  });
});
