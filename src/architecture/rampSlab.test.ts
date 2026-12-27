import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addRampSlab } from "./rampSlab";

const cornersOf = (build: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void, material: FacadeMaterial) => {
  const kit = createMeshKit<FacadeMaterial>();
  build(kit);
  const position = kit.build().get(material)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({ x: position?.getX(index) ?? 0, y: position?.getY(index) ?? 0, z: position?.getZ(index) ?? 0 }));
};

describe("a sloping parking deck", () => {
  const corners = cornersOf((kit) => addRampSlab(kit, { plot: { x: [0, 40], z: [0, 17] }, from: 10, to: 12, thick: 0.3, material: "concrete" }), "concrete");

  it("rises from one end to the other and keeps its thickness", () => {
    const heightsAt = (x: number) => [...new Set(corners.filter((corner) => Math.abs(corner.x - x) < 0.001).map(({ y }) => Math.round(y * 100) / 100))].sort((a, b) => a - b);
    expect(heightsAt(0)).toEqual([9.7, 10]);
    expect(heightsAt(40)).toEqual([11.7, 12]);
  });

  it("is closed on every side", () => {
    expect(corners).toHaveLength(36);
  });
});
