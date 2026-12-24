import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addLeaningBand, addLeaningGlass, leaningFrame, leaningPathAt } from "./leaningWall";
import type { LeaningWall } from "./leaningWall";
import { createMeshKit } from "./meshKit";

const wall: LeaningWall = { foot: [{ x: 0, z: 0 }, { x: 10, z: 0 }], head: [{ x: 0, z: -2 }, { x: 10, z: -2 }], bottom: 0, top: 8 };

describe("a wall that leans outwards", () => {
  it("moves steadily from its foot to its head", () => {
    expect(leaningPathAt(wall, 0)).toEqual(wall.foot);
    expect(leaningPathAt(wall, 4)).toEqual([{ x: 0, z: -1 }, { x: 10, z: -1 }]);
    expect(leaningPathAt(wall, 8)).toEqual(wall.head);
  });

  it("gives a frame that follows the slope and faces down and out", () => {
    const { matrix, width } = leaningFrame(wall, { edge: 0, level: 4 });
    expect(width).toBeCloseTo(10);
    const origin = new Vector3().applyMatrix4(matrix);
    const facing = new Vector3(0, 0, 1).applyMatrix4(matrix).sub(origin);
    expect(origin.toArray()).toEqual([10, 4, -1]);
    expect(facing.z).toBeLessThan(0);
    expect(facing.y).toBeLessThan(0);
  });

  it("keeps bands and glass between their own levels", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addLeaningBand(kit, wall, { from: 4, to: 8, material: "brick" });
    addLeaningGlass(kit, wall, { from: 0, to: 4, pane: 2, frameMaterial: "door" });
    const parts = kit.build();
    const levelsOf = (name: FacadeMaterial): readonly number[] => {
      const geometry = parts.get(name);
      geometry?.computeBoundingBox();
      return [geometry?.boundingBox?.min.y ?? NaN, geometry?.boundingBox?.max.y ?? NaN];
    };
    expect(levelsOf("brick")).toEqual([4, 8]);
    expect(levelsOf("groundFacingGlass")).toEqual([0, 4]);
  });
});
