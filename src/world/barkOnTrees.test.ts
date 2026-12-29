import * as fc from "fast-check";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { createGrownWood } from "../assets/trees/grownWood";
import { TREE_RECIPES } from "../assets/trees/recipes";
import { createSeededRandom } from "../random";
import { barkOfTree } from "./barkOnTrees";
import { createTreeFoot } from "./treeFeet";

const wood = createGrownWood(TREE_RECIPES.oak, { random: createSeededRandom(5), isConifer: false });

describe("bark on trees", () => {
  it("is as large on a thin trunk as on a thick one, and closes around it", async () => {
    await fc.assert(fc.property(fc.double({ min: 0.2, max: 6, noNaN: true }), fc.integer(), (girth, seed) => {
      const { rounds } = barkOfTree({ girth, random: createSeededRandom(seed) });
      expect(Number.isInteger(rounds)).toBe(true);
      const metersEach = girth / rounds;
      expect(metersEach).toBeLessThan(0.6);
      if (girth > 1) expect(metersEach).toBeGreaterThan(0.25);
    }));
  });

  it("starts elsewhere on every tree", () => {
    const random = createSeededRandom(8);
    const starts = Array.from({ length: 50 }, () => barkOfTree({ girth: 2, random }));
    expect(new Set(starts.map(({ around }) => around.toFixed(2))).size).toBeGreaterThan(25);
    expect(new Set(starts.map(({ up }) => up.toFixed(2))).size).toBeGreaterThan(25);
  });

  it("runs the same way around on the foot as on the trunk", () => {
    const wayAround = (shape: BufferGeometry, points: number): number => {
      const [places, uv] = [shape.getAttribute("position"), shape.getAttribute("uv")];
      const quarter = Array.from({ length: points }, (_, point) => point).find((point) => uv.getX(point) > 0.15 && uv.getX(point) < 0.35) ?? 0;
      return Math.sign(places.getZ(quarter));
    };
    expect(wayAround(createTreeFoot(), 16)).toBe(wayAround(wood, 11));
  });
});
