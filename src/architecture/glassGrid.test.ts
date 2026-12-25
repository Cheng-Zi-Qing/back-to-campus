import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGlassGrid } from "./glassGrid";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

describe("glass divided by bars at given places", () => {
  it("keeps bars inside its own edges and leaves out those that lie outside", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlassGrid(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { left: 2, right: 6, bottom: 1, top: 4, uprights: [0, 3, 5, 9], rails: [2, 8], glass: "curtainGlass", bar: "lightMetal", out: 0 });
    const bars = kit.build().get("lightMetal");
    const { min, max } = new Box3().setFromBufferAttribute(bars?.getAttribute("position") as never);
    expect([min.x, max.x, min.y, max.y].map((edge) => Math.round(edge * 100) / 100)).toEqual([2, 6, 1, 4]);
    expect((bars?.getAttribute("position").count ?? 0) / 36).toBe(4 + 3);
  });
});
