import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addLowArchWall } from "./lowArch";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addDormer, addHippedQuad, addHippedRoof, addPitchedRoof, addPointedRoof } from "./pitchedRoof";

const kitOf = () => createMeshKit<FacadeMaterial>();
const partOf = (kit: ReturnType<typeof kitOf>, material: FacadeMaterial) => {
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry;
};

describe("slate roofs", () => {
  it.each(["x", "z"] as const)("rises to a ridge along %s, faces the sky and lays its courses along the eaves", (ridge) => {
    const kit = kitOf();
    addPitchedRoof(kit, { plot: { x: [0, 10], z: [0, 10] }, ridge, eaves: 4, peak: 9, overhang: 0, material: "slateRoof" });
    const roof = partOf(kit, "slateRoof");
    expect([roof?.boundingBox?.min.y, roof?.boundingBox?.max.y]).toEqual([4, 9]);
    const [position, normal, uv] = [roof?.getAttribute("position"), roof?.getAttribute("normal"), roof?.getAttribute("uv")];
    for (let vertex = 0; vertex < (position?.count ?? 0); vertex++) {
      expect(normal?.getY(vertex)).toBeGreaterThan(0);
      if (position?.getY(vertex) === 4) expect(uv?.getY(vertex)).toBeCloseTo(0);
      else expect(uv?.getY(vertex)).toBeCloseTo(Math.hypot(5, 5));
    }
  });

  it("closes over any four corners in one point", () => {
    const kit = kitOf();
    addPointedRoof(kit, { corners: [{ x: 0, z: 0 }, { x: 8, z: 0 }, { x: 8, z: 6 }, { x: 0, z: 6 }], eaves: 3, peak: 6, material: "slateRoof" });
    expect(partOf(kit, "slateRoof")?.boundingBox?.max.toArray()).toEqual([8, 6, 6]);
  });

  it("slopes in on all sides to a smaller flat crown", () => {
    const kit = kitOf();
    const square = (half: number) => [{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }];
    addHippedRoof(kit, { base: square(5), crown: square(2), eaves: 4, top: 7, material: "slateRoof" });
    const [position, normal] = [partOf(kit, "slateRoof")?.getAttribute("position"), partOf(kit, "slateRoof")?.getAttribute("normal")];
    for (let vertex = 0; vertex < (position?.count ?? 0); vertex++) {
      expect(normal?.getY(vertex)).toBeCloseTo(Math.SQRT1_2);
      expect(Math.max(Math.abs(position?.getX(vertex) ?? 0), Math.abs(position?.getZ(vertex) ?? 0))).toBeCloseTo(position?.getY(vertex) === 7 ? 2 : 5);
    }
  });

  it("sets a dormer window on the front it is given", () => {
    const kit = kitOf();
    addDormer(kit, { plot: { x: [0, 2], z: [0, 3] }, side: "south", foot: 5, top: 7, peak: 8, roof: "slateRoof" });
    expect(partOf(kit, "slateRoof")?.boundingBox?.max.y).toBeCloseTo(8);
    expect(partOf(kit, "sash")?.boundingBox?.max.z).toBeGreaterThan(3 - 0.28);
  });
});

describe("a wall with low arches", () => {
  it.each(["round", "point"] as const)("can end an open arch in a %s crown without glass", (crown) => {
    const kit = kitOf();
    addLowArchWall(kit, facadeFrame({ x: 6, z: 0 }, { x: 0, z: 0 }), { bottom: 0, top: 5, depth: 0.4, wall: "brick", trim: "buffTrim", arches: [{ x: 3, width: 2, sill: 1, springing: 3, rise: 1, panes: [4, 3], crown, isOpen: true }] });
    expect(partOf(kit, "curtainGlass")).toBeUndefined();
    const position = partOf(kit, "brick")?.getAttribute("position");
    const crownHeights = Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0] as const).filter(([x, y]) => Math.abs(x - 3) < 0.01 && y < 4.9).map(([, y]) => y);
    expect(Math.max(...crownHeights)).toBeCloseTo(4);
  });

  it("stays open below the crown of each arch", () => {
    const kit = kitOf();
    addLowArchWall(kit, facadeFrame({ x: 6, z: 0 }, { x: 0, z: 0 }), { bottom: 0, top: 5, depth: 0.4, wall: "brick", trim: "buffTrim", arches: [{ x: 3, width: 2, sill: 1, springing: 3, rise: 0.5, panes: [4, 3] }] });
    const position = partOf(kit, "brick")?.getAttribute("position");
    const inside = Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0] as const).filter(([x, y]) => x > 2.05 && x < 3.95 && y > 1.05 && y < 2.95);
    expect(inside).toEqual([]);
    expect(partOf(kit, "curtainGlass")?.boundingBox?.max.y).toBeCloseTo(3.5);
  });
});

describe("a hipped roof over four corners", () => {
  it.each([["long along x", 40, 10], ["long along z", 10, 40]])("climbs at one pitch from all sides, %s", (_, width, depth) => {
    const kit = kitOf();
    addHippedQuad(kit, { corners: [{ x: 0, z: 0 }, { x: width, z: 0 }, { x: width, z: depth }, { x: 0, z: depth }], eaves: 6, pitch: 0.4, material: "darkRoof" });
    const roof = partOf(kit, "darkRoof");
    expect(roof?.boundingBox?.max.y).toBeCloseTo(8);
    const position = roof?.getAttribute("position");
    for (let vertex = 0; vertex < (position?.count ?? 0); vertex++) {
      const [x, y, z] = [position?.getX(vertex) ?? 0, position?.getY(vertex) ?? 0, position?.getZ(vertex) ?? 0];
      expect(y).toBeCloseTo(6 + 0.4 * Math.min(x, width - x, z, depth - z));
    }
  });
});
