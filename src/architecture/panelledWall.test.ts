import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPanelledWall, panelledWallRing } from "./panelledWall";

const WALL = { from: { x: 0, z: 0, top: 1 }, to: { x: 8, z: 0, top: 0.4 }, foot: -0.5, thick: 0.3, panel: 1.15, stone: "precast" } as const;

describe("a low wall of precast panels beside a ramp", () => {
  it("runs from one top to the other and stands on its foot", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPanelledWall(kit, WALL);
    const position = kit.build().get("precast")?.getAttribute("position");
    if (position === undefined) throw new Error("no wall");
    const box = new Box3().setFromBufferAttribute(position as never);
    expect([box.min.y, box.max.y]).toEqual([-0.5, expect.closeTo(1)]);
    const lowEnd = Array.from({ length: position.count }, (_, index) => index).filter((index) => position.getX(index) > 7.99).map((index) => position.getY(index));
    expect(Math.max(...lowEnd)).toBeCloseTo(0.4, 1);
  });

  it("blocks the way as one ring as thick as the wall", () => {
    expect(panelledWallRing(WALL)).toEqual([[0, -0.15], [8, -0.15], [8, 0.15], [0, 0.15]]);
  });
});
