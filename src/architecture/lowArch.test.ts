import { describe, expect, it } from "vitest";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { addLowArchWall } from "./lowArch";
import type { LowArch } from "./lowArch";
import { createMeshKit } from "./meshKit";

const frame = frameOf({ x: [0, 4], z: [0, 4] }, "south");
const ARCH: LowArch = { x: 2, width: 1, sill: 1, springing: 3, rise: 0.5, panes: [2, 2], crown: "round" };

function barsAboveSpringing(arch: LowArch): readonly (readonly [number, number])[] {
  const kit = createMeshKit<FacadeMaterial>();
  addLowArchWall(kit, frame, { bottom: 0, top: 4, depth: 0.4, wall: "redBrick", trim: "paleMetal", arches: [arch] });
  const position = kit.build().get("sash")?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0] as const).filter(([, y]) => y > 3.1);
}

describe("crossed bars in a round window", () => {
  it("runs the middle bar to the top when the bars are not crossed", () => {
    expect(barsAboveSpringing(ARCH).some(([x, y]) => Math.abs(x - 2) < 0.05 && y > 3.45)).toBe(true);
  });

  it("splits the middle bar into two curves that end on the round arch", () => {
    const bars = barsAboveSpringing({ ...ARCH, isCrossed: true });
    expect(bars.some(([x, y]) => Math.abs(x - 2) < 0.05 && y > 3.3)).toBe(false);
    for (const side of [-1, 1]) expect(bars.some(([x, y]) => Math.hypot(x - (2 + side * 0.25), y - 3.433) < 0.05)).toBe(true);
    for (const [x, y] of bars) expect(Math.hypot(x - 2, y - 3)).toBeLessThan(0.56);
  });
});

describe("a Tudor arch", () => {
  it("rises steeply at the sides and ends in a point at the crown", () => {
    const topOver = (x: number): number => Math.max(...barsAboveSpringing({ ...ARCH, crown: "tudor", panes: [8, 2] }).filter(([across]) => Math.abs(across - x) < 0.05).map(([, y]) => y));
    expect(topOver(2)).toBeCloseTo(3.5);
    expect(topOver(1.65)).toBeGreaterThan(3.25);
    expect(topOver(1.65)).toBeLessThan(topOver(1.87));
    expect(topOver(1.87)).toBeLessThan(topOver(2));
  });
});
