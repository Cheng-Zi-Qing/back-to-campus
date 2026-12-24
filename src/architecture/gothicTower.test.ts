import { describe, expect, it } from "vitest";
import { frameOf } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { addCrocketedTurret, addGabledButtress, addTraceryBand } from "./gothicTower";
import { createMeshKit } from "./meshKit";

const south = frameOf({ x: [0, 10], z: [-10, 0] }, "south");
const boundsOf = (draw: (kit: Kit) => void) => {
  const kit = createMeshKit<FacadeMaterial>();
  draw(kit);
  const geometry = kit.build().get("agedStone");
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("Gothic tower parts", () => {
  it("steps a buttress back as it rises and ends it in a gable", () => {
    const box = boundsOf((kit) => addGabledButtress(kit, south, { x: 5, width: 1, foot: 0, stages: [{ top: 6, out: 1.5 }, { top: 9, out: 0.7 }], gable: 0.8, stone: "agedStone" }));
    expect(box?.max.y).toBeCloseTo(9.8);
    expect(box?.max.z).toBeGreaterThanOrEqual(1.5);
    expect(box?.min.y).toBeCloseTo(0);
  });

  it("crowns a turret at the measured height", () => {
    const box = boundsOf((kit) => addCrocketedTurret(kit, { center: { x: 2, z: -3 }, radius: 1, foot: 1, courses: [4], neck: 8, crown: 11, tip: 13, stone: "agedStone" }));
    expect(box?.max.y).toBeCloseTo(13);
    expect(((box?.min.x ?? 0) + (box?.max.x ?? 0)) / 2).toBeCloseTo(2, 1);
  });

  it("keeps blind tracery inside the band it decorates", () => {
    const box = boundsOf((kit) => addTraceryBand(kit, south, { left: 1, right: 9, bottom: 5, top: 7, bay: 0.8, stone: "agedStone" }));
    expect(box?.min.x).toBeGreaterThanOrEqual(0.99);
    expect(box?.max.x).toBeLessThanOrEqual(9.01);
    expect([box?.min.y, box?.max.y]).toEqual([5, 7]);
  });
});
