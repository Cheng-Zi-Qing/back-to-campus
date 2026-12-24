import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addGlassUnderRoof, addTiltedSlab, planeThrough } from "./tiltedRoof";

const outline = [{ x: 0, z: -6 }, { x: 10, z: -6 }, { x: 10, z: 0 }, { x: 0, z: 0 }];
const heightAt = planeThrough([{ x: 0, z: 0, y: 5 }, { x: 10, z: 0, y: 8 }, { x: 0, z: -6, y: 5 }]);

describe("a tilted roof and the glass below it", () => {
  it("fits a plane through three measured spots", () => {
    expect(heightAt({ x: 0, z: 0 })).toBeCloseTo(5);
    expect(heightAt({ x: 10, z: 0 })).toBeCloseTo(8);
    expect(heightAt({ x: 5, z: -6 })).toBeCloseTo(6.5);
  });

  it("follows the plane on both faces of the slab", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addTiltedSlab(kit, { outline, heightAt, thick: 0.5, material: "copper" });
    const geometry = kit.build().get("copper");
    geometry?.computeBoundingBox();
    expect(geometry?.boundingBox?.min.y).toBeCloseTo(4.5);
    expect(geometry?.boundingBox?.max.y).toBeCloseTo(8);
  });

  it("never lets the glass rise through the roof", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlassUnderRoof(kit, { path: outline, bottom: 1, topAt: heightAt, pane: 2, frameMaterial: "door" });
    const position = kit.build().get("curtainGlass")?.getAttribute("position");
    for (let vertex = 0; vertex < (position?.count ?? 0); vertex++) {
      const spot = { x: position?.getX(vertex) ?? 0, z: position?.getZ(vertex) ?? 0 };
      expect(position?.getY(vertex) ?? Infinity).toBeLessThanOrEqual(heightAt(spot) + 1e-4);
    }
  });
});
