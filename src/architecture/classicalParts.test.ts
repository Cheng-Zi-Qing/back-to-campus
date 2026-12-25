import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addLeafColumn, addModillionCornice, addPediment, addRoundWindow, CORNICE_REACH, quoinLevels } from "./classicalParts";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const frame = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const heightsOf = (build: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void): readonly number[] => {
  const kit = createMeshKit<FacadeMaterial>();
  build(kit);
  return [...kit.build().values()].flatMap((geometry) => {
    const position = geometry.getAttribute("position");
    return Array.from({ length: position.count }, (_, vertex) => position.getY(vertex));
  });
};

describe("classical parts", () => {
  it("lays corner stones only as high as the wall", async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 30, noNaN: true }), (rise) => {
      const levels = quoinLevels({ bottom: 1, top: 1 + rise, pitch: 0.8, high: 0.5 });
      expect(levels.every((level) => level + 0.5 <= 1 + rise + 1e-9)).toBe(true);
    }));
  });

  it("peaks a pediment at the height asked for, pointed or curved", () => {
    for (const shape of ["triangle", "arc"] as const) {
      const heights = heightsOf((kit) => addPediment(kit, frame, { x: 5, base: 3, peak: 4, width: 3, out: 0.4, shape, stone: "smoothStone" }));
      expect(Math.max(...heights)).toBeCloseTo(4, 2);
      expect(heights.every(Number.isFinite)).toBe(true);
    }
  });

  it("carries a column from the floor to the beam", () => {
    const heights = heightsOf((kit) => addLeafColumn(kit, frame, { x: 5, out: 0.5, floor: 1, top: 9, radius: 0.4, stone: "smoothStone" }));
    expect(Math.min(...heights)).toBeCloseTo(1);
    expect(Math.max(...heights)).toBeCloseTo(9);
  });

  it("hangs a bracketed cornice just under the eaves", () => {
    const heights = heightsOf((kit) => addModillionCornice(kit, frame, { eaves: 8, stone: "smoothStone" }));
    expect(Math.max(...heights)).toBeCloseTo(8);
    expect(Math.min(...heights)).toBeCloseTo(8 - CORNICE_REACH.down);
  });
});

describe("a round window", () => {
  const WINDOW = { x: 5, y: 3, radius: 0.5, ring: 0.2, out: 0.1, stone: "precast" } as const;
  const materialsOf = (window: Parameters<typeof addRoundWindow>[2]): readonly FacadeMaterial[] => {
    const kit = createMeshKit<FacadeMaterial>();
    addRoundWindow(kit, frame, window);
    return [...kit.build().keys()].sort();
  };

  it("has crossing bars unless the photo shows plain glass", () => {
    expect(materialsOf(WINDOW)).toEqual(["glass", "precast", "sash"]);
    expect(materialsOf({ ...WINDOW, hasBars: false })).toEqual(["glass", "precast"]);
  });
});
