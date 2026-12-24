import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addFireEscape } from "./fireEscape";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addWindowCooler } from "./windowCooler";

const frame = facadeFrame({ x: 0, z: 0 }, { x: 0, z: 12 });
const boundsOf = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(kit.build().get(material)?.getAttribute("position") as never);

describe("what hangs on the outside of a residence hall", () => {
  it("is an iron stair with a door on every floor, standing on its posts", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFireEscape(kit, frame, { from: 3, to: 9, deep: 1.4, foot: 1, floors: [3, 6, 9], steel: "sageSteel", door: "redPanel" });
    const steel = boundsOf(kit, "sageSteel");
    expect(steel.min.y).toBeCloseTo(1);
    expect(steel.max.y).toBeCloseTo(10.05);
    expect(steel.max.x - steel.min.x).toBeCloseTo(1.35);
    expect(boundsOf(kit, "redPanel").max.y).toBeCloseTo(11.05);
  });

  it("is a cooler that sits on the sill and reaches outside", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addWindowCooler(kit, frame, { x: 5, sill: 4, panel: 0.9, frameMaterial: "paleMetal" });
    const cooler = boundsOf(kit, "lightMetal");
    expect(cooler.min.y).toBeGreaterThan(4);
    expect(cooler.max.x).toBeCloseTo(0.3);
    expect(cooler.min.x).toBeLessThan(0);
  });
});
