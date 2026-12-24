import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import type { FacadeMaterial } from "./facade";
import { addTimberedGable } from "./halfTimber";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { layRubble } from "./rubble";
import { createSeededRandom } from "../random";

describe("a rubble stone wall", () => {
  it("covers the tile once with stones of very different sizes", async () => {
    await fc.assert(fc.property(fc.integer({ min: 1, max: 5000 }), (seed) => {
      const stones = layRubble(createSeededRandom(seed));
      const areas = stones.map(({ width, height }) => width * height);
      expect(areas.reduce((sum, area) => sum + area, 0)).toBeCloseTo(1, 5);
      expect(Math.max(...areas) / Math.min(...areas)).toBeGreaterThan(4);
    }), { numRuns: 30 });
  });
});

describe("a half timbered gable", () => {
  it("keeps every stud under the slope of the roof", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addTimberedGable(kit, facadeFrame({ x: 6, z: 0 }, { x: 0, z: 0 }), { bottom: 3, eaves: 4, peak: 10, spacing: 0.6, bands: [3, 5], plaster: "stucco", timber: "darkTimber" });
    const position = kit.build().get("stucco")?.getAttribute("position");
    const highest = Math.max(...Array.from({ length: position?.count ?? 0 }, (_, index) => position?.getY(index) ?? 0));
    expect(highest).toBeCloseTo(10);
    const timber = kit.build().get("darkTimber")?.getAttribute("position");
    const poking = Array.from({ length: timber?.count ?? 0 }, (_, index) => [timber?.getX(index) ?? 0, timber?.getY(index) ?? 0] as const).filter(([x, y]) => y > 4 + 2 * Math.min(x, 6 - x) + 0.35);
    expect(poking).toEqual([]);
  });
});
