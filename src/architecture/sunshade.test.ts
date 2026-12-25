import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addSunshade } from "./sunshade";

const SOUTH = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const extentOf = (reach: number) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSunshade(kit, SOUTH, { left: 2, right: 8, level: 5, reach, material: "bronze" });
  const geometry = kit.build().get("bronze");
  return { box: new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as never), corners: geometry?.getAttribute("position").count ?? 0 };
};

describe("sunshade", () => {
  it("hangs in front of the glass between its two ends", () => {
    const { box } = extentOf(1);
    expect(box.min.x).toBeCloseTo(2, 1);
    expect(box.max.x).toBeCloseTo(8, 1);
    expect(box.max.z).toBeCloseTo(1, 1);
    expect(box.max.y).toBeCloseTo(5, 1);
  });

  it("gets more slats when it reaches farther, so that light still falls between them", () => {
    expect(extentOf(2).corners).toBeGreaterThan(extentOf(1).corners);
  });
});
