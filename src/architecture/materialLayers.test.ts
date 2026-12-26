import { MeshStandardMaterial } from "three";
import { describe, expect, it } from "vitest";
import { inFirmLayer, isInFront, isSettled } from "./materialLayers";

describe("which material wins where two lie in one plane", () => {
  it.each([["smoothStone", "redBrick"], ["precast", "salmonBrick"], ["ashlar", "brick"], ["roof", "scoredBlock"], ["steel", "curtainGlass"], ["sash", "glass"], ["door", "sandPanel"], ["glass", "litInterior"], ["greyCurtain", "curtainGlass"], ["blind", "glass"], ["lightMetal", "paleMetal"], ["fin", "paleMetal"], ["precast", "concrete"], ["paleMetal", "limestonePanel"], ["sash", "blind"]])("puts %s over %s", (front, back) => {
    expect(isInFront(front, back)).toBe(true);
    expect(isSettled(front, back)).toBe(true);
  });

  it("puts blocks cut from one stone over the laid courses beside them", () => {
    expect(isInFront("wholeStone", "smoothStone")).toBe(true);
    expect(isSettled("wholeStone", "smoothStone")).toBe(true);
  });

  it("keeps glass behind every frame, whatever the frame is made of", () => {
    for (const frame of ["redBrick", "castStone", "concrete", "sash", "bronze"]) expect(isInFront(frame, "curtainGlass")).toBe(true);
  });

  it("does not settle a window that lies in the plane of the wall, since the wall would hide it", () => {
    expect(isSettled("curtainGlass", "precast")).toBe(false);
    expect(isSettled("castPanel", "glass")).toBe(false);
  });

  it("draws the front one nearer, by so little that nothing shows through from behind", () => {
    const [glass, steel] = [inFirmLayer("glass", new MeshStandardMaterial()), inFirmLayer("steel", new MeshStandardMaterial())];
    expect(steel.polygonOffsetUnits).toBeLessThan(glass.polygonOffsetUnits);
    expect(glass.polygonOffsetUnits - steel.polygonOffsetUnits).toBeLessThanOrEqual(10);
    expect([glass, steel].every(({ polygonOffset }) => polygonOffset)).toBe(true);
  });
});
