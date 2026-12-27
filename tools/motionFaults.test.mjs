import { describe, expect, it } from "vitest";
import { feelFaults, keysFrom, strayFaults, wheelFaults } from "./motionFaults.mjs";

const here = { x: 0, y: 0, z: 0, way: "foot" };
const around = { asked: false, ground: 0, isInBuilding: false, wasInBuilding: false };

describe("moving with random keys", () => {
  it("reports what must never happen, and nothing else", () => {
    expect(strayFaults(here, here, around)).toEqual([]);
    expect(strayFaults(here, { ...here, way: "hawk" }, around)).toEqual(["became a hawk unasked"]);
    expect(strayFaults(here, { ...here, way: "hawk" }, { ...around, asked: true })).toEqual([]);
    expect(strayFaults(here, { ...here, y: -1 }, around)).toEqual(["sank into the ground"]);
    expect(strayFaults(here, { ...here, y: 0.6 }, around)).toEqual(["was lifted in one tick"]);
    expect(strayFaults(here, here, { ...around, isInBuilding: true })).toEqual(["went into a building through its wall"]);
  });

  it("reports a wheel in the ground, but not a wheel beside a high ledge", () => {
    const wheel = { x: 0, y: 0, z: 0 };
    expect(wheelFaults([wheel], { spot: here, groundUnder: () => 0.005 })).toEqual([]);
    expect(wheelFaults([wheel], { spot: here, groundUnder: () => 0.05 })).toEqual(["a wheel of the board is in the ground"]);
    expect(wheelFaults([wheel], { spot: here, groundUnder: () => 0.6 })).toEqual([]);
  });

  it("presses keys that can be repeated from the same start", () => {
    const half = () => 0.5;
    expect(keysFrom(half)).toEqual(keysFrom(half));
  });

  it("knows how the board, the jump and the hawk should feel", () => {
    const good = { boardAfter: 12, boardTop: 13, stop: 15, jump: 0.44, hawk: 44 };
    expect(feelFaults(good)).toEqual([]);
    expect(feelFaults({ ...good, boardAfter: 6, jump: 3 })).toHaveLength(2);
  });
});
