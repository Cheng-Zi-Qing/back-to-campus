import { describe, expect, it } from "vitest";
import { addBrickArch } from "./brickArch";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const frame = frameOf({ x: [0, 4], z: [0, 4] }, "south");

function built(): ReadonlyMap<FacadeMaterial, readonly number[]> {
  const kit = createMeshKit<FacadeMaterial>();
  addBrickArch(kit, frame, { x: 2, springing: 3, radius: 0.5, course: 0.2, brick: "redBrick", mortar: "precast" });
  return new Map([...kit.build()].map(([material, geometry]) => {
    const position = geometry.getAttribute("position");
    return [material, Array.from({ length: position.count }, (_, index) => Math.hypot(position.getX(index) - 2, position.getY(index) - 3))] as const;
  }));
}

describe("ring of upright bricks over a round opening", () => {
  it("lies between the opening and one brick above it", () => {
    for (const radii of built().values()) {
      expect(Math.min(...radii)).toBeGreaterThan(0.49);
      expect(Math.max(...radii)).toBeLessThan(0.71);
    }
  });

  it("shows bricks apart from each other on a bed of mortar", () => {
    expect([...built().keys()].toSorted()).toEqual(["precast", "redBrick"]);
  });
});
