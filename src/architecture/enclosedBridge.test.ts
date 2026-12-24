import { describe, expect, it } from "vitest";
import { addEnclosedBridge } from "./enclosedBridge";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

describe("a glazed bridge between solid edges", () => {
  it("hangs between its underside and its roof", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addEnclosedBridge(kit, { plot: { x: [0, 3], z: [0, 30] }, sides: ["west", "east"], bottom: 10, top: 16, sill: 11.4, head: 14.6, solid: "copper", frameMaterial: "door", bay: 1.5, slant: 0.6 });
    const reach = [...kit.build().values()].map((geometry) => {
      geometry.computeBoundingBox();
      return [geometry.boundingBox?.min.y ?? NaN, geometry.boundingBox?.max.y ?? NaN] as const;
    });
    expect(Math.min(...reach.map(([low]) => low))).toBeCloseTo(10);
    expect(Math.max(...reach.map(([, high]) => high))).toBeCloseTo(16);
  });
});
