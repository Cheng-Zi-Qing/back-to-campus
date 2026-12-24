import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addStepRail } from "./stepRail";

describe("a handrail beside steps", () => {
  it("follows the steps down, at hand height at both ends", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addStepRail(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { x: 4, floor: 1, run: [0, 2], drop: 0.8, high: 0.95, material: "steel" });
    const geometry = kit.build().get("steel");
    const spots = geometry?.getAttribute("position");
    const highest = (isFar: boolean): number => Math.max(...Array.from({ length: spots?.count ?? 0 }, (_, index) => index).filter((index) => (Math.abs(spots?.getZ(index) ?? 0) > 1) === isFar).map((index) => spots?.getY(index) ?? 0));
    expect(highest(false)).toBeCloseTo(1.95, 1);
    expect(highest(true)).toBeCloseTo(1.15, 1);
  });
});
