import { describe, expect, it } from "vitest";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addScreenRows } from "./paneScreen";

const cornersOf = (build: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void, material: FacadeMaterial) => {
  const kit = createMeshKit<FacadeMaterial>();
  build(kit);
  const position = kit.build().get(material)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({ x: position?.getX(index) ?? 0, y: position?.getY(index) ?? 0, z: position?.getZ(index) ?? 0 }));
};

describe("a screen of glass panes", () => {
  const frame = frameOf({ x: [0, 12], z: [-1, 0] }, "south");
  const rows = [{ bottom: 3, top: 5 }, { bottom: 6, top: 9 }] as const;
  const draw = (gap?: { from: number; to: number; above: number }) => cornersOf((kit) => addScreenRows(kit, frame, { bays: 6, rows, glass: "seaFrostedGlass", post: "steel", postDepth: 0.2, ...(gap === undefined ? {} : { gap }) }), "seaFrostedGlass");

  it("leaves the strip between two rows open", () => {
    expect(draw().some(({ y }) => y > 5.01 && y < 5.99)).toBe(false);
  });

  it("leaves out the panes that another part of the building takes the place of", () => {
    const upper = draw({ from: 4, to: 8, above: 6 }).filter(({ y }) => y > 8.9);
    expect(upper.some(({ x }) => x > 4.1 && x < 7.9)).toBe(false);
    expect(upper.some(({ x }) => x < 3)).toBe(true);
    expect(draw({ from: 4, to: 8, above: 6 }).filter(({ y }) => y < 5.1).some(({ x }) => x > 5 && x < 7)).toBe(true);
  });

  it("draws one bar where two rows meet, not two in the same place", () => {
    const bars = cornersOf((kit) => addScreenRows(kit, frame, { bays: 1, rows: [{ bottom: 3, top: 5 }, { bottom: 5, top: 7 }], glass: "seaFrostedGlass", post: "steel", postDepth: 0.2 }), "steel");
    expect(bars).toHaveLength((3 + 2) * 36);
  });
});
