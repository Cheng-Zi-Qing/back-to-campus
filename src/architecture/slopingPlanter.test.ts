import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlopingPlanter, blossomsOn } from "./slopingPlanter";
import type { SlopingPlanter } from "./slopingPlanter";

const PLANTER: SlopingPlanter = { x: [0, 1.6], z: [10, 17], tops: [3, 1.5], foot: -1, wall: "redBrick" };

describe("sloping planter", () => {
  it("walls the bed from the foot up to the higher end", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlopingPlanter(kit, PLANTER);
    const box = new Box3().setFromBufferAttribute(kit.build().get("redBrick")?.getAttribute("position") as never);
    expect([box.min.y, box.max.y]).toEqual([-1, 3]);
    expect([box.min.z, box.max.z]).toEqual([10, 17]);
  });

  it("keeps the blossoms over the bed and close to its slope", () => {
    const blossoms = blossomsOn(PLANTER);
    expect(blossoms.length).toBeGreaterThan(100);
    for (const { x, y, z } of blossoms) {
      const top = 3 - ((z - 10) / 7) * 1.5;
      expect(x > -0.2 && x < 1.8 && z > 9.8 && z < 17.2).toBe(true);
      expect(y - top).toBeGreaterThan(-0.1);
      expect(y - top).toBeLessThan(0.7);
    }
  });

  it("grows the same flowers every time", () => {
    expect(blossomsOn(PLANTER)).toEqual(blossomsOn(PLANTER));
  });
});
