import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addBar } from "./bar";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const boundsOf = (from: readonly [number, number, number], to: readonly [number, number, number]): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  addBar(kit, { from, to, radius: 0.1, material: "steel" });
  const geometry = kit.build().get("steel");
  geometry?.computeBoundingBox();
  return geometry?.boundingBox ?? new Box3();
};

describe("bar", () => {
  it("reaches from one end to the other, as thick as asked", () => {
    const { min, max } = boundsOf([1, 2, 3], [5, 2, 3]);
    expect([min.x, max.x].map((x) => Number(x.toFixed(3)))).toEqual([1, 5]);
    expect(max.y - min.y).toBeCloseTo(0.2, 1);
  });

  it("refuses a bar without length", () => {
    expect(() => boundsOf([1, 1, 1], [1, 1, 1])).toThrow("no length");
  });
});
