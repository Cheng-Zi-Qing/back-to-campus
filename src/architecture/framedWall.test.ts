import * as fc from "fast-check";
import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addFramedWall } from "./framedWall";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const LOOK = { wall: "brownBrick", frame: "precast", sash: "maroonSteel" } as const;
const boxOf = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, name: FacadeMaterial): Box3 =>
  new Box3().setFromBufferAttribute(requirePresent(kit.build().get(name), name).getAttribute("position") as never);

describe("a wall in a concrete frame", () => {
  it("keeps the frame within the wall and stands it in front of the brick, for any size", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 6 }), fc.integer({ min: 1, max: 5 }), fc.double({ min: 6, max: 11, noNaN: true }), (bays, storeys, bay) => {
      const kit = createMeshKit<FacadeMaterial>();
      const width = bays * bay;
      addFramedWall(kit, facadeFrame({ x: width, z: 0 }, { x: 0, z: 0 }), { foot: -3, base: 0, storey: 2.86, storeys, bays, look: LOOK, isBlank: false });
      const [frame, brick] = [boxOf(kit, "precast"), boxOf(kit, "brownBrick")];
      expect(frame.min.x).toBeGreaterThan(-0.4);
      expect(frame.max.x).toBeLessThan(width + 0.4);
      expect(frame.max.y).toBeCloseTo(storeys * 2.86, 3);
      expect(Math.max(Math.abs(frame.min.z), Math.abs(frame.max.z))).toBeGreaterThan(Math.max(Math.abs(brick.min.z), Math.abs(brick.max.z)));
    }), { numRuns: 25 });
  });

  it("leaves the windows out of a blank wall", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFramedWall(kit, facadeFrame({ x: 8, z: 0 }, { x: 0, z: 0 }), { foot: -3, base: 0, storey: 2.86, storeys: 3, bays: 1, look: LOOK, isBlank: true });
    expect(kit.build().has("maroonSteel")).toBe(false);
  });
});
