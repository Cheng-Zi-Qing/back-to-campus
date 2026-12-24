import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlantedBlock, heightUnder } from "./slantedBlock";
import type { Slope } from "./slantedBlock";

const SQUARE = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }] as const;
const FLAT: Slope = { at: { x: 0, z: 0 }, height: 6, rise: { x: 0, z: 0 } };
const build = (slopes: readonly Slope[]) => {
  const kit = createMeshKit<FacadeMaterial>();
  addSlantedBlock(kit, { outline: SQUARE, foot: 0, slopes, wall: "steel", roof: "roof" });
  return kit.build();
};
const verticesOf = (parts: ReturnType<typeof build>, name: FacadeMaterial) => {
  const position = parts.get(name)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({ x: position?.getX(index) ?? 0, y: position?.getY(index) ?? 0, z: position?.getZ(index) ?? 0 }));
};
const slope = fc.record({ at: fc.constant({ x: 5, z: 5 }), height: fc.double({ min: 4, max: 9, noNaN: true }), rise: fc.record({ x: fc.double({ min: -0.35, max: 0.35, noNaN: true }), z: fc.double({ min: -0.35, max: 0.35, noNaN: true }) }) });

describe("slanted block", () => {
  it("covers the whole plan with its roof, whatever the slopes", async () => {
    await fc.assert(fc.property(fc.array(slope, { minLength: 1, maxLength: 3 }), (slopes) => {
      const roof = verticesOf(build(slopes), "roof");
      const area = Array.from({ length: roof.length / 3 }, (_, index) => {
        const [a, b, c] = roof.slice(index * 3, index * 3 + 3);
        return a && b && c ? Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2 : 0;
      }).reduce((sum, part) => sum + part, 0);
      expect(area).toBeCloseTo(100, 1);
    }));
  });

  it("keeps the top of every wall and roof corner under the lowest slope", async () => {
    await fc.assert(fc.property(fc.array(slope, { minLength: 1, maxLength: 3 }), (slopes) => {
      const parts = build(slopes);
      for (const { x, y, z } of [...verticesOf(parts, "roof"), ...verticesOf(parts, "steel")]) expect(y).toBeLessThan(heightUnder(slopes)({ x, z }) + 0.01);
    }));
  });

  it("breaks a wall where a slope meets the flat top", () => {
    const eaves: Slope = { at: { x: 0, z: 0 }, height: 3, rise: { x: 1, z: 0 } };
    const tops = verticesOf(build([FLAT, eaves]), "steel").filter(({ x, y, z }) => Math.abs(x - 3) < 1e-3 && Math.abs(y - 6) < 1e-3 && (z < 1e-3 || z > 9.99));
    expect(tops.length).toBeGreaterThan(0);
  });
});
