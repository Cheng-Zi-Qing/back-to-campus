import { describe, expect, it } from "vitest";
import { addArchedDormer } from "./archedDormer";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

function built() {
  const kit = createMeshKit<FacadeMaterial>();
  addArchedDormer(kit, { plot: { x: [0, 1.8], z: [-4, 0] }, side: "south", foot: 3, top: 4.8, peak: 6, window: { width: 1, sill: 3.3, springing: 4.2 }, roof: "slateRoof", trim: "paleMetal" });
  const parts = kit.build();
  for (const geometry of parts.values()) geometry.computeBoundingBox();
  return parts;
}

describe("dormer with a round-headed window", () => {
  it("has slate cheeks and roof behind a painted front", () => {
    const parts = built();
    expect(parts.get("slateRoof")?.boundingBox?.min.z).toBeCloseTo(-4);
    expect(parts.get("paleMetal")?.boundingBox?.min.z).toBeGreaterThan(-0.6);
  });

  it("puts its glass inside the front, up to the top of the round head", () => {
    const glass = built().get("curtainGlass")?.boundingBox;
    expect(glass?.max.z).toBeLessThan(0);
    expect(glass?.max.y).toBeCloseTo(4.7, 1);
    expect([glass?.min.x, glass?.max.x].map((x) => Number(x?.toFixed(2)))).toEqual([0.4, 1.4]);
  });

  it("ends at the peak of its gable, give or take the roof edge", () => {
    expect(built().get("slateRoof")?.boundingBox?.max.y).toBeCloseTo(6);
  });
});
