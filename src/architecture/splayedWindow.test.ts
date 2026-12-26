import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addSplayedWindow } from "./splayedWindow";

const WALL = facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 });
const WINDOW = { x: 4, width: 0.95, bottom: 1, top: 3, sides: 0.2, above: 0.14, below: 0.24, glassAt: 0.06, rimAt: 0.34, concrete: "precast", bars: "bronze" } as const;

function boxOf(material: FacadeMaterial): Box3 {
  const kit = createMeshKit<FacadeMaterial>();
  addSplayedWindow(kit, WALL, WINDOW);
  const geometry = kit.build().get(material);
  if (geometry === undefined) throw new Error(`no ${material}`);
  return new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never);
}

describe("a window in a projecting concrete box with splayed sides", () => {
  it("stands out from the wall as a box wider and taller than its glass", () => {
    const { min, max } = boxOf("precast");
    expect([min.y, max.y]).toEqual([expect.closeTo(0.76), expect.closeTo(3.14)]);
    expect(max.x - min.x).toBeCloseTo(1.35);
    expect([min.z, max.z]).toEqual([expect.closeTo(-0.34), expect.closeTo(0)]);
  });

  it("keeps the glass at the bottom of the splay, in front of the wall", () => {
    const { min, max } = boxOf("curtainGlass");
    expect(max.x - min.x).toBeCloseTo(0.95);
    expect(min.z).toBeCloseTo(-0.06);
  });
});
