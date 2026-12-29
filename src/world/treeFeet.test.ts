import * as fc from "fast-check";
import { Matrix4, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { createGrownWood } from "../assets/trees/grownWood";
import { TREE_RECIPES } from "../assets/trees/recipes";
import { createRandomStreams, createSeededRandom } from "../random";
import { createHeightGrid } from "./heightGrid";
import { createTreeFoot } from "./treeFeet";
import { plantTree } from "./trees";

const GROUND = 5;
const CORNERS_OF_TRUNK = 14 * 10 * 6;
const flat = createHeightGrid({ west: -10, east: 10, north: -10, south: 10 }, new Int16Array(400).fill(GROUND * 100));
const FLARES_AT_LEAST = 1.2;
const NEVER_WIDER_ABOVE = 1.03;

type Solid = Readonly<{ shape: BufferGeometry; matrix: Matrix4 }>;

function widthAt(solids: readonly Solid[], height: number): number {
  const across = solids.flatMap(({ shape, matrix }) => {
    const [spots, index] = [shape.getAttribute("position"), shape.getIndex()];
    const places = Array.from({ length: spots.count }, (_, at) => new Vector3().fromBufferAttribute(spots, at).applyMatrix4(matrix));
    return Array.from({ length: index?.count ?? 0 }, (_, corner) => {
      const next = corner % 3 === 2 ? corner - 2 : corner + 1;
      const [from, to] = [places[index?.getX(corner) ?? 0], places[index?.getX(next) ?? 0]] as [Vector3, Vector3];
      if ((from.y - height) * (to.y - height) >= 0) return [];
      return [from.x + ((to.x - from.x) * (height - from.y)) / (to.y - from.y)];
    }).flat();
  });
  return across.length === 0 ? 0 : (Math.max(...across) - Math.min(...across)) / 2;
}

const measured = fc.record({ height: fc.double({ min: 8, max: 28, noNaN: true }), share: fc.double({ min: 0.15, max: 0.6, noNaN: true }), crownRadius: fc.double({ min: 3, max: 9, noNaN: true }) });

function solidsOf({ height, share, crownRadius }: Readonly<{ height: number; share: number; crownRadius: number }>): readonly Solid[] {
  const { matrix, foot } = plantTree({ x: 0, z: 0, height, crownRadius, species: "oak", crownBase: height * share }, flat, createRandomStreams(4));
  const wood = createGrownWood(TREE_RECIPES.oak, { random: createSeededRandom(5), isConifer: false });
  const trunk = wood.clone().setIndex(Array.from({ length: CORNERS_OF_TRUNK }, (_, corner) => wood.getIndex()?.getX(corner) ?? 0));
  return [{ shape: trunk, matrix }, { shape: createTreeFoot(), matrix: foot }];
}

describe("the foot of a tree", () => {
  it("reaches the ground however high the laser saw the crown start", async () => {
    await fc.assert(fc.property(measured, (tree) => {
      expect(widthAt(solidsOf(tree), GROUND + 0.02)).toBeGreaterThan(0);
    }), { numRuns: 40 });
  });

  it("spreads towards the ground and is never thicker above, as a bottle is", async () => {
    await fc.assert(fc.property(measured, (tree) => {
      const solids = solidsOf(tree);
      const widths = [0.02, 0.15, 0.3, 0.5, 0.8, 1.2, 1.6].map((up) => widthAt(solids, GROUND + up));
      widths.slice(1).forEach((width, index) => expect(width).toBeLessThan((widths[index] ?? 0) * NEVER_WIDER_ABOVE));
      expect(widths[0]).toBeGreaterThan(FLARES_AT_LEAST * (widths.at(-1) ?? 0));
    }), { numRuns: 40 });
  });

  it("has a direction of light everywhere, or it is drawn black", () => {
    const normals = createTreeFoot().getAttribute("normal");
    const lengths = Array.from({ length: normals.count }, (_, index) => new Vector3().fromBufferAttribute(normals, index).length());
    expect(lengths.filter((length) => !(Math.abs(length - 1) < 0.001))).toEqual([]);
  });
});
