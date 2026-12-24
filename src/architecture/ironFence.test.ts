import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addIronFence } from "./ironFence";
import { createMeshKit } from "./meshKit";

describe("an iron fence", () => {
  it("runs from corner to corner at its full height", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addIronFence(kit, { from: { x: 0, z: 0 }, to: { x: 0, z: 30 }, foot: 5, high: 2 });
    const box = new Box3().setFromArray(Array.from(requirePresent(kit.build().get("bronze"), "fence").getAttribute("position").array));
    const size = box.getSize(new Vector3());
    expect(box.min.y).toBeCloseTo(5);
    expect(size.y).toBeCloseTo(2);
    expect(Math.abs(size.z - 30)).toBeLessThan(0.2);
  });
});
