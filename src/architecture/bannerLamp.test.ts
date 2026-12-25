import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import { addBannerLamp, BANNER_LAMP } from "./bannerLamp";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const boxesOf = (turn?: number): ReadonlyMap<FacadeMaterial, Box3> => {
  const kit = createMeshKit<FacadeMaterial>();
  addBannerLamp(kit, { x: 10, z: 20, ground: 3, ...(turn === undefined ? {} : { turn }) });
  return new Map([...kit.build()].map(([material, geometry]) => [material, new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)]));
};

describe("street lamp with banners", () => {
  it("stands on its stone block and reaches its height", () => {
    const boxes = boxesOf();
    expect(boxes.get("concrete")?.min.y).toBeLessThan(3);
    expect(boxes.get("concrete")?.max.y).toBeCloseTo(3 + BANNER_LAMP.block.high, 2);
    expect(boxes.get("steelSheet")?.max.y).toBeCloseTo(3 + BANNER_LAMP.high, 1);
  });

  it("hangs one banner on each side of the post, clear of it", () => {
    const [gold, black] = [boxesOf().get("goldPanel"), boxesOf().get("darkRoof")];
    expect(gold?.min.x).toBeGreaterThan(10);
    expect(black?.max.x).toBeLessThan(10);
    expect(gold?.min.y).toBeGreaterThan(3 + 2.4);
  });

  it("turns its arm across the street", () => {
    const { min, max } = boxesOf(Math.PI / 2).get("downlight") ?? new Box3();
    expect(max.z - min.z).toBeGreaterThan(1);
    expect(max.x - min.x).toBeLessThan(0.7);
  });
});
