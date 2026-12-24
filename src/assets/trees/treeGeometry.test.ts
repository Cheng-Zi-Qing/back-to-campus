import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { TREE_RECIPES } from "./recipes";
import { createCrownGeometry, createWoodGeometry } from "./treeGeometry";

describe.each(Object.entries(TREE_RECIPES))("%s asset", (_, recipe) => {
  const crown = createCrownGeometry(recipe, createSeededRandom(3));
  crown.computeBoundingBox();

  it("fits a tree one unit tall and about one unit in crown radius", () => {
    expect(crown.boundingBox?.max.y ?? 0).toBeGreaterThan(0.85);
    expect(crown.boundingBox?.max.y ?? 9).toBeLessThan(1.2);
    expect(crown.boundingBox?.max.x ?? 9).toBeLessThan(1.45);
  });

  it("differs between variants", () => {
    const other = createCrownGeometry(recipe, createSeededRandom(4));
    expect(other.getAttribute("position").array).not.toEqual(crown.getAttribute("position").array);
  });

  it("keeps the trunk on the ground", () => {
    const wood = createWoodGeometry(recipe, createSeededRandom(3));
    wood.computeBoundingBox();
    expect(wood.boundingBox?.min.y).toBeCloseTo(0);
  });
});
