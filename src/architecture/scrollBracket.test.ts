import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addScrollBracket } from "./scrollBracket";

const FRAME = facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 });

describe("a scroll bracket under a cornice", () => {
  it("hangs from its top, stands out from the wall and is as wide as asked", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addScrollBracket(kit, FRAME, { x: 4, top: 8, high: 1.3, width: 0.5, out: 0.9, stone: "buffTrim" });
    const bracket = kit.build().get("buffTrim");
    bracket?.computeBoundingBox();
    const box = bracket?.boundingBox;
    expect(box?.max.y).toBeCloseTo(8, 2);
    expect(box?.min.y).toBeCloseTo(6.7, 2);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(0.5, 2);
    expect((box?.max.z ?? 0) - (box?.min.z ?? 0)).toBeCloseTo(0.9, 1);
  });

  it("is thinner at its foot than under the cornice", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addScrollBracket(kit, FRAME, { x: 4, top: 8, high: 1.3, width: 0.5, out: 0.9, stone: "buffTrim" });
    const spots = kit.build().get("buffTrim")?.getAttribute("position");
    const reach = (low: number, high: number): number => {
      const depths = Array.from({ length: spots?.count ?? 0 }, (_, index) => index).filter((index) => (spots?.getY(index) ?? 0) >= low && (spots?.getY(index) ?? 0) <= high).map((index) => Math.abs(spots?.getZ(index) ?? 0));
      return Math.max(...depths);
    };
    expect(reach(6.7, 7.1)).toBeLessThan(reach(7.7, 8) * 0.7);
  });
});
