import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addLowWall } from "./lowWall";
import { createMeshKit } from "./meshKit";

describe("low wall", () => {
  it("turns a corner without a gap, caps the ends and carries its coping", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addLowWall(kit, { path: [{ x: -4, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 4 }], foot: 0, top: 1, thick: 0.4, wall: "redBrick", coping: "precast" });
    const parts = kit.build();
    const [wall, coping] = [parts.get("redBrick"), parts.get("precast")];
    wall?.computeBoundingBox();
    coping?.computeBoundingBox();
    expect(wall?.boundingBox?.max.x).toBeCloseTo(0.2, 3);
    expect(wall?.boundingBox?.min.z).toBeCloseTo(-0.2, 3);
    expect(wall?.boundingBox?.min.x).toBeCloseTo(-4, 3);
    expect(coping?.boundingBox?.max.y).toBeCloseTo(1.12, 3);
    expect(coping?.boundingBox?.max.x).toBeCloseTo(0.25, 3);
  });
});
