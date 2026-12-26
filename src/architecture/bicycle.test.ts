import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addBicycle } from "./bicycle";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import type { YardSpot } from "./yardFurniture";

const extentOf = (spot: YardSpot): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  addBicycle(kit, { ...spot, frame: "steel" });
  return [...kit.build().values()].reduce((all, geometry) => all.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)), new Box3());
};
const SPOT = { x: 10, z: 20, ground: 3 };

describe("a parked bicycle", () => {
  it("stands on its two wheels, as long and as high as a real one", () => {
    const { min, max } = extentOf(SPOT);
    expect(min.y).toBeCloseTo(3, 1);
    expect(max.y - min.y).toBeGreaterThan(0.9);
    expect(max.y - min.y).toBeLessThan(1.15);
    expect(max.x - min.x).toBeCloseTo(1.7, 1);
    expect(max.z - min.z).toBeCloseTo(0.55, 1);
    expect((min.x + max.x) / 2).toBeCloseTo(10, 1);
  });

  it("turns about its middle", () => {
    const { min, max } = extentOf({ ...SPOT, turn: Math.PI / 2 });
    expect(max.z - min.z).toBeCloseTo(1.7, 1);
    expect((min.z + max.z) / 2).toBeCloseTo(20, 1);
  });
});
