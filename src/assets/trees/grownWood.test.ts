import { describe, expect, it } from "vitest";
import { createSeededRandom } from "../../random";
import { createGrownWood } from "./grownWood";
import { TREE_RECIPES } from "./recipes";
import { TRUNK_FOOT } from "./treeGeometry";

const TRUNK_SPOTS = 15 * 11;
const woodOf = (isConifer: boolean) => createGrownWood(isConifer ? TREE_RECIPES.spruce : TREE_RECIPES.maple, { random: createSeededRandom(3), isConifer });
const spotsOf = (wood: ReturnType<typeof woodOf>): Readonly<{ x: number; y: number; z: number; v: number }>[] => {
  const [position, uv] = [wood.getAttribute("position"), wood.getAttribute("uv")];
  return Array.from({ length: position.count }, (_, index) => ({ x: position.getX(index), y: position.getY(index), z: position.getZ(index), v: uv.getY(index) }));
};

describe.each([false, true])("grown wood, conifer %s", (isConifer) => {
  const spots = spotsOf(woodOf(isConifer));

  it("starts below the ground and stays inside a crown one unit tall", () => {
    expect(Math.min(...spots.map(({ y }) => y))).toBeLessThan(-0.1);
    expect(Math.max(...spots.map(({ y }) => y))).toBeLessThan(1.02);
    expect(Math.max(...spots.map(({ x, z }) => Math.hypot(x, z)))).toBeLessThan(1.1);
  });

  it("is wider at the roots than at breast height", () => {
    const widthAt = (low: number, high: number): number => Math.max(...spots.slice(0, TRUNK_SPOTS).filter(({ y }) => y >= low && y <= high).map(({ x, z }) => Math.hypot(x, z)));
    expect(widthAt(-0.13, 0.01)).toBeGreaterThan(1.2 * TRUNK_FOOT);
    expect(widthAt(0.1, 0.14)).toBeLessThan(widthAt(-0.13, 0.01));
  });

  it("lays bark at one size instead of stretching it over the trunk", () => {
    expect(Math.max(...spots.map(({ v }) => v))).toBeGreaterThan(5);
  });
});
