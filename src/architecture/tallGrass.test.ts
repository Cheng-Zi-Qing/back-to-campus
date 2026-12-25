import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addTallGrass } from "./tallGrass";

describe("clumps of tall ornamental grass", () => {
  it("grow from their own ground and lean outward no farther than their spread", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addTallGrass(kit, [{ x: 3, y: 1, z: 2, high: 1.5, spread: 0.6 }], "buffTrim");
    const { min, max } = new Box3().setFromBufferAttribute(kit.build().get("buffTrim")?.getAttribute("position") as never);
    expect(min.y).toBeCloseTo(1);
    expect(max.y).toBeLessThanOrEqual(2.5);
    expect(Math.max(max.x - 3, 3 - min.x, max.z - 2, 2 - min.z)).toBeLessThan(0.7);
  });
});
