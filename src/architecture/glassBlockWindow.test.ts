import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addGlassBlockWall } from "./glassBlockWindow";
import type { GlassBlockWindow } from "./glassBlockWindow";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const WINDOW: GlassBlockWindow = { x: 3, bottom: 1, width: 1.3, height: 2, vents: [0.2, 0.8] };
const built = (windows: readonly GlassBlockWindow[]) => {
  const kit = createMeshKit<FacadeMaterial>();
  addGlassBlockWall(kit, facadeFrame({ x: 0, z: 0 }, { x: 10, z: 0 }), { foot: 0, top: 5, wall: "redBrick", windows });
  return kit.build();
};
const levelsOf = (parts: ReturnType<typeof built>, name: FacadeMaterial): readonly number[] => {
  const spots = parts.get(name)?.getAttribute("position");
  return Array.from({ length: spots?.count ?? 0 }, (_, index) => spots?.getY(index) ?? 0);
};

describe("a window of glass blocks", () => {
  it("fills the opening with blocks", () => {
    const levels = levelsOf(built([WINDOW]), "glassBlock");
    expect(Math.min(...levels)).toBeCloseTo(1);
    expect(Math.max(...levels)).toBeCloseTo(3);
  });

  it("sets a small pane at every vent, inside the opening", () => {
    const levels = levelsOf(built([WINDOW]), "glass");
    expect(levels.some((y) => y < 1.7)).toBe(true);
    expect(levels.some((y) => y > 2.3)).toBe(true);
    expect(Math.min(...levels)).toBeGreaterThan(1);
    expect(Math.max(...levels)).toBeLessThan(3);
  });

  it("hangs a cooler only where one is asked for", () => {
    expect(built([WINDOW]).has("paleMetal")).toBe(false);
    expect(built([{ ...WINDOW, cooler: 0.5 }]).has("paleMetal")).toBe(true);
  });
});
