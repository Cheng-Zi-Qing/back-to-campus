import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPipeRail } from "./pipeRail";

const path = [{ x: 0, y: 1, z: 0 }, { x: 0, y: 2, z: 6 }, { x: 3, y: 2, z: 6 }];
const boxOf = (): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  addPipeRail(kit, { path, levels: [0.5, 1], spacing: 1.5, material: "bronze" });
  return new Box3().setFromBufferAttribute(kit.build().get("bronze")?.getAttribute("position") as never);
};

describe("pipe rail along a ramp", () => {
  it("rises with the ramp and turns with it", () => {
    const { min, max } = boxOf();
    expect(max.y).toBeCloseTo(3, 1);
    expect(max.x).toBeCloseTo(3, 1);
    expect(max.z).toBeCloseTo(6, 1);
    expect(min.y).toBeLessThan(1);
  });
});
