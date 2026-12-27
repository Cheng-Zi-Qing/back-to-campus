import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGlobeLamp } from "./globeLamp";
import { createMeshKit } from "./meshKit";

const partsOf = () => {
  const kit = createMeshKit<FacadeMaterial>();
  addGlobeLamp(kit, { spot: { x: 5, z: 7 }, foot: 2, high: 4.5 });
  return kit.build();
};
const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(partsOf().get(material)?.getAttribute("position") as never);

describe("globe lamp", () => {
  it("reaches its height with a globe and stands in the ground", () => {
    expect(boxOf("opalGlobe").max.y).toBeCloseTo(6.5, 1);
    expect(boxOf("bronze").min.y).toBeLessThan(2);
  });

  it("carries four globes around the middle one, evenly on all sides", () => {
    const { min, max } = boxOf("opalGlobe");
    expect((min.x + max.x) / 2).toBeCloseTo(5, 1);
    expect((min.z + max.z) / 2).toBeCloseTo(7, 1);
    expect(max.x - min.x).toBeGreaterThan(1.2);
    expect(max.y - min.y).toBeGreaterThan(0.6);
  });

  it("carries its globes in one row when it has three", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlobeLamp(kit, { spot: { x: 5, z: 7 }, foot: 2, high: 4.5, globes: "three" });
    const { min, max } = new Box3().setFromBufferAttribute(kit.build().get("opalGlobe")?.getAttribute("position") as never);
    expect(max.x - min.x).toBeGreaterThan(1.2);
    expect(max.z - min.z).toBeLessThan(0.6);
  });
});
