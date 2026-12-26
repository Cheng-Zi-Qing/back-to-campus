import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addArcSlab, arcPath, chordFrames } from "./arcWall";
import type { FacadeMaterial, Kit } from "./facade";
import { createMeshKit } from "./meshKit";

const CENTER = { x: 10, z: 20 };
const boxOf = (add: (kit: Kit) => void): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  return [...kit.build().values()].reduce((all, geometry) => all.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)), new Box3());
};

describe("arc wall", () => {
  it("runs from the first angle to the last at the radius given", () => {
    const path = arcPath({ center: CENTER, radius: 5, from: 0, to: 90 });
    expect(path[0]?.x).toBeCloseTo(15);
    expect(path.at(-1)?.z).toBeCloseTo(25);
    for (const { x, z } of path) expect(Math.hypot(x - 10, z - 20)).toBeCloseTo(5);
  });

  it("fills the ring between two radii and two heights", () => {
    const { min, max } = boxOf((kit) => addArcSlab(kit, "concrete", { center: CENTER, from: 0, to: 90, inner: 4, outer: 5, bottom: 1, top: 3 }));
    expect([min.y, max.y]).toEqual([1, 3]);
    expect(max.x).toBeCloseTo(15, 1);
    expect(min.x).toBeCloseTo(10, 1);
  });

  it("gives one outward frame for each chord", () => {
    const frames = chordFrames({ center: CENTER, radius: 5, from: 0, to: 90 }, 3);
    expect(frames).toHaveLength(3);
    for (const { matrix, width } of frames) {
      expect(width).toBeCloseTo(2 * 5 * Math.sin(Math.PI / 12));
      const [, , , , , , , , outX = 0, , outZ = 0] = matrix.elements;
      expect(outX + outZ).toBeGreaterThan(0.9);
    }
  });
});
