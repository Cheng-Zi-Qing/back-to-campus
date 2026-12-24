import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addCover, addGlassPyramid, cornerPiers } from "./pyramidPavilion";
import { addSteppedGate } from "./steppedGate";
import { addStripedRibbonWalls } from "./stripedRibbonWalls";

const kitOf = () => createMeshKit<FacadeMaterial>();
const reachOf = (kit: ReturnType<typeof kitOf>, material: FacadeMaterial): readonly (readonly number[])[] => {
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return [geometry?.boundingBox?.min.toArray() ?? [], geometry?.boundingBox?.max.toArray() ?? []];
};

describe("the parts of a brick entrance court", () => {
  it("stands a pavilion on four corners and tops it with glass", () => {
    const plot = { x: [0, 6], z: [0, 8] } as const;
    expect(cornerPiers(plot, 1)).toEqual([{ x: [0, 1], z: [0, 1] }, { x: [0, 1], z: [7, 8] }, { x: [5, 6], z: [0, 1] }, { x: [5, 6], z: [7, 8] }]);
    const kit = kitOf();
    addCover(kit, { plot, top: 5, fascia: 1.5, wall: "brick", trim: "paleMetal" });
    addGlassPyramid(kit, { plot, base: 5, peak: 7, trim: "paleMetal", bars: 3 });
    expect(reachOf(kit, "brick")).toEqual([[0, 3.5, 0], [6, 5, 8]]);
    expect(reachOf(kit, "curtainGlass")).toEqual([[0, 5, 0], [6, 7, 8]]);
  });

  it("cuts a gate with a stepped skyline and an open middle", () => {
    const kit = kitOf();
    addSteppedGate(kit, facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 }), { skyline: [[0, 5], [2, 5], [2, 6], [5, 8], [8, 6], [8, 5], [10, 5]], opening: { from: 1.5, to: 8.5, top: 4 }, bottom: 0, depth: 1, wall: "brick", coping: "paleMetal" });
    const position = kit.build().get("brick")?.getAttribute("position");
    const lowSpots = Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0] as const).filter(([, y]) => y < 3.9);
    expect(lowSpots.length).toBeGreaterThan(0);
    expect(lowSpots.filter(([x]) => x > 1.6 && x < 8.4)).toEqual([]);
    expect(reachOf(kit, "brick")[1]?.[1]).toBeCloseTo(8);
  });

  it.each([[true, 9.8], [false, 4]] as const)("draws a stripe under each row of windows, crowned: %s", (hasCrown, highest) => {
    const kit = kitOf();
    addStripedRibbonWalls(kit, { outline: [{ x: 0, z: 0 }, { x: 9, z: 0 }, { x: 9, z: 9 }, { x: 0, z: 9 }], edges: [0], sills: [1, 4], windowHeight: 1, bottom: 0, top: 10, wall: "precast", stripe: "brick", trim: "paleMetal", hasCrown });
    expect(reachOf(kit, "brick")[1]?.[1]).toBeCloseTo(highest);
  });
});
