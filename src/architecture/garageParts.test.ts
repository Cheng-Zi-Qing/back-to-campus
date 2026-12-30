import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial, Kit } from "./facade";
import { frameOf } from "./facade";
import { evenPosts } from "./glassCage";
import { addLouverScreen } from "./louverScreen";
import { createMeshKit } from "./meshKit";
import { addRampSlab } from "./rampSlab";
import { addStairwell } from "./stairwell";

const drawn = (add: (kit: Kit) => void, name: FacadeMaterial) => {
  const kit = createMeshKit<FacadeMaterial>();
  add(kit);
  const position = kit.build().get(name)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => ({ x: position?.getX(index) ?? 0, y: position?.getY(index) ?? 0, z: position?.getZ(index) ?? 0 }));
};
const PLOT = { x: [0, 10], z: [0, 6] } as const;

describe("ramp slab", () => {
  it("rises toward the side it is told", () => {
    fc.assert(fc.property(fc.constantFrom("east" as const, "south" as const), fc.integer({ min: -5, max: 5 }), fc.integer({ min: -5, max: 5 }), (toward, from, to) => {
      const corners = drawn((kit) => addRampSlab(kit, { plot: PLOT, from, to, thick: 0.3, material: "concrete", toward }), "concrete");
      const atEnd = corners.filter(({ x, z }) => (toward === "east" ? x === 10 : z === 6)).map(({ y }) => y);
      const atStart = corners.filter(({ x, z }) => (toward === "east" ? x === 0 : z === 0)).map(({ y }) => y);
      expect(Math.max(...atEnd)).toBeCloseTo(to, 5);
      expect(Math.max(...atStart)).toBeCloseTo(from, 5);
    }));
  });
});

describe("stairwell", () => {
  it("fills the climb between floors and landings without leaving its plot", () => {
    for (const along of ["x", "z"] as const) for (const landingSide of ["low", "high"] as const) {
      const steps = drawn((kit) => addStairwell(kit, { plot: PLOT, floors: [0, 3.4], landings: [1.7], landingSide, along, slab: "concrete", rail: "steel" }), "concrete");
      expect(steps.length).toBeGreaterThan(0);
      for (const { x, y, z } of steps) {
        expect(x >= -1e-6 && x <= 10 + 1e-6 && z >= -1e-6 && z <= 6 + 1e-6).toBe(true);
        expect(y).toBeLessThanOrEqual(3.4 + 1e-6);
      }
    }
  });

  it("makes the landings as deep as asked, and two meters without being asked", () => {
    const LANDING = 1.7;
    const depthOf = (asked: Readonly<{ landingDeep?: number }>): number => {
      const corners = drawn((kit) => addStairwell(kit, { plot: PLOT, floors: [0, 3.4], landings: [LANDING], landingSide: "low", along: "x", slab: "concrete", rail: "steel", ...asked }), "concrete");
      const acrossTheWell = corners.filter(({ y, z }) => Math.abs(y - LANDING) < 1e-5 && (z === 0 || z === 6));
      return Math.max(...acrossTheWell.map(({ x }) => x));
    };
    expect(depthOf({})).toBeCloseTo(2, 5);
    expect(depthOf({ landingDeep: 1.2 })).toBeCloseTo(1.2, 5);
  });
});

describe("louver screen", () => {
  const blades = (bottom: number, top: number) =>
    drawn((kit) => addLouverScreen(kit, frameOf(PLOT, "south"), { bays: [[0, 5], [5, 10]], storeys: [{ bottom, top }], blade: "terracottaPanel", carrier: "steel" }), "terracottaPanel");

  it("covers a storey from top to bottom and leans outward", () => {
    const corners = blades(1, 4);
    expect(Math.max(...corners.map(({ y }) => y))).toBeCloseTo(4, 5);
    expect(Math.min(...corners.map(({ y }) => y))).toBeCloseTo(1, 5);
    expect(Math.max(...corners.map(({ z }) => z))).toBeCloseTo(6.13, 5);
    expect(Math.min(...corners.map(({ z }) => z))).toBeCloseTo(6, 5);
  });

  it("refuses a bay without width", () => {
    expect(() => drawn((kit) => addLouverScreen(kit, frameOf(PLOT, "south"), { bays: [[5, 5]], storeys: [{ bottom: 0, top: 1 }], blade: "terracottaPanel", carrier: "steel" }), "terracottaPanel")).toThrow();
  });
});

describe("even posts", () => {
  it("divides a wall into equal bays", () => {
    expect(evenPosts(6, 1.4)).toEqual([1.5, 3, 4.5]);
    expect(evenPosts(1, 3)).toEqual([]);
  });
});
