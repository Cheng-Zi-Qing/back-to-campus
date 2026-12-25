import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";
import { addWindowStrip, headsBetween } from "./windowStrip";
import type { WindowStrip } from "./windowStrip";

const SOUTH = facadeFrame({ x: 10, z: 0 }, { x: 0, z: 0 });
const STRIP: WindowStrip = { x: 5, width: 2.8, bottom: 4.4, top: 37.4, heads: headsBetween({ first: 7.4, pitch: 2.7, top: 37.4 }), columns: 4, coolers: "both", hasEdges: true };
const built = (strip: Partial<WindowStrip>) => {
  const kit = createMeshKit<FacadeMaterial>();
  addWindowStrip(kit, SOUTH, { ...STRIP, ...strip });
  return kit.build();
};
const extentOf = (strip: Partial<WindowStrip>, material: FacadeMaterial) => new Box3().setFromBufferAttribute(built(strip).get(material)?.getAttribute("position") as never);

describe("window strip", () => {
  it("has one window head for each storey under the top", () => {
    expect(STRIP.heads).toHaveLength(12);
    expect(STRIP.heads.at(-1)).toBeCloseTo(37.1);
  });

  it("runs without a gap from its foot to its top, between two pale edges", () => {
    const edges = extentOf({}, "precast");
    expect([edges.min.y, edges.max.y, edges.min.x, edges.max.x].map((value) => Math.round(value * 10) / 10)).toEqual([4.4, 37.4, 3.6, 6.4]);
  });

  it("puts the coolers on one side, on both, or nowhere", () => {
    expect(built({ coolers: "none" }).get("lightMetal")).toBeUndefined();
    expect(extentOf({ coolers: "left" }, "lightMetal").max.x).toBeLessThan(5);
    expect(extentOf({ coolers: "right" }, "lightMetal").min.x).toBeGreaterThan(5);
    expect(extentOf({ coolers: "both" }, "lightMetal").min.x).toBeLessThan(5);
  });
});
