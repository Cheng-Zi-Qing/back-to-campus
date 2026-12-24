import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addRibbonTower, spandrelsOf } from "./ribbonTower";

describe("a tower of glass ribbons between solid bands", () => {
  it("fills everything between the ribbons with solid bands", () => {
    expect(spandrelsOf({ ribbons: [[8, 10], [3, 5]], bottom: 1, top: 12 })).toEqual([[1, 3], [5, 8], [10, 12]]);
  });

  it("leaves out an empty band when a ribbon starts at the foot", () => {
    expect(spandrelsOf({ ribbons: [[1, 5]], bottom: 1, top: 6 })).toEqual([[5, 6]]);
  });

  it("stays inside its plot when it has no shades", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRibbonTower(kit, { plot: { x: [0, 10], z: [0, 6] }, sides: ["south", "east"], ribbons: [[2, 4]], bottom: 0, top: 6, wall: "brick", frameMaterial: "door", pane: 2 });
    for (const geometry of kit.build().values()) {
      geometry.computeBoundingBox();
      expect(geometry.boundingBox?.max.x).toBeLessThanOrEqual(10.001);
      expect(geometry.boundingBox?.max.z).toBeLessThanOrEqual(6.001);
    }
  });
});
