import { Box3 } from "three";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createMeshKit } from "./meshKit";
import type { FacadeMaterial } from "./facade";
import { addSolidSteps } from "./solidSteps";
import type { SolidSteps } from "./solidSteps";

const stepsOf = (steps: SolidSteps) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSolidSteps(kit, steps);
  const position = kit.build().get(steps.material)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({ x: position?.getX(index) ?? 0, y: position?.getY(index) ?? 0, z: position?.getZ(index) ?? 0 }));
};
const WEST_STEPS: SolidSteps = { foot: { x: 0, y: 0, z: 0 }, head: { x: 4, y: 1, z: 0 }, wide: 2, risers: 5, deep: 0.5, material: "concrete" };

describe("solid steps between two points", () => {
  it("fill the run and the width and end one riser below the head", () => {
    const { min, max } = new Box3().setFromPoints(stepsOf(WEST_STEPS) as never);
    expect([min.x, max.x, min.z, max.z].map((value) => Number(value.toFixed(3)) + 0)).toEqual([0, 4, -1, 1]);
    expect(max.y).toBeCloseTo(0.8);
    expect(min.y).toBeCloseTo(-0.3);
  });

  it("rise towards the head whichever way they are turned", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), (turn) => {
      const head = { x: 4 * Math.cos(turn), y: 1, z: 4 * Math.sin(turn) };
      const highest = stepsOf({ ...WEST_STEPS, head }).filter(({ y }) => Math.abs(y - 0.8) < 1e-6);
      expect(highest.length).toBeGreaterThan(0);
      for (const { x, z } of highest) expect(x * Math.cos(turn) + z * Math.sin(turn)).toBeGreaterThan(2.99);
    }));
  });
});
