import { describe, expect, it } from "vitest";
import { addIonicColumn, addSplayedLintel, addUrn, addWoodRailing } from "./georgian";
import { frameOf } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { createMeshKit } from "./meshKit";

const frame = frameOf({ x: [0, 10], z: [-5, 0] }, "south");
const boundsOf = (draw: (kit: Kit) => void) => {
  const kit = createMeshKit<FacadeMaterial>();
  draw(kit);
  const geometry = kit.build().get("paleMetal");
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("Georgian parts", () => {
  it("stands a column exactly between its floor and its beam", () => {
    const box = boundsOf((kit) => addIonicColumn(kit, frame, { x: 4, out: 2, floor: 1, top: 6, radius: 0.3, stone: "paleMetal" }));
    expect(box?.min.y).toBeCloseTo(1);
    expect(box?.max.y).toBeCloseTo(6);
    expect(((box?.min.x ?? 0) + (box?.max.x ?? 0)) / 2).toBeCloseTo(4, 1);
  });

  it("spreads a lintel wider at the top than the window below it", () => {
    const box = boundsOf((kit) => addSplayedLintel(kit, frame, { x: 5, bottom: 3, width: 1, high: 0.3, splay: 0.2, stone: "paleMetal" }));
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(1.4);
    expect(box?.min.y).toBeCloseTo(3);
  });

  it("sets an urn on its pedestal", () => {
    const box = boundsOf((kit) => addUrn(kit, { x: 2, y: 7, z: 3 }, { height: 0.6, stone: "paleMetal" }));
    expect(box?.min.y).toBeCloseTo(7);
    expect(box?.max.y).toBeCloseTo(7.6);
  });

  it("runs a railing the whole length of the edge", () => {
    const box = boundsOf((kit) => addWoodRailing(kit, frame, { left: 1, right: 9, floor: 4, height: 0.95, material: "paleMetal" }));
    expect(box?.min.x).toBeLessThan(1.1);
    expect(box?.max.x).toBeGreaterThan(8.9);
    expect(box?.max.y).toBeCloseTo(4.95 + 0.08);
  });
});
