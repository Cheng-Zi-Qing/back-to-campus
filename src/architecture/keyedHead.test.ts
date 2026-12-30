import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addKeyedHead, arcHeight } from "./keyedHead";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const wall = facadeFrame({ x: 0, z: 0 }, { x: 6, z: 0 });

describe("a flat brick arch with three stones", () => {
  it("rises in the middle and comes down to the opening at its ends", () => {
    expect(arcHeight({ width: 2, rise: 0.2 }, 0)).toBeCloseTo(0.2);
    expect(arcHeight({ width: 2, rise: 0.2 }, 1)).toBeCloseTo(0);
    expect(arcHeight({ width: 2, rise: 0.2 }, 0.5)).toBeGreaterThan(0.1);
  });

  it("has a stone at the crown and one at each end, before the wall", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addKeyedHead(kit, wall, { x: 3, bottom: 4, width: 2, rise: 0.2, ring: 0.25, brick: "redBrick", stone: "castStone", fill: "panel" });
    const parts = kit.build();
    const [stone, ring] = [parts.get("castStone"), parts.get("redBrick")];
    stone?.computeBoundingBox();
    ring?.computeBoundingBox();
    expect(stone?.boundingBox?.max.y).toBeGreaterThan(4.45);
    expect(stone?.boundingBox?.min.x).toBeLessThan(2);
    expect(stone?.boundingBox?.max.x).toBeGreaterThan(4);
    expect(ring?.boundingBox?.max.y).toBeCloseTo(4.45, 1);
    expect(stone?.boundingBox?.min.z).toBeLessThan(ring?.boundingBox?.min.z ?? 0);
  });
});
