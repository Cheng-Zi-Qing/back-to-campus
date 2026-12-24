import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createWriters, tintOf } from "./meshWriter";
import { alongRidge, writePitchedRoof } from "./pitchedRoof";
import { recipeFor } from "./recipe";
import type { RoofRect } from "./roofRects";

const RECT: RoofRect = { x: 5, z: -3, alongX: 0.6, alongZ: 0.8, length: 14, width: 9 };
const recipe = recipeFor({
  id: 3, type: "house", facade: "redBrick", isPitched: true, year: null, name: null, ring: [[0, 0], [9, 0], [9, 9], [0, 9]], ground: 0, eaves: 6, roof: 8,
  isLandmark: false, isRoofMeasured: true, isOpenRoof: false, street: null, roofColor: null, address: null, isUniversity: false, tiers: [],
});

function shingles(rect: RoofRect, isHipped: boolean) {
  const writers = createWriters();
  writePitchedRoof(writers, { rect, others: [], eaves: 6, rise: 3, isHipped, tint: tintOf("#555555"), recipe });
  const geometry = writers.shingle.geometry();
  if (geometry === null) throw new Error("roof has no shingles");
  return { positions: geometry.getAttribute("position"), normals: geometry.getAttribute("normal"), uvs: geometry.getAttribute("uv"), hasGableWall: writers[recipe.wall].geometry() !== null };
}

describe("pitched roof", () => {
  it("slopes a hipped roof down to the eaves on all four sides", () => {
    const hipped = shingles(RECT, true);
    const facings = new Set(Array.from({ length: hipped.normals.count }, (_, index) => `${Math.sign(Math.round(hipped.normals.getX(index) * 100))},${Math.sign(Math.round(hipped.normals.getZ(index) * 100))}`));
    expect(facings.size).toBe(4);
    expect(hipped.hasGableWall).toBe(false);
    expect(shingles(RECT, false).hasGableWall).toBe(true);
  });

  it("points every shingle upwards and lays them at their true size", async () => {
    await fc.assert(fc.property(fc.double({ min: 0, max: 6.28, noNaN: true }), fc.double({ min: 1, max: 2.5, noNaN: true }), fc.boolean(), (turn, ratio, isHipped) => {
      const { positions, normals, uvs } = shingles({ ...RECT, alongX: Math.cos(turn), alongZ: Math.sin(turn), length: RECT.width * ratio }, isHipped);
      for (let index = 0; index < normals.count; index++) expect(normals.getY(index)).toBeGreaterThan(0.1);
      for (let first = 0; first < positions.count; first += 4) {
        const [b, c] = [first + 1, first + 2];
        const real = Math.hypot(positions.getX(b) - positions.getX(c), positions.getY(b) - positions.getY(c), positions.getZ(b) - positions.getZ(c));
        expect(Math.hypot(uvs.getX(b) - uvs.getX(c), uvs.getY(b) - uvs.getY(c))).toBeCloseTo(real, 1);
      }
    }));
  });

  it("ends a wing under the ridge of the main roof instead of coming out behind it", () => {
    const main: RoofRect = { x: 0, z: 0, alongX: 1, alongZ: 0, length: 16, width: 12 };
    const wing: RoofRect = { x: 0, z: 2, alongX: 0, alongZ: 1, length: 16, width: 7 };
    const writers = createWriters();
    writePitchedRoof(writers, { rect: wing, others: [main], eaves: 6, rise: 2, isHipped: true, tint: tintOf("#555555"), recipe });
    const positions = writers.shingle.geometry()?.getAttribute("position");
    if (positions === undefined) throw new Error("wing has no shingles");
    const reach = Array.from({ length: positions.count }, (_, index) => positions.getZ(index));
    expect(Math.min(...reach)).toBeCloseTo(0, 5);
    expect(Math.max(...reach)).toBeGreaterThan(10);
  });

  it("follows the measured ridge", () => {
    expect(alongRidge(RECT, [-0.6, -0.8])).toEqual(RECT);
    expect(alongRidge(RECT, [-0.8, 0.6])).toEqual({ ...RECT, alongX: -0.8, alongZ: 0.6, length: 9, width: 14 });
  });
});
