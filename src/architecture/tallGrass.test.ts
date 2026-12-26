import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addTallGrass } from "./tallGrass";

describe("clumps of tall ornamental grass", () => {
  it("grow from their own ground and lean outward no farther than their spread", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addTallGrass(kit, [{ x: 3, y: 1, z: 2, high: 1.5, spread: 0.6 }], "buffTrim");
    const { min, max } = new Box3().setFromBufferAttribute(kit.build().get("buffTrim")?.getAttribute("position") as never);
    expect(min.y).toBeCloseTo(1);
    expect(max.y).toBeLessThanOrEqual(2.5);
    expect(Math.max(max.x - 3, 3 - min.x, max.z - 2, 2 - min.z)).toBeLessThan(0.7);
  });

  it("take fewer blades where many low clumps make a patch of lawn", () => {
    const sizeOf = (blades?: number): number => {
      const kit = createMeshKit<FacadeMaterial>();
      addTallGrass(kit, [{ x: 0, y: 0, z: 0, high: 0.07, spread: 0.25, ...(blades === undefined ? {} : { blades }) }], "buffTrim");
      return kit.build().get("buffTrim")?.getAttribute("position").count ?? 0;
    };
    expect(sizeOf(65)).toBe(sizeOf() / 4);
  });

  it("arch over at the rim, so a clump is a mound and not a flower pot", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addTallGrass(kit, [{ x: 0, y: 0, z: 0, high: 1.5, spread: 0.6 }], "buffTrim");
    const spots = kit.build().get("buffTrim")?.getAttribute("position");
    const highestAt = (from: number, to: number): number => Math.max(...Array.from({ length: spots?.count ?? 0 }, (_, index) => [Math.hypot(spots?.getX(index) ?? 0, spots?.getZ(index) ?? 0), spots?.getY(index) ?? 0] as const)
      .filter(([out]) => out >= from && out < to).map(([, y]) => y));
    expect(highestAt(0.5, 0.61)).toBeLessThan(highestAt(0, 0.2) * 0.75);
  });
});
