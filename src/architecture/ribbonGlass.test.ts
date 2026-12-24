import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addRibbonTower } from "./ribbonTower";

describe("the glass of ribbon windows", () => {
  it("can differ in the row next to the ground only", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRibbonTower(kit, { plot: { x: [0, 9], z: [0, 9] }, sides: ["north"], ribbons: [[4, 5], [1, 2]], bottom: 0, top: 6, wall: "brick", frameMaterial: "door", pane: 3, lowestGlass: "groundFacingGlass" });
    const parts = kit.build();
    const reach = (["groundFacingGlass", "curtainGlass"] as const).map((glass) => {
      const geometry = parts.get(glass);
      geometry?.computeBoundingBox();
      return [geometry?.boundingBox?.min.y, geometry?.boundingBox?.max.y];
    });
    expect(reach).toEqual([[1, 2], [4, 5]]);
  });
});
