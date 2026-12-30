import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Kit } from "./facade";
import { addBalcony, addChimney, addFlatPorchRoof, addTuscanColumns } from "./housePorch";
import { createMeshKit } from "./meshKit";

const POST_ABOVE_RAIL = 0.08;
const boxOf = (add: (kit: Kit) => void, material: FacadeMaterial = "panel") => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("parts of a house porch", () => {
  it("has columns that fill the height from floor to beam", () => {
    const box = boxOf((kit) => addTuscanColumns(kit, { spots: [{ x: 1, z: 2 }], radius: 0.15, bottom: 3, top: 5.5, material: "panel" }));
    expect([box?.min.y, box?.max.y]).toEqual([expect.closeTo(3), expect.closeTo(5.5)]);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeLessThan(0.5);
  });

  it("has a flat roof whose cornice reaches past the beam", () => {
    const plot = { x: [0, 4], z: [0, 2] } as const;
    const box = boxOf((kit) => addFlatPorchRoof(kit, { plot, soffit: 5.5, top: 6, cornice: { high: 0.15, past: 0.3 }, material: "panel", roof: "roof" }));
    expect([box?.min.x, box?.max.x, box?.min.y, box?.max.y]).toEqual([-0.3, 4.3, 5.5, 6].map((value) => expect.closeTo(value)));
  });

  it("has a balcony that hangs before its wall", () => {
    const box = boxOf((kit) => addBalcony(kit, { face: { side: "north", at: 10 }, from: 2, to: 5, out: 1.2, floor: 6, thick: 0.3, rail: 1.05, material: "panel" }));
    expect([box?.min.x, box?.max.x, box?.min.z, box?.max.z, box?.min.y, box?.max.y]).toEqual([2, 5, 8.8, 10, 5.7, 7.05 + POST_ABOVE_RAIL].map((value) => expect.closeTo(value)));
  });
});

describe("a chimney", () => {
  it("carries a cap wider than its shaft", () => {
    const add = (kit: Kit): void => addChimney(kit, { plot: { x: [0, 1], z: [0, 0.6] }, foot: 8, top: 11, cap: { high: 0.2, past: 0.08, material: "panel" }, material: "redBrick" });
    expect(boxOf(add)?.max.y).toBeCloseTo(11);
    expect(boxOf(add)?.min.x).toBeCloseTo(-0.08);
    expect(boxOf(add, "redBrick")?.max.y).toBeCloseTo(10.8);
  });
});
