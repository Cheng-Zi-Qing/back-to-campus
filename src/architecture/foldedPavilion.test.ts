import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createMeshKit } from "./meshKit";
import type { FacadeMaterial } from "./facade";
import { addFoldedPavilion, pavilionRing, roofEdgeAt } from "./foldedPavilion";
import type { FoldedPavilion } from "./foldedPavilion";

const pavilion: FoldedPavilion = {
  center: { x: 5, z: -7 }, corners: 8, hub: { radius: 3, top: 9.8 }, ridge: { inner: 9.3, outer: 10.9 }, valley: 8.9, reach: { ridge: 11.5, valley: 10.7, column: 10 }, sill: 5.5, foot: 0, baseWindows: [0],
};
const build = (shape: FoldedPavilion) => {
  const kit = createMeshKit<FacadeMaterial>();
  addFoldedPavilion(kit, shape);
  return kit.build();
};
const heightsOf = (name: FacadeMaterial, shape = pavilion): number[] => {
  const position = build(shape).get(name)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => position?.getY(index) ?? Number.NaN);
};

describe("folded pavilion", () => {
  it("rises to every corner and dips between them, for any number of corners", async () => {
    await fc.assert(fc.property(fc.integer({ min: 4, max: 14 }), fc.nat(13), (corners, corner) => {
      const step = (2 * Math.PI) / corners;
      expect(roofEdgeAt({ ...pavilion, corners }, corner * step)).toBeCloseTo(10.9, 5);
      expect(roofEdgeAt({ ...pavilion, corners }, (corner + 0.5) * step)).toBeCloseTo(8.9, 5);
    }));
  });

  it("keeps the glass between the brick base and the roof", () => {
    const glass = heightsOf("glass");
    expect(glass.length).toBeGreaterThan(0);
    expect(Math.min(...glass)).toBeGreaterThanOrEqual(5.5 - 1e-6);
    expect(Math.max(...glass)).toBeLessThan(10.9);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of build(pavilion).values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks walkers at the columns, inside the overhanging roof", () => {
    const ring = pavilionRing(pavilion);
    expect(ring).toHaveLength(8);
    for (const [x, z] of ring) expect(Math.hypot(x - 5, z + 7)).toBeCloseTo(10, 5);
  });

  it("turns the wall once more under every ridge when a bend is given", () => {
    const bent: FoldedPavilion = { ...pavilion, bend: { reach: 9.8, windowed: [{ facet: 0, side: 1 }], footing: 1 }, skylight: 1.3 };
    expect(pavilionRing(bent)).toHaveLength(16);
    expect(Math.max(...heightsOf("frostedGlass", bent))).toBeGreaterThan(9.8);
    expect(Math.min(...heightsOf("salmonBrick", bent))).toBeCloseTo(1, 5);
    expect(heightsOf("curtainGlass", bent).length).toBe(3 * 36);
    for (const geometry of build(bent).values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
