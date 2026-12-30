import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addGableRoof, addHipRoof, addRakeBoards, addStandingSeams, heightUnderGable } from "./overhangRoof";

const look = { material: "roof", trim: "panel", soffit: "sash", thick: 0.2 } as const;
const boundsOf = (add: (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>) => void, material: FacadeMaterial) => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("a gable roof with an overhang", () => {
  const roof = { ...look, ridge: "x", at: 10, span: [0, 8], reach: [4, 5], peak: 12, pitch: 0.5 } as const;

  it("reaches the ridge and goes down to both eaves", () => {
    const box = boundsOf((kit) => addGableRoof(kit, roof), "roof");
    expect([box?.min.x, box?.max.x, box?.min.z, box?.max.z]).toEqual([0, 8, 6, 15]);
    expect(box?.max.y).toBeCloseTo(12);
    expect(box?.min.y).toBeCloseTo(9.5);
  });

  it("tells how high the wall below it may be", () => {
    expect(heightUnderGable(roof, 10)).toBeCloseTo(11.8);
    expect(heightUnderGable(roof, 8)).toBeCloseTo(10.8);
    expect(heightUnderGable(roof, 14)).toBeCloseTo(9.8);
  });
});

describe("rake boards", () => {
  it("run under both slopes of a gable on its face", () => {
    const roof = { ...look, ridge: "x", at: 10, span: [0, 8], reach: [4, 5], peak: 12, pitch: 0.5 } as const;
    const box = boundsOf((kit) => addRakeBoards(kit, roof, { along: 0.5, deep: 0.3, out: 0.04, material: "castStone" }), "castStone");
    expect([box?.min.z, box?.max.z]).toEqual([expect.closeTo(6), expect.closeTo(15)]);
    expect(box?.max.y).toBeCloseTo(11.8);
    expect(box?.min.y).toBeCloseTo(9);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(0.04);
  });
});

describe("standing seams", () => {
  it("lie on both slopes from the ridge to the eaves", () => {
    const roof = { ...look, ridge: "x", at: 10, span: [0, 8], reach: [4, 5], peak: 12, pitch: 0.5 } as const;
    const box = boundsOf((kit) => addStandingSeams(kit, roof, { every: 0.5, material: "castStone" }), "castStone");
    expect(box?.max.y).toBeGreaterThan(12);
    expect([Math.round(box?.min.z ?? 0), Math.round(box?.max.z ?? 0)]).toEqual([6, 15]);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeGreaterThan(7);
  });
});

describe("a hip roof with an overhang", () => {
  it("rises evenly from four eaves to a ridge along the longer side", () => {
    const box = boundsOf((kit) => addHipRoof(kit, { ...look, plot: { x: [0, 12], z: [0, 8] }, eaves: 6, pitch: 0.75 }), "roof");
    expect(box?.min.y).toBeCloseTo(6);
    expect(box?.max.y).toBeCloseTo(9);
    expect([box?.min.x, box?.max.x, box?.min.z, box?.max.z]).toEqual([0, 12, 0, 8]);
  });

  it("has a point when it is square", () => {
    const box = boundsOf((kit) => addHipRoof(kit, { ...look, plot: { x: [0, 8], z: [0, 8] }, eaves: 6, pitch: 1 }), "roof");
    expect(box?.max.y).toBeCloseTo(10);
  });
});
