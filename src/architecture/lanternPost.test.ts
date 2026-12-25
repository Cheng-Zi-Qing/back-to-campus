import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addLanternPost } from "./lanternPost";
import { createMeshKit } from "./meshKit";
import { addWaveRack } from "./waveRack";

const boxOf = (add: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void): Box3 => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  return [...kit.build().values()].reduce((all, geometry) => all.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)), new Box3());
};

describe("street furniture of the old campus", () => {
  it("stands a lantern post on the ground up to its height", () => {
    const box = boxOf((kit) => addLanternPost(kit, { x: 4, z: 6, ground: 1, high: 3.6 }));
    expect(box.min.y).toBeLessThanOrEqual(1);
    expect(box.max.y).toBeCloseTo(4.6, 1);
    expect((box.min.x + box.max.x) / 2).toBeCloseTo(4, 1);
    expect(box.max.x - box.min.x).toBeLessThan(0.8);
  });

  it("bends a wave rack along its line, both ends in the ground", () => {
    const box = boxOf((kit) => addWaveRack(kit, { from: { x: 0, z: 0 }, to: { x: 3, z: 0 }, ground: 2, waves: 3 }));
    expect(box.min.y).toBeLessThan(2);
    expect(box.max.y).toBeCloseTo(2.9, 1);
    expect(box.max.x - box.min.x).toBeCloseTo(3, 0);
    expect(box.max.z - box.min.z).toBeLessThan(0.2);
  });
});
