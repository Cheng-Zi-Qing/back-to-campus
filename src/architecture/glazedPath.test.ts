import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGlazedPath } from "./glazedPath";
import { createMeshKit } from "./meshKit";

const PATH = [{ x: 0, z: 0 }, { x: 6, z: 0 }, { x: 10, z: 3 }];

describe("a wall of glass along a bent line", () => {
  it("stands on a kerb that reaches the ground and holds glass up to its top", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlazedPath(kit, { path: PATH, foot: -1, bottom: 0.2, top: 3, bay: 1.5, rails: [0.8, 2.4], frameMaterial: "panel", doors: [{ span: 0, at: 0.5, leaves: 1 }] });
    const parts = kit.build();
    const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(parts.get(material)?.getAttribute("position") as never);
    expect(boxOf("concrete").min.y).toBe(-1);
    expect(boxOf("curtainGlass").max.y).toBeCloseTo(3, 5);
    expect(boxOf("curtainGlass").max.x).toBeGreaterThan(9.8);
    expect(boxOf("paleDoor").min.y).toBeCloseTo(0.2, 5);
  });
});
