import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlottedWall, slottedWallRings } from "./slottedWall";

const WALL = { path: [{ x: 0, z: 0 }, { x: 0, z: 10 }], foot: -1, slotFrom: 1.5, top: 4, thick: 0.7, pier: 1, slot: 0.35, stone: "coursedLimestone" } as const;

describe("a garden wall with tall slots", () => {
  it("runs from its foot to its top along the path", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSlottedWall(kit, WALL);
    const box = new Box3().setFromBufferAttribute(kit.build().get("coursedLimestone")?.getAttribute("position") as never);
    expect([box.min.y, box.max.y]).toEqual([-1, 4]);
    expect(box.min.z).toBeCloseTo(0, 1);
    expect(box.max.z).toBeCloseTo(10, 1);
  });

  it("blocks the way as one ring for each piece of the path, as thick as the wall", () => {
    const rings = slottedWallRings(WALL);
    expect(rings).toHaveLength(1);
    const xs = rings[0]?.map(([x]) => x) ?? [];
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.7);
  });
});
