import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPanelGuardrail } from "./panelGuardrail";

const built = () => {
  const kit = createMeshKit<FacadeMaterial>();
  addPanelGuardrail(kit, { path: [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 3 }], floor: 1, bay: 2 });
  return kit.build();
};
const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(requirePresent(built().get(material), material).getAttribute("position") as never);

describe("a guardrail of posts, a top rail and panels", () => {
  it("stands on the floor and is as high as a guardrail must be", () => {
    expect(boxOf("steel").min.y).toBeCloseTo(1, 5);
    expect(boxOf("steel").max.y).toBeCloseTo(2.07, 5);
  });

  it("follows the path to both ends", () => {
    const { min, max } = boxOf("steel");
    expect([min.x, max.x, min.z, max.z].map((edge) => Math.round(edge) + 0)).toEqual([0, 8, 0, 3]);
  });

  it("keeps the panels off the floor and under the rail", () => {
    const { min, max } = boxOf("clearGlass");
    expect(min.y).toBeGreaterThan(1.05);
    expect(max.y).toBeLessThan(2);
  });
});
