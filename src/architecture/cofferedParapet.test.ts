import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addCofferedParapet, cofferRibs } from "./cofferedParapet";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const PATH = [{ x: 0, z: 0 }, { x: 24, z: 0 }, { x: 24, z: 12 }] as const;
const PARAPET = { path: PATH, closed: false, bottom: 5, top: 6.2, drop: 1.1, bay: 3, stone: "precast" } as const;

describe("a concrete parapet of deep coffers", () => {
  it("fills the wall from the brick to its lip and drops to the roof behind", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addCofferedParapet(kit, PARAPET);
    const box = new Box3().setFromBufferAttribute(kit.build().get("precast")?.getAttribute("position") as never);
    expect([box.min.y, box.max.y]).toEqual([5, expect.closeTo(6.2)]);
    expect([box.min.z, box.max.x]).toEqual([expect.closeTo(0), expect.closeTo(24)]);
  });

  it("has a rib at every bay but none at a corner, so the last coffer runs round it", () => {
    expect(cofferRibs(24, 3)).toEqual([3, 6, 9, 12, 15, 18, 21]);
    expect(cofferRibs(2.8, 3)).toEqual([]);
  });
});
