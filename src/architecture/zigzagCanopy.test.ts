import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addZigzagCanopy } from "./zigzagCanopy";

const OUTLINE = [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 4 }, { x: 6, z: 5 }, { x: 4, z: 4 }, { x: 2, z: 5 }, { x: 0, z: 4 }];

describe("a canopy with a zigzag edge on square columns", () => {
  it("is open below its underside except for the columns, and tapers inward", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addZigzagCanopy(kit, { outline: OUTLINE, top: 4, lip: 3.6, soffit: 3, taper: 0.4, columns: [{ x: 4, z: 2 }], columnWide: 0.9, foot: -0.3 });
    const parts = kit.build();
    const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(parts.get(material)?.getAttribute("position") as never);
    expect(boxOf("paleMetal").min.y).toBeCloseTo(3, 5);
    expect(boxOf("paleMetal").max.y).toBeCloseTo(4, 5);
    expect(boxOf("panel").max.z).toBeLessThan(5);
    expect(boxOf("precast").getSize(boxOf("precast").min.clone()).x).toBeCloseTo(0.9, 1);
    expect(boxOf("precast").min.y).toBeCloseTo(-0.3, 5);
  });
});
