import { describe, expect, it } from "vitest";
import { openDoorSpots } from "./recessedEntrance";
import type { RecessedEntrance } from "./recessedEntrance";

const ENTRANCE: RecessedEntrance = {
  front: { start: { x: 10, z: 0 }, end: { x: 0, z: 0 } }, sideWall: [[0, 0], [2, 4]],
  floor: 0, doorHead: 2.5, panelTop: 4, glassTop: 6, top: 8, upperDepth: 3, doorDepth: 4, doorPairs: 2, wall: "brick", isOpen: true,
};
const stepsBetween = (entrance: RecessedEntrance): number => {
  const [first, second] = openDoorSpots(entrance);
  return Math.abs((second?.x ?? 0) - (first?.x ?? 0));
};

describe("the doors of a recessed entrance", () => {
  it("share the width evenly", () => {
    expect(openDoorSpots(ENTRANCE)).toHaveLength(ENTRANCE.doorPairs);
    expect(stepsBetween(ENTRANCE)).toBeCloseTo(4);
  });

  it("stand where a photo shows them when their places are given", () => {
    expect(stepsBetween({ ...ENTRANCE, doorsAt: [5, 7.1] })).toBeCloseTo(2.1);
  });
});
