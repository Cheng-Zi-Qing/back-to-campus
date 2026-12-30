import { describe, expect, it } from "vitest";
import { cantedBayOutline, addCantedBay } from "./cantedBay";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const plan = { from: 2, to: 7, cant: 1, out: 0.8 } as const;
const style = { window: { kind: "hung", lights: [1, 1], frame: "panel" } } as const;

describe("a bay with slanted sides", () => {
  it("stands before its wall, clockwise from above, on every side of a house", () => {
    expect(cantedBayOutline({ ...plan, face: { side: "north", at: 10 } })).toEqual([{ x: 2, z: 10 }, { x: 3, z: 9.2 }, { x: 6, z: 9.2 }, { x: 7, z: 10 }]);
    expect(cantedBayOutline({ ...plan, face: { side: "south", at: 10 } })).toEqual([{ x: 7, z: 10 }, { x: 6, z: 10.8 }, { x: 3, z: 10.8 }, { x: 2, z: 10 }]);
    expect(cantedBayOutline({ ...plan, face: { side: "west", at: 10 } })[1]).toEqual({ x: 9.2, z: 6 });
    expect(cantedBayOutline({ ...plan, face: { side: "east", at: 10 } })[1]).toEqual({ x: 10.8, z: 3 });
  });

  it("has a window in each of its three walls", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addCantedBay(kit, { ...plan, face: { side: "north", at: 10 }, foot: 1, top: 5, material: "redBrick", front: { wide: 1.5, bottom: 2, top: 4, style }, sides: { wide: 0.7, bottom: 2, top: 4, style } });
    const parts = kit.build();
    const [wall, glass] = ["redBrick", "glass"].map((name) => parts.get(name as FacadeMaterial));
    wall?.computeBoundingBox();
    glass?.computeBoundingBox();
    expect([wall?.boundingBox?.min.z, wall?.boundingBox?.min.y, wall?.boundingBox?.max.y]).toEqual([9.2, 1, 5].map((value) => expect.closeTo(value)));
    expect(glass?.boundingBox?.min.x).toBeLessThan(3);
    expect(glass?.boundingBox?.max.x).toBeGreaterThan(6);
  });
});
