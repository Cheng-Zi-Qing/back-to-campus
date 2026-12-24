import { describe, expect, it } from "vitest";
import { addBox } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { createOpeningProbe } from "./openingProbe";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 0, z: -10 }, { x: 0, z: 0 });
const spot = { x: 0, z: -5, inward: [-1, 0], floor: 0 } as const;

describe("probing an opening", () => {
  it("tells a dark plate on the wall from a real opening", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBox(kit, frame, "bronze", { x: 5, bottom: 0, top: 3, width: 4, back: 0, front: 0.1 });
    expect(createOpeningProbe(kit.build())(spot)).toMatchObject({ material: "bronze", width: 0 });
  });

  it("measures how deep, wide and high a real opening is", () => {
    const kit = createMeshKit<FacadeMaterial>();
    for (const x of [1.5, 8.5]) addBox(kit, frame, "castStone", { x, bottom: 0, top: 3, width: 3, back: -1, front: 0 });
    addBox(kit, frame, "castStone", { x: 5, bottom: 2.5, top: 3, width: 4, back: -1, front: 0 });
    addBox(kit, frame, "door", { x: 5, bottom: 0, top: 3, width: 10, back: -6, front: -5 });
    const { depth, width, headroom, material } = createOpeningProbe(kit.build())(spot);
    expect(material).toBe("door");
    expect(depth).toBeCloseTo(5, 5);
    expect(width).toBeCloseTo(4, 5);
    expect(headroom).toBeCloseTo(2.5, 5);
  });
});
