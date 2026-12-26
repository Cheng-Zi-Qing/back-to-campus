import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addBedShrubs } from "./bedShrub";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const SHRUB = { x: 3, y: 2, z: -4, high: 1.2, spread: 0.7 };
const built = (leaf: number) => {
  const kit = createMeshKit<FacadeMaterial>();
  addBedShrubs(kit, [SHRUB], { material: "leafGreen", leaf });
  return kit.build().get("leafGreen");
};

describe("shrubs in a raised bed", () => {
  it("stand on the soil they are given, as high and wide as asked", () => {
    const { min, max } = new Box3().setFromBufferAttribute(built(0.1)?.getAttribute("position") as never);
    expect(min.y).toBeGreaterThan(SHRUB.y - 0.15);
    expect(max.y).toBeGreaterThan(SHRUB.y + SHRUB.high * 0.9);
    expect(max.y).toBeLessThan(SHRUB.y + SHRUB.high + 0.1);
    expect(max.x - SHRUB.x).toBeLessThan(SHRUB.spread + 0.1);
    expect(max.x - SHRUB.x).toBeGreaterThan(SHRUB.spread * 0.8);
  });

  it("carry fewer leaves when the leaves are large", () => {
    expect(built(0.2)?.getAttribute("position").count ?? 0).toBeLessThan((built(0.1)?.getAttribute("position").count ?? 0) / 2);
  });
});
