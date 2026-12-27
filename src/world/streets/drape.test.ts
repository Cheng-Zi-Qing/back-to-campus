import { MeshStandardMaterial, Raycaster, Vector3 } from "three";
import { createTerrain } from "../terrainMesh";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { asDrawn, drapedHeight } from "./drape";

const area = { west: -40, east: 40, north: -40, south: 40 };
const inside = fc.double({ min: -35, max: 35, noNaN: true });

describe("drapedHeight", () => {
  it("matches the ground exactly on an even slope", async () => {
    const slope = (x: number, z: number): number => 3 + x * 0.2 - z * 0.1;
    await fc.assert(fc.property(inside, inside, (x, z) => {
      expect(drapedHeight({ area, heightAt: slope })(x, z)).toBeCloseTo(slope(x, z), 6);
    }));
  });

  it("lies on the flat triangles that are drawn, not on the finer survey between them", () => {
    const bump = (x: number, z: number): number => (x === 1 && z === 0 ? 5 : 0);
    expect(drapedHeight({ area, heightAt: bump })(1, 0)).toBe(0);
  });

  it("is as high as the mesh one sees, at any spot", async () => {
    const bumpy = { area: { west: -20, east: 20, north: -20, south: 20 }, heightAt: (x: number, z: number): number => Math.sin(x * 1.3) + Math.cos(z * 0.9 + x * 0.4) };
    const mesh = await createTerrain(bumpy, new MeshStandardMaterial());
    mesh.updateMatrixWorld(true);
    const near = mesh.children.flatMap((level) => level.children[0] ?? []);
    for (let spot = 0; spot < 200; spot++) {
      const [x, z] = [-18.9 + ((spot * 7.37) % 37.7), -18.7 + ((spot * 3.91) % 37.3)];
      const [seen] = new Raycaster(new Vector3(x, 50, z), new Vector3(0, -1, 0)).intersectObjects(near);
      expect(asDrawn(bumpy).heightAt(x, z)).toBeCloseTo(seen?.point.y ?? Number.NaN, 3);
    }
  });
});
