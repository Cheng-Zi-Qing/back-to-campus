import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addProjectingBox } from "./projectingBox";

describe("a box window standing out of a wall", () => {
  it("fills its profile across its width and points outwards", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addProjectingBox(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { x: 5, width: 4, profile: [{ out: 0, y: 1 }, { out: 1.5, y: 1.4 }, { out: 1, y: 3 }, { out: 0, y: 3 }], material: "brick" });
    const geometry = kit.build().get("brick");
    geometry?.computeBoundingBox();
    expect(geometry?.boundingBox?.min.toArray()).toEqual([3, 1, 0]);
    expect(geometry?.boundingBox?.max.toArray()).toEqual([7, 3, 1.5]);
    const normal = geometry?.getAttribute("normal");
    const position = geometry?.getAttribute("position");
    for (let vertex = 0; vertex < (position?.count ?? 0); vertex++) {
      const sideways = normal?.getX(vertex) ?? 0;
      if (Math.abs(sideways) > 0.9) expect(Math.sign(sideways)).toBe(Math.sign((position?.getX(vertex) ?? 0) - 5));
    }
  });
});
