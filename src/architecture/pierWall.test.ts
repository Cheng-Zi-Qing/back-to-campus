import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addPierWall } from "./pierWall";
import type { PierWall } from "./pierWall";

const WALL: PierWall = { bottom: 0, top: 10, strips: [{ x: 3, width: 0.8, bottom: 1, windows: [[2, 3.5], [6, 7.5]] }, { x: 6, width: 0.8, bottom: 0, windows: [] }] };

function extentOf(wall: PierWall, material: FacadeMaterial): Box3 {
  const kit = createMeshKit<FacadeMaterial>();
  addPierWall(kit, facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 }), wall);
  const geometry = kit.build().get(material);
  if (geometry === undefined) return new Box3();
  geometry.computeBoundingBox();
  return geometry.boundingBox ?? new Box3();
}

describe("addPierWall", () => {
  it("keeps the panels and the glass behind the brick and the ribs in front of it", () => {
    const [panel, glass, brick] = [extentOf(WALL, "sandPrecast"), extentOf(WALL, "glass"), extentOf(WALL, "redBrick")];
    expect(Math.min(...[panel, glass].map(({ min }) => min.z))).toBeGreaterThan(0);
    expect(brick.min.z).toBeLessThan(0);
  });

  it("puts glass only where a window was named", () => {
    const glass = extentOf(WALL, "glass");
    expect(glass.min.y).toBeGreaterThanOrEqual(2);
    expect(glass.max.y).toBeLessThanOrEqual(7.5);
    expect(extentOf({ ...WALL, strips: WALL.strips.slice(1) }, "glass").isEmpty()).toBe(true);
  });

  it("starts a strip at its own foot and ends it at the wall top", () => {
    const strips = extentOf({ ...WALL, strips: WALL.strips.slice(0, 1) }, "sandPrecast");
    expect(strips.min.y).toBeCloseTo(1);
    expect(strips.max.y).toBeCloseTo(10);
  });
});
