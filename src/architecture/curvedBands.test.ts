import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import { isInsideRing } from "../world/rings";
import { addBand, addGlassRibbon, addWall, downlightSpots, smoothOutline } from "./curvedBands";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import type { PlanPoint } from "./parts";

const SQUARE: readonly PlanPoint[] = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 20 }, { x: 0, z: 20 }];
const circle = (radius: number, count: number): PlanPoint[] =>
  Array.from({ length: count }, (_, index) => ({ x: radius * Math.cos((2 * Math.PI * index) / count), z: radius * Math.sin((2 * Math.PI * index) / count) }));
const heights = (kit: ReturnType<typeof createMeshKit<FacadeMaterial>>, material: FacadeMaterial): number[] => {
  const position = requirePresent(kit.build().get(material), material).getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => position.getY(vertex));
};
const asRing = (outline: readonly PlanPoint[]) => outline.map(({ x, z }) => [x, z] as const);

describe("smoothOutline", () => {
  it("leaves sharp corners and straight sides alone", () => {
    const smooth = smoothOutline(SQUARE, { closed: true });
    for (const corner of SQUARE) expect(smooth).toContainEqual(corner);
    expect(smooth.every(({ x, z }) => [0, 20].includes(x) || [0, 20].includes(z))).toBe(true);
  });

  it("turns a coarse circle into a rounder one", async () => {
    await fc.assert(fc.property(fc.integer({ min: 12, max: 30 }), fc.integer({ min: 20, max: 90 }), (count, radius) => {
      const smooth = smoothOutline(circle(radius, count), { closed: true });
      const sag = radius * (1 - Math.cos(Math.PI / count));
      for (const { x, z } of smooth) expect(Math.abs(Math.hypot(x, z) - radius)).toBeLessThan(sag * 0.2 + 1e-6);
    }));
  });

  it("keeps both ends of an open path", () => {
    const path = [{ x: 0, z: 0 }, { x: 10, z: 1 }, { x: 20, z: 4 }];
    const smooth = smoothOutline(path, { closed: false });
    expect([smooth[0], smooth.at(-1)]).toEqual([path[0], path[2]]);
    expect(smooth.length).toBeGreaterThan(path.length);
  });
});

describe("addBand", () => {
  it("closes the band with a metal edge, a roof and a wooden underside", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBand(kit, { outline: SQUARE, bottom: 3, top: 5 });
    expect([Math.min(...heights(kit, "shingleSteel")), Math.max(...heights(kit, "shingleSteel"))]).toEqual([3, 5]);
    expect(new Set(heights(kit, "cypress"))).toEqual(new Set([3]));
    expect(new Set(heights(kit, "roof"))).toEqual(new Set([5]));
  });

  it("lets the top follow a slope", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addBand(kit, { outline: SQUARE, bottom: 0, top: ({ x }) => 5 + x / 10 });
    expect([Math.min(...heights(kit, "roof")), Math.max(...heights(kit, "roof"))]).toEqual([5, 7]);
    expect(Math.max(...heights(kit, "shingleSteel"))).toBe(7);
  });
});

describe("addWall", () => {
  it("keeps its foot down whatever the height of the foot, when the top follows a slope", async () => {
    await fc.assert(fc.property(fc.double({ min: -20, max: 20, noNaN: true }), (bottom) => {
      const kit = createMeshKit<FacadeMaterial>();
      addWall(kit, { path: [{ x: 10, z: 0 }, { x: 0, z: 0 }], closed: false, bottom, top: ({ x }) => bottom + 3 + x / 10, material: "panel" });
      const position = requirePresent(kit.build().get("panel"), "wall").getAttribute("position");
      const levels = Array.from({ length: position.count }, (_, index) => position.getY(index));
      expect(Math.min(...levels)).toBeCloseTo(bottom, 4);
      expect(Math.max(...levels)).toBeCloseTo(bottom + 4, 4);
    }));
  });
});

describe("downlightSpots", () => {
  it("puts every light under the overhang and none above the rooms", async () => {
    await fc.assert(fc.property(fc.double({ min: 1.5, max: 4, noNaN: true }), (spacing) => {
      const rooms = [{ x: 8, z: 8 }, { x: 20, z: 8 }, { x: 20, z: 20 }, { x: 8, z: 20 }];
      const spots = downlightSpots({ outline: SQUARE, without: rooms, spacing });
      expect(spots.length).toBeGreaterThan(5);
      for (const { x, z } of spots) expect(isInsideRing(asRing(SQUARE), x, z) && !isInsideRing(asRing(rooms), x, z)).toBe(true);
    }));
  });
});

describe("addGlassRibbon", () => {
  it("stands a post at least every bay and fills the rest with glass", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addGlassRibbon(kit, { path: [{ x: 0, z: 0 }, { x: 12, z: 0 }], bottom: 0, top: 4, bay: 1.5 });
    expect([Math.min(...heights(kit, "clearGlass")), Math.max(...heights(kit, "clearGlass"))]).toEqual([0, 4]);
    const position = requirePresent(kit.build().get("steel"), "posts").getAttribute("position");
    const posts = new Set(Array.from({ length: position.count }, (_, vertex) => Math.round(position.getX(vertex) / 1.5)));
    expect(posts.size).toBe(9);
  });
});
