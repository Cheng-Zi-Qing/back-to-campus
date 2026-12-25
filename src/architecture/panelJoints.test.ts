import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPanelJoints, jointLines } from "./panelJoints";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 0, z: 0 }, { x: 12, z: 0 });
const wall = { left: 0, right: 12, bottom: 20, top: 26, panel: { wide: 3, high: 1 } };

describe("joints of a wall of metal panels", () => {
  it("draws a line between panels and none on the edges of the wall", () => {
    expect(jointLines(wall)).toEqual({ upright: [3, 6, 9], level: [21, 22, 23, 24, 25] });
  });

  it("spreads panels evenly when the wall is no whole number of panels", () => {
    expect(jointLines({ ...wall, right: 10 }).upright).toEqual([10 / 3, 20 / 3]);
  });

  it("stays on the wall and stands just proud of it", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addPanelJoints(kit, frame, wall);
    const { min, max } = new Box3().setFromBufferAttribute(kit.build().get("lightMetal")?.getAttribute("position") as never);
    expect(min.y).toBeGreaterThanOrEqual(20);
    expect(max.y).toBeLessThanOrEqual(26);
    expect(Math.max(Math.abs(min.z), Math.abs(max.z))).toBeLessThan(0.05);
  });
});
