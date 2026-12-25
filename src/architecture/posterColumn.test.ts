import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addPosterColumn, POSTER_COLUMN } from "./posterColumn";

const boxOf = (material: FacadeMaterial): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  addPosterColumn(kit, { x: 10, z: -4, ground: 2 });
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox ?? new Box3();
};

describe("poster column", () => {
  it("carries a dome wider than its shaft, with a point on top", () => {
    const [dome, shaft] = [boxOf("copperSheet"), boxOf("darkRoof")];
    expect(dome.max.y).toBeCloseTo(2 + POSTER_COLUMN.high);
    expect(dome.min.y).toBeCloseTo(2 + POSTER_COLUMN.dome.bottom);
    expect(shaft.max.y).toBeGreaterThanOrEqual(dome.min.y);
    expect(dome.max.x - dome.min.x).toBeGreaterThan(shaft.max.x - shaft.min.x);
  });

  it("stands in the ground at its spot", () => {
    const shaft = boxOf("darkRoof");
    expect(shaft.min.y).toBeLessThan(2);
    expect((shaft.min.x + shaft.max.x) / 2).toBeCloseTo(10);
    expect((shaft.min.z + shaft.max.z) / 2).toBeCloseTo(-4);
  });
});
