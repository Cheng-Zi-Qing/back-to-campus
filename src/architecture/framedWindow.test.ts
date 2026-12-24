import { describe, expect, it } from "vitest";
import { createMeshKit } from "./meshKit";
import type { FacadeMaterial } from "./facade";
import { addFramedWindow } from "./framedWindow";
import { facadeFrame } from "./parts";

const FRAME = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });

function heightsOf(screens: readonly (readonly [number, number])[], material: FacadeMaterial): readonly number[] {
  const kit = createMeshKit<FacadeMaterial>();
  addFramedWindow(kit, FRAME, { left: 2, right: 8, bottom: 1, top: 5, panes: 1, screens });
  const position = kit.build().get(material)?.getAttribute("position");
  if (position === undefined) return [];
  const heights = Array.from({ length: position.count }, (_, index) => Number(position.getY(index).toFixed(3)));
  return [...new Set(heights)].sort((low, high) => low - high);
}

describe("addFramedWindow", () => {
  it("fills the whole opening with clear glass when there is no screen", () => {
    expect(heightsOf([], "curtainGlass")).toEqual([1, 5]);
  });

  it("leaves the clear glass out behind a frosted screen, so the two never flicker", () => {
    expect(heightsOf([[2, 3]], "curtainGlass")).toEqual([1, 2, 3, 5]);
    expect(heightsOf([[2, 3]], "frostedGlass")).toEqual([2, 3]);
  });

  it("starts the clear glass above a screen that stands on the sill", () => {
    expect(heightsOf([[1, 3]], "curtainGlass")).toEqual([3, 5]);
  });
});
