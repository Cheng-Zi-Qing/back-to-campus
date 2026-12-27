import { describe, expect, it } from "vitest";
import { frameOf } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSashWindow, addTripleWindow } from "./sashWindow";

const frame = frameOf({ x: [0, 6], z: [-4, 0] }, "south");
const opening = { x: 3, bottom: 1, width: 2.6, height: 1.8 } as const;
const LOOK = { frame: "paleMetal", sill: "castStone" } as const;

function built(add: typeof addSashWindow | typeof addTripleWindow) {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit, frame, { opening, columns: 4, ...LOOK });
  const parts = kit.build();
  for (const geometry of parts.values()) geometry.computeBoundingBox();
  return parts;
}

describe("wooden windows", () => {
  it("fill their opening behind the wall face", () => {
    for (const add of [addSashWindow, addTripleWindow]) {
      const box = built(add).get("paleMetal")?.boundingBox;
      expect([box?.min.x, box?.max.x, box?.min.y, box?.max.y].map((value) => Number(value?.toFixed(3)))).toEqual([1.7, 4.3, 1, 2.8]);
      expect(box?.max.z).toBeLessThan(0);
    }
  });

  it("stand on a stone sill that sheds the rain past the wall", () => {
    const sill = built(addSashWindow).get("castStone")?.boundingBox;
    expect(sill?.max.y).toBeCloseTo(1);
    expect(sill?.max.z).toBeGreaterThan(0);
  });

  it("show the upper sash in front of the lower one", () => {
    const corners = built(addSashWindow).get("paleMetal")?.getAttribute("position");
    const frontOf = (isUpper: boolean): number => Math.max(...Array.from({ length: corners?.count ?? 0 }, (_, index) => index).filter((index) => {
      const [x, y] = [corners?.getX(index) ?? 0, corners?.getY(index) ?? 0];
      return x > 2 && x < 4 && (isUpper ? y > 2 && y < 2.73 : y > 1.07 && y < 1.8);
    }).map((index) => corners?.getZ(index) ?? 0));
    expect(frontOf(true)).toBeGreaterThan(frontOf(false));
  });
});
