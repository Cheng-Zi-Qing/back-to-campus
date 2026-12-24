import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addStrut } from "./strut";

const FRAME = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });

describe("a strut on a wall", () => {
  it("runs from one point of the wall to the other and stands out from it", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addStrut(kit, FRAME, "steel", { from: [1, 2], to: [5, 5], thick: 0.2, back: 0, front: 0.3 });
    const geometry = kit.build().get("steel");
    geometry?.computeBoundingBox();
    const box = geometry?.boundingBox;
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(4 + 0.2 * 0.6, 1);
    expect(box?.min.y).toBeCloseTo(2 - 0.08, 1);
    expect(box?.max.y).toBeCloseTo(5 + 0.08, 1);
    expect((box?.max.z ?? 0) - (box?.min.z ?? 0)).toBeCloseTo(0.3, 3);
  });
});
