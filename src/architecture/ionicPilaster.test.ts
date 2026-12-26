import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addIonicPilaster } from "./ionicPilaster";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const PILASTER = { x: 4, width: 0.88, foot: 3, top: 10.5, out: 0.3, flutes: 6, stone: "castPanel" } as const;
const drawn = (pilaster: Parameters<typeof addIonicPilaster>[2]) => {
  const kit = createMeshKit<FacadeMaterial>();
  addIonicPilaster(kit, facadeFrame({ x: 0, z: 0 }, { x: 0, z: 8 }), pilaster);
  const position = kit.build().get("castPanel")?.getAttribute("position");
  return { box: new Box3().setFromBufferAttribute(position as never), corners: position?.count ?? 0 };
};

describe("a flat fluted pilaster with an Ionic capital", () => {
  it("reaches from its foot to its top and stands on the wall", () => {
    const { box } = drawn(PILASTER);
    expect(box.min.y).toBeCloseTo(3);
    expect(box.max.y).toBeCloseTo(10.5);
    expect(box.min.x).toBeCloseTo(0);
  });

  it("is widest at the scrolls of the capital, on both sides alike", () => {
    const { box } = drawn(PILASTER);
    const [left, right] = [4 - (8 - box.max.z), 8 - box.min.z - 4];
    expect(left).toBeCloseTo(right);
    expect(left).toBeGreaterThan(PILASTER.width / 2 + 0.05);
    expect(left).toBeLessThan(PILASTER.width);
  });

  it("has one more ridge for every more flute", () => {
    expect(drawn({ ...PILASTER, flutes: 7 }).corners - drawn(PILASTER).corners).toBe(36);
  });
});
