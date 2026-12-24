import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { addFold, addGlazedRake, addRakedWall, topAt } from "./foldedWall";
import type { Fold } from "./foldedWall";
import { createMeshKit } from "./meshKit";

const FOLD: Fold = { from: { x: 8, z: 0 }, to: { x: 0, z: 0 }, inner: { x: 4, z: -5 }, foot: 0, roof: 6, peak: 10, valley: 7, wall: "concrete", cover: "paleMetal", sill: null };
const pointsOf = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, material: FacadeMaterial) => {
  const position = requirePresent(kit.build().get(material), material).getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
};

describe("a folded wall", () => {
  it("dips to the valley in the middle and rises to the peak at both ends", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFold(kit, FOLD);
    const heights = pointsOf(kit, "concrete").filter(({ x, z }) => Math.abs(x - 4) < 0.01 && Math.abs(z) < 0.01).map(({ y }) => y);
    expect(Math.max(...heights)).toBeCloseTo(7);
    const ends = pointsOf(kit, "concrete").filter(({ x, y }) => (x < 0.01 || x > 7.99) && y > 9.99);
    expect(ends.length).toBeGreaterThan(0);
  });

  it("covers the fold with two planes that meet in the valley and face the sky", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addFold(kit, FOLD);
    const cover = requirePresent(kit.build().get("paleMetal"), "cover");
    expect(Math.min(...pointsOf(kit, "paleMetal").map(({ y }) => y))).toBeCloseTo(7);
    const normal = cover.getAttribute("normal");
    expect(Array.from({ length: normal.count }, (_, vertex) => normal.getY(vertex)).every((up) => up > 0)).toBe(true);
  });

  it("keeps glass between the sill and the coping", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlazedRake(kit, { ...FOLD, sill: 1, tops: [[0, 10], [0.5, 7], [1, 10]], material: "concrete" });
    const glass = pointsOf(kit, "glass");
    expect(Math.min(...glass.map(({ y }) => y))).toBeCloseTo(1);
    expect(Math.max(...glass.map(({ y }) => y))).toBeLessThan(10);
  });

  it("measures the slope from the first point to the second", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addRakedWall(kit, { from: { x: 8, z: 0 }, to: { x: 0, z: 0 }, foot: 0, tops: [[0, 9], [1, 3]], material: "concrete" });
    const highest = (x: number) => Math.max(...pointsOf(kit, "concrete").filter((point) => Math.abs(point.x - x) < 0.01).map(({ y }) => y));
    expect(highest(8)).toBeCloseTo(9);
    expect(highest(0)).toBeCloseTo(3);
  });

  it("never leaves the range of its given heights", async () => {
    const height = fc.double({ min: 0, max: 50, noNaN: true });
    await fc.assert(fc.asyncProperty(height, height, height, fc.double({ min: 0, max: 1, noNaN: true }), async (a, b, c, share) => {
      const top = topAt([[0, a], [0.4, b], [1, c]], share);
      expect(top).toBeGreaterThanOrEqual(Math.min(a, b, c) - 1e-9);
      expect(top).toBeLessThanOrEqual(Math.max(a, b, c) + 1e-9);
    }));
  });
});
