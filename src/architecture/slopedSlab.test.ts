import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { heightOnDeck } from "../world/bridges";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlopedSlab, slabDeck } from "./slopedSlab";

const RAMP = { x: [0, 1.5], z: [0, 6], tops: [3, 2.4], foot: 1 } as const;

describe("a sloping slab", () => {
  it("fills its plot between the foot and the higher end", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlopedSlab(kit, "concrete", RAMP);
    const box = new Box3().setFromBufferAttribute(kit.build().get("concrete")?.getAttribute("position") as never);
    expect([box.min.toArray(), box.max.toArray()].flat().map((value) => Number(value.toFixed(3)) + 0)).toEqual([0, 1, 0, 1.5, 3, 6]);
  });

  it("is walked at the height of its top, whichever way it is longer", () => {
    expect(heightOnDeck(slabDeck(RAMP), 0.7, 3)).toBeCloseTo(2.7);
    expect(heightOnDeck(slabDeck({ ...RAMP, x: [0, 8], z: [0, 2], tops: [3, 3] }), 7, 1)).toBeCloseTo(3);
  });
});
