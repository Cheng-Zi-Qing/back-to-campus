import { describe, expect, it } from "vitest";
import { InvariantError } from "../invariant";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const frame = frameOf({ x: [0, 10], z: [-5, 0] }, "south");
const box = { x: 5, bottom: 0, top: 1, width: 1 } as const;

describe("a box on a wall", () => {
  it("reaches from its back to its front, both measured outwards from the wall", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBox(kit, frame, "redBrick", { ...box, back: -0.4, front: 0.1 });
    const geometry = kit.build().get("redBrick");
    geometry?.computeBoundingBox();
    expect(geometry?.boundingBox?.min.z).toBeCloseTo(-0.4);
    expect(geometry?.boundingBox?.max.z).toBeCloseTo(0.1);
  });

  it("refuses a front that lies behind the back", () => {
    expect(() => addBox(createMeshKit<FacadeMaterial>(), frame, "redBrick", { ...box, back: 0.4, front: 0.1 })).toThrow(InvariantError);
  });
});
