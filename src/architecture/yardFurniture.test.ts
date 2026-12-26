import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Kit } from "./facade";
import { createMeshKit } from "./meshKit";
import { addBench, addBikeHoop, addLitterBin, addPicnicTable, addPoleLamp, addRaisedBed, addRoundBin, addWaveRack, bedRims } from "./yardFurniture";
import { isInsideRing } from "../world/rings";

const extentOf = (add: (kit: Kit) => void): readonly number[][] => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  const box = [...kit.build().values()].reduce((all, geometry) => all.union(new Box3().setFromBufferAttribute(geometry.getAttribute("position") as never)), new Box3());
  return [box.min.toArray(), box.max.toArray()].map((corner) => corner.map((value) => Math.round(value * 10) / 10));
};
const SPOT = { x: 10, z: 20, ground: 3 };

describe("yard furniture", () => {
  it("stands on the ground around its spot", () => {
    for (const add of [addBench, addLitterBin, addPicnicTable]) {
      const [low = [], high = []] = extentOf((kit) => add(kit, SPOT));
      expect(low[1]).toBeLessThanOrEqual(3);
      expect(high[1]).toBeLessThan(4.3);
      expect(((low[0] ?? 0) + (high[0] ?? 0)) / 2).toBeCloseTo(10, 0);
      expect(((low[2] ?? 0) + (high[2] ?? 0)) / 2).toBeCloseTo(20, 0);
    }
  });

  it("puts wooden slats on a metal bench when asked", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBench(kit, { ...SPOT, slats: "wood" });
    expect([...kit.build().keys()].toSorted()).toEqual(["bronze", "wood"]);
  });

  it("makes a round litter bin with slats and a lid, centered on its spot", () => {
    const [low = [], high = []] = extentOf((kit) => addRoundBin(kit, SPOT));
    expect([low[1], high[1]]).toEqual([2.8, 4]);
    expect(((low[0] ?? 0) + (high[0] ?? 0)) / 2).toBeCloseTo(10);
    expect((high[0] ?? 0) - (low[0] ?? 0)).toBeCloseTo((high[2] ?? 0) - (low[2] ?? 0));
  });

  it("turns a bench a quarter so that it runs north to south", () => {
    const [low = [], high = []] = extentOf((kit) => addBench(kit, { ...SPOT, turn: Math.PI / 2 }));
    expect((high[2] ?? 0) - (low[2] ?? 0)).toBeGreaterThan((high[0] ?? 0) - (low[0] ?? 0));
  });

  it("stands a bicycle hoop knee high to hip high, both feet in the ground", () => {
    const [low = [], high = []] = extentOf((kit) => addBikeHoop(kit, SPOT));
    expect([low[1], high[1]]).toEqual([2.8, 3.9]);
    expect((high[0] ?? 0) - (low[0] ?? 0)).toBeCloseTo(0.8, 1);
  });

  it("holds the head of a pole lamp out to the side it faces, at the height given", () => {
    const [low = [], high = []] = extentOf((kit) => addPoleLamp(kit, { ...SPOT, high: 6 }));
    expect([low[1], high[1]]).toEqual([2.8, 9.1]);
    expect((high[2] ?? 0) - 20).toBeGreaterThan(20 - (low[2] ?? 0) + 0.5);
  });

  it("gives a double pole lamp a head on both sides at one height", () => {
    const [low = [], high = []] = extentOf((kit) => addPoleLamp(kit, { ...SPOT, high: 6, isDouble: true }));
    expect((high[2] ?? 0) - 20).toBeCloseTo(20 - (low[2] ?? 0), 1);
  });

  it("bends a wave rack from hoops in one line, joined low above the ground", () => {
    const [low = [], high = []] = extentOf((own) => addWaveRack(own, { ...SPOT, hoops: 4, pitch: 0.9 }));
    expect((high[0] ?? 0) - (low[0] ?? 0)).toBeCloseTo(3 * 0.9 + 0.3, 1);
    expect(((low[0] ?? 0) + (high[0] ?? 0)) / 2).toBeCloseTo(10, 1);
    expect([low[1], high[1]]).toEqual([2.8, 3.9]);
    expect((high[2] ?? 0) - (low[2] ?? 0)).toBeLessThan(0.11);
  });

  it("walls a planting bed up to its top", () => {
    const outline = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }];
    expect(extentOf((kit) => addRaisedBed(kit, { outline, ground: 2, top: 2.6, wall: "rubbleStone" }))[1]?.[1]).toBeCloseTo(2.6);
  });

  it("stops a walker at the rim of a bed and leaves the soil free for plants", () => {
    const rims = bedRims([{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 3 }, { x: 0, z: 3 }]);
    const isRim = (x: number, z: number): boolean => rims.some((rim) => isInsideRing(rim, x, z));
    expect([isRim(2, 0.15), isRim(3.85, 1.5), isRim(2, 2.85), isRim(0.15, 1.5)]).toEqual([true, true, true, true]);
    expect([isRim(2, 1.5), isRim(1, 1), isRim(-0.2, 1.5)]).toEqual([false, false, false]);
  });
});
