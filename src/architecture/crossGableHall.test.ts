import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import { addCrossGableRoof, addGableWall, roofHeightAt } from "./crossGableHall";
import type { CrossGableHall } from "./crossGableHall";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const HALL: CrossGableHall = { corner: { x: 0, z: 0 }, along: { x: 0, z: 1 }, length: 90, width: 50, crossRidges: 3, heights: { valley: 14, gable: 22, ridge: 24 }, eaveOut: 1, foot: 0, sill: 5, brick: "redBrick" };
const spots = fc.record({ along: fc.double({ min: 0, max: 90, noNaN: true }), across: fc.double({ min: 0, max: 50, noNaN: true }) });
const pointsOf = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, material: FacadeMaterial) => {
  const position = requirePresent(kit.build().get(material), material).getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
};

describe("roofHeightAt", () => {
  it("peaks where the ridges cross, and drops to the valleys at the corners", () => {
    expect(roofHeightAt(HALL, { along: 15, across: 25 })).toBeCloseTo(24);
    expect(roofHeightAt(HALL, { along: 45, across: 0 })).toBeCloseTo(22);
    for (const along of [0, 30, 60, 90]) expect(roofHeightAt(HALL, { along, across: 50 })).toBeCloseTo(14);
  });

  it("stays between valley and ridge and is the same on both sides", async () => {
    await fc.assert(fc.property(spots, ({ along, across }) => {
      const height = roofHeightAt(HALL, { along, across });
      expect(height).toBeGreaterThanOrEqual(14 - 1e-9);
      expect(height).toBeLessThanOrEqual(24 + 1e-9);
      expect(roofHeightAt(HALL, { along: 90 - along, across: 50 - across })).toBeCloseTo(height, 6);
    }));
  });
});

describe("the parts of a hall with crossing gables", () => {
  it("reaches past the walls on every side with the roof", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addCrossGableRoof(kit, HALL);
    const roof = pointsOf(kit, "darkRoof");
    expect([Math.min(...roof.map(({ z }) => z)), Math.max(...roof.map(({ z }) => z))].map((value) => Math.round(value))).toEqual([-1, 91]);
    expect(Math.max(...roof.map(({ y }) => y))).toBeCloseTo(24);
  });

  it("pushes the ridges further out than the valleys when the roof has a prow", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addCrossGableRoof(kit, { ...HALL, prow: 3 });
    const roof = pointsOf(kit, "darkRoof");
    const reachNear = (along: number): number => Math.max(...roof.filter(({ z }) => Math.abs(z - along) < 0.1).map(({ x }) => Math.abs(x)));
    expect(reachNear(45)).toBeCloseTo(54);
    expect(reachNear(30)).toBeCloseTo(51);
  });

  it("hangs the deep mullions over the head of the brick", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGableWall(kit, HALL, { side: "near", pierHalf: null, mullions: "fins" });
    expect(Math.min(...pointsOf(kit, "bronze").map(({ y }) => y))).toBeLessThan(HALL.sill);
    expect(pointsOf(kit, "redBrick").every(({ y }) => y <= HALL.sill + 1e-6)).toBe(true);
  });

  it.each(["start", "end", "near", "far"] as const)("keeps the %s wall under the roof", (side) => {
    const kit = createMeshKit<FacadeMaterial>();
    addGableWall(kit, HALL, { side, pierHalf: 3 });
    for (const material of ["curtainGlass", "redBrick"] as const) {
      const above = pointsOf(kit, material).filter(({ x, y, z }) => y > roofHeightAt(HALL, { along: z, across: Math.abs(x) }) + 0.01);
      expect(above).toEqual([]);
    }
  });
});
