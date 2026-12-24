import * as fc from "fast-check";
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createRandomStreams } from "../random";
import { createHeightGrid } from "./heightGrid";
import { TRUNK_FOOT } from "../assets/trees/treeGeometry";
import { plantTree } from "./trees";

const terrain = createHeightGrid({ west: -10, east: 10, north: -10, south: 10 }, new Int16Array(400));
const oak = { x: 3, z: -4, height: 12, crownRadius: 4, species: "broadleaf" } as const;

describe("planting", () => {
  it("keeps a tree's species, shape and colour when other trees come or go", () => {
    const alone = plantTree(oak, terrain, createRandomStreams(1847));
    const streams = createRandomStreams(1847);
    plantTree({ ...oak, x: 5 }, terrain, streams);
    expect(plantTree(oak, terrain, streams)).toEqual(alone);
  });

  it("varies trees from place to place", () => {
    const streams = createRandomStreams(1847);
    const turns = [0, 1, 2, 3, 4].map((x) => plantTree({ ...oak, x }, terrain, streams).matrix.elements[0]);
    expect(new Set(turns).size).toBe(5);
  });

  it("leaves no part of the trunk hanging in the air on a slope", async () => {
    const slope = fc.record({ east: fc.integer({ min: -60, max: 60 }), south: fc.integer({ min: -60, max: 60 }), crownRadius: fc.double({ min: 1, max: 12, noNaN: true }) });
    await fc.assert(fc.property(slope, ({ east, south, crownRadius }) => {
      const hill = createHeightGrid({ west: -10, east: 10, north: -10, south: 10 }, Int16Array.from({ length: 400 }, (_, index) => (index % 20) * east + Math.floor(index / 20) * south));
      const { matrix } = plantTree({ ...oak, crownRadius }, hill, createRandomStreams(1847));
      for (let corner = 0; corner < 9; corner++) {
        const angle = (corner / 9) * Math.PI * 2;
        const foot = new Vector3(Math.sin(angle) * TRUNK_FOOT, 0, Math.cos(angle) * TRUNK_FOOT).applyMatrix4(matrix);
        expect(foot.y).toBeLessThan(hill.heightAt(foot.x, foot.z));
      }
    }));
  });
});
