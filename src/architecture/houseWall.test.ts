import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addHouseWall } from "./houseWall";
import type { WindowStyle } from "./houseWall";
import { createMeshKit } from "./meshKit";

const style: WindowStyle = { window: { kind: "hung", lights: [1, 1], frame: "panel" }, trim: { material: "castStone", sill: { high: 0.1, past: 0.05 } } };
const partsOf = (side: "west" | "north") => {
  const kit = createMeshKit<FacadeMaterial>();
  addHouseWall(kit, { face: { side, at: 20 }, from: -10, to: -2, foot: 1, top: (along) => 8 - Math.abs(along + 6), bends: [-6], material: "redBrick", openings: [{ from: -9, to: -8, bottom: 2, top: 4, style }] });
  return kit.build();
};
const boxOf = (geometry: ReturnType<ReturnType<typeof partsOf>["get"]>) => {
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("a wall of a house", () => {
  it("stands on its face from one end to the other and follows its gable", () => {
    const west = boxOf(partsOf("west").get("redBrick"));
    expect([west?.min.z, west?.max.z, west?.min.y, west?.max.y, west?.min.x]).toEqual([-10, -2, 1, 8, 20].map((value) => expect.closeTo(value)));
    const north = boxOf(partsOf("north").get("redBrick"));
    expect([north?.min.x, north?.max.x, north?.min.z]).toEqual([-10, -2, 20].map((value) => expect.closeTo(value)));
  });

  it("puts each window where the plan says, on either kind of face", () => {
    const west = boxOf(partsOf("west").get("glass"));
    expect([(west?.min.z ?? 0) > -9, (west?.max.z ?? 0) < -8]).toEqual([true, true]);
    const north = boxOf(partsOf("north").get("glass"));
    expect([(north?.min.x ?? 0) > -9, (north?.max.x ?? 0) < -8, (north?.min.z ?? 0) > 20]).toEqual([true, true, true]);
  });
});
