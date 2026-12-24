import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGlazedWall, evenly } from "./glazedWall";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

describe("wall with glass set back in tall openings", () => {
  it("keeps the glass behind the wall face and inside its opening", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlazedWall(kit, facadeFrame({ x: 0, z: 0 }, { x: 20, z: 0 }), { foot: 0, top: 30, wall: "panel", frameMaterial: "door", depth: 0.5, glazing: [{ opening: { x: 5, bottom: 8, width: 3, height: 15 }, columns: 3, rows: 6 }] });
    const glass = kit.build().get("curtainGlass");
    glass?.computeBoundingBox();
    const box = glass?.boundingBox;
    expect(box?.min.z).toBeGreaterThan(0.3);
    expect(box?.min.y).toBeCloseTo(8);
    expect(box?.max.y).toBeCloseTo(23);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(3);
  });

  it("spaces bays evenly", () => {
    expect(evenly({ count: 3, start: 2, pitch: 6.5 })).toEqual([2, 8.5, 15]);
  });
});
