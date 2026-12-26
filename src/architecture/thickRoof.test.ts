import { describe, expect, it } from "vitest";
import { paperEdges } from "../inspect/paperEdges";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addThickRoof } from "./thickRoof";

const OUTLINE = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 12 }, { x: 0, z: 12 }] as const;
const built = (outline: readonly { x: number; z: number }[]) => {
  const kit = createMeshKit<FacadeMaterial>();
  addThickRoof(kit, { outline, topAt: ({ z }) => 10 - z / 4, thick: 0.3, material: "slatePanel", edge: "bronzePanel", underside: "darkRoof" });
  return kit.build();
};

describe("addThickRoof", () => {
  it("shows no paper-thin edge, whichever way round the outline runs", () => {
    for (const outline of [OUTLINE, OUTLINE.toReversed()]) {
      const painted = [...built(outline)].map(([material, geometry]) => ({ material, geometry }));
      expect(paperEdges(painted, () => 0, { nextDoor: [] })).toEqual([]);
    }
  });

  it("turns its edges outward", () => {
    for (const outline of [OUTLINE, OUTLINE.toReversed()]) {
      const edge = built(outline).get("bronzePanel");
      const [position, normal] = [edge?.getAttribute("position"), edge?.getAttribute("normal")];
      const outward = Array.from({ length: position?.count ?? 0 }, (_, index) => (position?.getX(index) ?? 0) * (normal?.getX(index) ?? 0) - 10 * (normal?.getX(index) ?? 0) + (position?.getZ(index) ?? 0) * (normal?.getZ(index) ?? 0) - 6 * (normal?.getZ(index) ?? 0));
      expect(outward.length).toBeGreaterThan(0);
      expect(Math.min(...outward)).toBeGreaterThan(5);
    }
  });
});
