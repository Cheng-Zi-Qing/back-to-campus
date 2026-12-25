import { describe, expect, it } from "vitest";
import { addDormWall } from "./dormWindow";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const boxOf = (name: FacadeMaterial, cooler?: { side: "left" | "right"; at: "top" | "bottom" }) => {
  const kit = createMeshKit<FacadeMaterial>();
  addDormWall(kit, frame, { foot: 0, top: 4, wall: "salmonBrick", windows: [{ x: 5, sill: 1, width: 2, height: 1.6, panes: [2, 3], ...(cooler === undefined ? {} : { cooler }) }] });
  const part = kit.build().get(name);
  part?.computeBoundingBox();
  return part?.boundingBox;
};

describe("wall of dormitory windows", () => {
  it("opens the wall where the window stands and sets the frame back in it", () => {
    expect(boxOf("paleMetal")?.max.z).toBeLessThan(0.1);
    expect(boxOf("paleMetal")?.min.y).toBeCloseTo(0.93, 2);
  });

  it("hangs no air conditioner unless asked", () => {
    expect(boxOf("lightMetal")).toBeUndefined();
  });

  it("hangs the air conditioner outside, in the pane it was seen in", () => {
    const box = boxOf("lightMetal", { side: "left", at: "top" });
    expect(box?.max.z).toBeGreaterThan(0.2);
    expect(box?.max.x).toBeLessThan(5);
    expect(box?.min.y).toBeGreaterThan(1.9);
  });
});
