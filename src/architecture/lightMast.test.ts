import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addLightMast, MAST_HEAD } from "./lightMast";
import { createMeshKit } from "./meshKit";

const boundsOf = (toward: { x: number; z: number }): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  addLightMast(kit, { spot: { x: 10, z: 20 }, toward, foot: 2, top: 30 });
  return [...kit.build().values()].reduce((box, geometry) => {
    geometry.computeBoundingBox();
    return geometry.boundingBox === null ? box : box.union(geometry.boundingBox);
  }, new Box3());
};

describe("a light mast", () => {
  it("stands on its foot and reaches its measured top", () => {
    const { min, max } = boundsOf({ x: 10, z: 100 });
    expect(min.y).toBeCloseTo(2);
    expect(max.y).toBeCloseTo(30);
  });
  it("spreads its lamps across the direction it lights", () => {
    expect(boundsOf({ x: 10, z: 100 }).getSize(new Vector3()).x).toBeCloseTo(MAST_HEAD.wide);
    expect(boundsOf({ x: 100, z: 20 }).getSize(new Vector3()).z).toBeCloseTo(MAST_HEAD.wide);
  });
});
