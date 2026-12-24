import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSlabRoof, slitsAlong } from "./slabRoof";

const slits = { sill: 2.4, height: 2.6, width: 0.4, pitch: 3 };

describe("a heavy slab roof over a storey of slits", () => {
  it("keeps the slits off the corners", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.5, max: 90, noNaN: true }), (length) => {
      for (const { x, width } of slitsAlong(length, slits)) {
        expect(x - width / 2).toBeGreaterThanOrEqual(1.2 - 1e-9);
        expect(x + width / 2).toBeLessThanOrEqual(length - 1.2 + 1e-9);
      }
    }));
  });

  it("carries the slab past the walls on every side", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const outline = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 12 }, { x: 0, z: 12 }];
    addSlabRoof(kit, { outline, slab: { bottom: 6, top: 8, out: 2 }, storey: { bottom: 1, band: 0.4 }, slits, wall: "redBrick", trim: "precast" });
    const position = kit.build().get("precast")?.getAttribute("position");
    const xs = Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getX(vertex) ?? 0);
    expect(Math.min(...xs)).toBeCloseTo(-2);
    expect(Math.max(...xs)).toBeCloseTo(22);
  });

  it("sinks the roof surface behind its rim when the scan measured it lower", () => {
    const kit = createMeshKit<FacadeMaterial>();
    const outline = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 12 }, { x: 0, z: 12 }];
    addSlabRoof(kit, { outline, slab: { bottom: 6, top: 8, out: 2, surface: 7.2 }, storey: { bottom: 1, band: 0.4 }, slits, wall: "redBrick", trim: "precast" });
    const heights = (material: FacadeMaterial): number[] => {
      const position = kit.build().get(material)?.getAttribute("position");
      return Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getY(vertex) ?? 0);
    };
    expect(new Set(heights("roof").map((y) => y.toFixed(1)))).toEqual(new Set(["7.2"]));
    expect(Math.max(...heights("precast"))).toBeCloseTo(8);
  });
});
