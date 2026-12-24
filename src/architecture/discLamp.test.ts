import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import { addDiscLamp } from "./discLamp";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

describe("a lamp with a disc on top", () => {
  it("ends with its disc at the asked height, wider than its base", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addDiscLamp(kit, { spot: { x: 4, z: 6 }, foot: 2, high: 5 });
    const boxOf = (name: FacadeMaterial): Box3 => new Box3().setFromArray(Array.from(requirePresent(kit.build().get(name), name).getAttribute("position").array));
    expect(boxOf("precast").max.y).toBeCloseTo(7);
    expect(boxOf("precast").max.x - 4).toBeGreaterThan(boxOf("concrete").max.x - 4);
  });
});
