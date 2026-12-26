import { Box3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Side } from "./facade";
import { createMeshKit } from "./meshKit";
import { addFaceBox, addFaceGrid, addFaceWall } from "./planFace";

const boundsOf = (parts: ReadonlyMap<FacadeMaterial, BufferGeometry>): Box3 => {
  const all = new Box3();
  for (const geometry of parts.values()) all.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never));
  return all;
};
const PLACES: readonly (readonly [Side, readonly [number, number], readonly [number, number]])[] = [
  ["north", [3, 7], [9, 9.9]], ["south", [3, 7], [10.1, 11]], ["east", [10.1, 11], [3, 7]], ["west", [9, 9.9], [3, 7]],
];

describe("a wall laid out in plan coordinates", () => {
  it.each(PLACES)("puts a box in front of the %s face at the spots it was given", (side, [west, east], [north, south]) => {
    const kit = createMeshKit<FacadeMaterial>();
    addFaceBox(kit, { side, at: 10 }, "concrete", { from: 3, to: 7, bottom: 1, top: 2, back: 0.1, front: 1 });
    const { min, max } = boundsOf(kit.build());
    for (const [found, wanted] of [[min.x, west], [max.x, east], [min.z, north], [max.z, south], [min.y, 1], [max.y, 2]] as const) expect(found).toBeCloseTo(wanted, 5);
  });

  it.each(PLACES)("faces a %s wall outward and leaves the openings free", (side) => {
    const kit = createMeshKit<FacadeMaterial>();
    addFaceWall(kit, { side, at: 10 }, { from: 0, to: 10, bottom: 0, top: 5, material: "brick", openings: [{ from: 2, to: 4, bottom: 1, top: 3 }] });
    const wall = kit.build().get("brick");
    const normal = wall?.getAttribute("normal");
    const outward = side === "north" || side === "west" ? -1 : 1;
    expect(side === "north" || side === "south" ? normal?.getZ(0) : normal?.getX(0)).toBeCloseTo(outward, 5);
    const spots = Array.from({ length: (wall?.getAttribute("position").count ?? 0) / 3 }, (_, index) => {
      const position = wall?.getAttribute("position");
      const middle = [0, 1, 2].reduce((sum, corner) => sum + ((side === "north" || side === "south" ? position?.getX(index * 3 + corner) : position?.getZ(index * 3 + corner)) ?? 0) / 3, 0);
      const high = [0, 1, 2].reduce((sum, corner) => sum + (position?.getY(index * 3 + corner) ?? 0) / 3, 0);
      return { middle, high };
    });
    expect(spots.some(({ middle, high }) => middle > 2 && middle < 4 && high > 1 && high < 3)).toBe(false);
  });

  it("sets the uprights of a glass grid where they were measured", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFaceGrid(kit, { side: "north", at: 0 }, { from: -10, to: 0, bottom: 0, top: 3, uprights: [-4], rails: [], glass: "glass", bar: "steel", out: 0 });
    const bars = kit.build().get("steel")?.getAttribute("position");
    const seen = Array.from({ length: bars?.count ?? 0 }, (_, index) => bars?.getX(index) ?? 0);
    expect(seen.some((x) => Math.abs(x + 4) < 0.05)).toBe(true);
    expect(seen.some((x) => x < -4.1 && x > -9.8)).toBe(false);
  });
});
