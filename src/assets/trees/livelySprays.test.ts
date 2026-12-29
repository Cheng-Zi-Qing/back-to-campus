import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { varySprays } from "./livelySprays";
import { TREE_RECIPES } from "./recipes";
import { createCrownGeometry } from "./treeGeometry";

const crown = createCrownGeometry(TREE_RECIPES.maple, createSeededRandom(3));
const varied = varySprays(crown, { random: createSeededRandom(5), share: 1, spraysPerClump: TREE_RECIPES.maple.spraysPerClump });
const colorsOf = (geometry: typeof crown): number[][] => {
  const color = geometry.getAttribute("color");
  return Array.from({ length: color.count / 6 }, (_, spray) => [color.getX(spray * 6), color.getY(spray * 6), color.getZ(spray * 6)]);
};
const yellowness = ([red = 0, , blue = 1]: readonly number[]): number => red / blue;
const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

describe("sprays of one crown", () => {
  it("keeps the shape of the tree and leaves the crown it was given alone", () => {
    expect(varied.getAttribute("position").array).toEqual(crown.getAttribute("position").array);
    expect(colorsOf(crown).every(([red, green, blue]) => red === green && green === blue)).toBe(true);
  });

  it("turns yellower and lighter from the inside to the tips", () => {
    const sprays = colorsOf(crown).map(([shade = 0], index) => ({ shade, color: colorsOf(varied)[index] ?? [] })).toSorted((a, b) => a.shade - b.shade);
    const [inside, tips] = [sprays.slice(0, 100), sprays.slice(-100)];
    expect(mean(tips.map(({ color }) => yellowness(color)))).toBeGreaterThan(1.5 * mean(inside.map(({ color }) => yellowness(color))));
  });

  it("lights the leaves of one spray from different sides", () => {
    const normal = varied.getAttribute("normal");
    expect(normal.getX(0) === normal.getX(1) && normal.getY(0) === normal.getY(1)).toBe(false);
  });

  it("changes no color without a share, and always keeps normals of length one", () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 9999 }), (seed) => {
      const plain = varySprays(crown, { random: createSeededRandom(seed), share: 0, spraysPerClump: TREE_RECIPES.maple.spraysPerClump });
      expect(plain.getAttribute("color").array).toEqual(crown.getAttribute("color").array);
      const normal = plain.getAttribute("normal");
      expect(Math.hypot(normal.getX(7), normal.getY(7), normal.getZ(7))).toBeCloseTo(1, 4);
    }), { numRuns: 10 });
  });
});
