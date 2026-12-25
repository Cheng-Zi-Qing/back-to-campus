import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPathRail } from "./pathRail";

describe("a railing along a path", () => {
  it("follows the slope, stands on the path and stays slim", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPathRail(kit, [[0, 2, 0], [6, 5, 0]], { high: 1, material: "bronze" });
    const { min, max } = new Box3().setFromBufferAttribute(kit.build().get("bronze")?.getAttribute("position") as never);
    expect(max.y).toBeCloseTo(6, 1);
    expect(min.y).toBeLessThan(2);
    expect(max.z - min.z).toBeLessThan(0.06);
  });
});
