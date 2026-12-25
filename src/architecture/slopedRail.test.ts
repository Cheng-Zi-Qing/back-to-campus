import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlopedRail } from "./slopedRail";

const railOf = (isPicketed: boolean) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSlopedRail(kit, { path: [{ x: 0, y: 3, z: 0 }, { x: 4, y: 1, z: 0 }, { x: 4, y: 1, z: 5 }], high: 1, material: "bronze", look: isPicketed ? "pickets" : "posts" });
  return kit.build().get("bronze");
};

describe("a rail that follows a slope", () => {
  it("starts and ends at the height of the ground plus its own", () => {
    const box = new Box3().setFromBufferAttribute(railOf(false)?.getAttribute("position") as never);
    expect(box.max.y).toBeCloseTo(4, 1);
    expect(box.min.y).toBeLessThanOrEqual(1);
    expect(box.max.z).toBeCloseTo(5, 1);
  });

  it("has more bars with pickets than with posts alone", () => {
    expect(railOf(true)?.getAttribute("position").count).toBeGreaterThan(railOf(false)?.getAttribute("position").count ?? 0);
  });
});
