import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGateIsland, addStreetSign } from "./gateIsland";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 0, z: -12 }, { x: 0, z: 0 });
const island = { along: 6, width: 1, back: 0, front: 4, foot: 0, top: 0.2, posts: [{ along: 6, out: 3.8, foot: 0.2, top: 1.4 }], cabinets: [{ along: 6, out: 2, foot: 0.2, top: 1.3 }], arms: [{ from: 5.6, to: 2.4, out: 2, height: 0.95 }] } as const;

describe("a gate island", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addGateIsland(kit, frame, island);
  const parts = kit.build();
  const rangeOf = (material: FacadeMaterial, axis: "x" | "y" | "z") => {
    const geometry = parts.get(material);
    geometry?.computeBoundingBox();
    return [geometry?.boundingBox?.min[axis], geometry?.boundingBox?.max[axis]];
  };

  it("reaches an arm across the lane at the height asked", () => {
    const [low = 0, high = 0] = rangeOf("paleMetal", "z");
    expect(high - low).toBeGreaterThan(3.2);
    expect(rangeOf("goldPanel", "y")[1]).toBeCloseTo(1.4, 5);
  });

  it("stands everything on the island and nothing below it", () => {
    for (const material of parts.keys()) expect(rangeOf(material, "y")[0]).toBeGreaterThan(-0.001);
  });
});

describe("a sign on a movable base", () => {
  it("stands on the ground and ends at the height asked", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addStreetSign(kit, frame, { along: 6, out: 5, foot: 1, top: 3.4 });
    const heights = [...kit.build().values()].flatMap((geometry) => { geometry.computeBoundingBox(); return [geometry.boundingBox?.min.y ?? 0, geometry.boundingBox?.max.y ?? 0]; });
    expect(Math.min(...heights)).toBeCloseTo(1, 5);
    expect(Math.max(...heights)).toBeCloseTo(3.4, 5);
  });
});
