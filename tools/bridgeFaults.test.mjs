import { describe, expect, it } from "vitest";
import { bridgeEndFaults } from "./bridgeFaults.mjs";

const deck = { kind: "road", name: "Iowa Avenue", width: 10, points: [{ x: 0, y: 5, z: 0 }, { x: 40, y: 5, z: 0 }] };

describe("bridge ends", () => {
  it("accepts a deck that meets the ground on both banks", () => {
    expect(bridgeEndFaults([deck], () => 4.9)).toEqual([]);
  });

  it("reports the end where the ground has already dropped to the river", () => {
    expect(bridgeEndFaults([deck], ({ x }) => (x > 20 ? 1 : 5))).toMatchObject([{ name: "Iowa Avenue", x: 40, step: 4 }]);
  });

  it("reports a gap under only one edge of the road", () => {
    expect(bridgeEndFaults([deck], ({ x, z }) => (x < 20 && z > 3 ? 2 : 5))).toMatchObject([{ x: 0, step: 3 }]);
  });

  it("reports a deck that ends inside the bank", () => {
    expect(bridgeEndFaults([deck], ({ x }) => (x > 20 ? 6 : 5))).toMatchObject([{ x: 40, step: -1 }]);
  });

  it("accepts a landing in the air where a ramp turns onto the bridge", () => {
    const ramp = { kind: "path", name: null, width: 2, points: [{ x: 40, y: 5, z: 0 }, { x: 40, y: 0, z: 30 }] };
    expect(bridgeEndFaults([deck, ramp], ({ x, z }) => (x > 20 && z < 20 ? 0 : z > 20 ? 0 : 5))).toEqual([]);
  });
});
