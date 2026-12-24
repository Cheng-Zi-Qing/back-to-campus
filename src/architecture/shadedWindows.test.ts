import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addShadedWindows } from "./shadedWindows";

describe("windows with a shade shelf", () => {
  it("pushes only the shades out of the wall", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const look = { foot: 0, top: 6, wall: "brick", frameMaterial: "door", width: 2, height: 2, shade: 0.7 } as const;
    addShadedWindows(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { ...look, columns: [3, 7], sills: [1, 3.5] });
    const reach = [...kit.build()].map(([name, geometry]) => {
      geometry.computeBoundingBox();
      return [name, geometry.boundingBox?.max.z ?? NaN] as const;
    });
    expect(new Map(reach).get("door")).toBeCloseTo(0.7);
    expect(new Map(reach).get("brick")).toBeCloseTo(0);
  });
});
