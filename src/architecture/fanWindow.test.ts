import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addFanWindow } from "./fanWindow";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const wall = facadeFrame({ x: 0, z: 0 }, { x: 4, z: 0 });
const partsOf = (fill: "glass" | "door", spokes: number) => {
  const kit = createMeshKit<FacadeMaterial>();
  addFanWindow(kit, wall, { x: 2, bottom: 5, radius: 0.5, ring: 0.1, out: 0.05, trim: "panel", fill, spokes });
  return kit.build();
};

describe("a half round fan window", () => {
  it("rises from its sill by its radius and its ring", () => {
    const parts = partsOf("glass", 3);
    const [trim, glass] = [parts.get("panel"), parts.get("glass")];
    trim?.computeBoundingBox();
    glass?.computeBoundingBox();
    expect(trim?.boundingBox?.max.y).toBeCloseTo(5.6);
    expect(glass?.boundingBox?.max.y).toBeCloseTo(5.5);
    expect(glass?.boundingBox?.min.y).toBeCloseTo(5);
  });

  it("can be filled with boards and has as many spokes as asked", () => {
    expect(partsOf("door", 0).get("door")).toBeDefined();
    const corners = (spokes: number) => partsOf("glass", spokes).get("panel")?.getAttribute("position").count ?? 0;
    expect(corners(5)).toBeGreaterThan(corners(1));
  });
});
