import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import type { Building } from "../mapPackage";
import { recipeFor } from "./recipe";
import { planWall } from "./wallPlan";
import { mullionsOf } from "./writeWall";

const PIER = 1;
const ward: Building = {
  id: 1, type: "campus", facade: "concrete", isPitched: false, year: 1975, name: "Ward", ring: [[0, 0], [40, 0], [40, 20], [0, 20]], ground: 0, eaves: 20, roof: 20,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: true, tiers: [], look: { wall: "concrete", tint: "#c6b89f", windows: "ribbon" },
};

describe("ribbon windows", () => {
  it("leaves one pier between ribbons, however long the wall", async () => {
    await fc.assert(fc.property(fc.double({ min: 6, max: 90, noNaN: true }), (length) => {
      const [row] = planWall(recipeFor(ward), { length, bottom: 0, top: 20, isStreet: false, groundAt: () => 0 }, createSeededRandom(1));
      const openings = row?.openings ?? [];
      expect(openings.length).toBeGreaterThan(0);
      openings.slice(1).forEach(({ left }, index) => expect(left - (openings[index]?.right ?? 0)).toBeCloseTo(PIER));
    }));
  });

  it("divides a ribbon into panes of nearly the asked width", async () => {
    await fc.assert(fc.property(fc.double({ min: 2, max: 20, noNaN: true }), (width) => {
      const edges = [0, ...mullionsOf({ left: 0, right: width }, 1.05), width];
      edges.slice(1).forEach((edge, index) => expect(edge - (edges[index] ?? 0)).toBeGreaterThan(0.7));
      expect(Math.max(...edges.slice(1).map((edge, index) => edge - (edges[index] ?? 0)))).toBeLessThan(1.4);
    }));
  });

  it("keeps a single middle bar in other wide windows", () => {
    expect(mullionsOf({ left: 0, right: 2 }, undefined)).toEqual([1]);
    expect(mullionsOf({ left: 0, right: 1 }, undefined)).toEqual([]);
  });
});
