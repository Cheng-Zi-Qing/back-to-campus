import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { addBrickPilaster, addDeepCornice, addStoneDoorcase, rosetteSpots } from "./brickOrder";
import type { FacadeMaterial, Kit } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

const wall = facadeFrame({ x: 0, z: 0 }, { x: 0, z: 10 });
const kitOf = (): Kit => createMeshKit<FacadeMaterial>();
const boxOf = (kit: Kit, material: FacadeMaterial) => {
  const geometry = kit.build().get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox ?? undefined;
};

describe("a brick order with stone dressings", () => {
  it("sets the capital and base of a pilaster in front of its brick shaft", () => {
    const kit = kitOf();
    addBrickPilaster(kit, wall, { x: 5, width: 1.2, foot: 0, shaft: 1.4, neck: 10, top: 11, out: 0.4, brick: "brick", stone: "precast" });
    const [brick, stone] = [boxOf(kit, "brick"), boxOf(kit, "precast")];
    expect([brick?.min.y, brick?.max.y, stone?.min.y, stone?.max.y].map((level) => Number(level?.toFixed(3)))).toEqual([1.4, 10, 0, 11]);
    expect(stone?.max.x ?? 0).toBeGreaterThan(brick?.max.x ?? 0);
  });

  it("reaches out exactly as far as asked at the coping", () => {
    const kit = kitOf();
    addDeepCornice(kit, wall, { left: 2, right: 8, bottom: 10, top: 11, reach: 1.2, back: -0.5, stone: "precast", coping: "paleMetal" });
    expect(boxOf(kit, "paleMetal")?.max.x).toBeCloseTo(1.2);
    expect(boxOf(kit, "precast")?.max.x ?? 9).toBeLessThan(1.2);
  });

  it("leaves the doorway of a doorcase open", () => {
    const kit = kitOf();
    addStoneDoorcase(kit, wall, { x: 5, floor: 1, opening: { width: 1.8, height: 3.5 }, architrave: 0.5, shelf: 5.6, out: 0.2, stone: "precast" });
    const position = kit.build().get("precast")?.getAttribute("position");
    const blocking = Array.from({ length: position?.count ?? 0 }, (_, index) => index).filter((index) => Math.abs((position?.getZ(index) ?? 0) - 5) < 0.85 && (position?.getY(index) ?? 0) < 4.4);
    expect(blocking).toEqual([]);
  });

  it("lays rosettes evenly on both sides of any doorway", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.7, max: 3, noNaN: true }), fc.double({ min: 2, max: 6, noNaN: true }), (half, high) => {
      const spots = rosetteSpots({ half, floor: 0, top: high });
      expect(spots.reduce((sum, { x }) => sum + x, 0)).toBeCloseTo(0);
    }));
  });
});
