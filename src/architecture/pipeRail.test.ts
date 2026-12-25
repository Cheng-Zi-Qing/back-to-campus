import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPipeRail } from "./pipeRail";

const boxOf = (geometry: BufferGeometry | undefined): Box3 => new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never);

describe("a pipe rail", () => {
  it("follows a level path around a corner at the height asked for", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPipeRail(kit, { path: [{ x: 0, y: 2, z: 0 }, { x: 4, y: 2, z: 0 }, { x: 4, y: 2, z: 3 }], heights: [0.5, 1], material: "bronze" });
    const { min, max } = boxOf(kit.build().get("bronze"));
    expect(max.y).toBeCloseTo(3, 1);
    expect(min.y).toBeLessThan(2);
    expect([min.x, max.x, min.z, max.z].map((value) => Math.round(value) + 0)).toEqual([0, 4, 0, 3]);
  });

  it("sets its posts closer together when asked, as pickets", () => {
    const countOf = (postsApart: number): number => {
      const kit = createMeshKit<FacadeMaterial>();
      addPipeRail(kit, { path: [{ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }], heights: [1], material: "bronze", postsApart });
      return kit.build().get("bronze")?.getAttribute("position").count ?? 0;
    };
    expect(countOf(0.4)).toBeGreaterThan(countOf(1.6) * 2);
  });

  it("climbs with a ramp, so that each end stands its height above its own floor", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPipeRail(kit, { path: [{ x: 0, y: 1, z: 0 }, { x: 0, y: 2, z: 10 }], heights: [1], material: "bronze" });
    const position = kit.build().get("bronze")?.getAttribute("position");
    const highestNear = (z: number): number => Math.max(...Array.from({ length: position?.count ?? 0 }, (_, index) => index).filter((index) => Math.abs((position?.getZ(index) ?? 0) - z) < 0.1).map((index) => position?.getY(index) ?? 0));
    expect(highestNear(0)).toBeCloseTo(2, 1);
    expect(highestNear(10)).toBeCloseTo(3, 1);
  });
});
