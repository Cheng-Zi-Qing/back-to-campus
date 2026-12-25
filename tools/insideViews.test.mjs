import { describe, expect, it } from "vitest";
import { insideViews } from "./insideViews.mjs";

const patch = { west: 0, east: 120, north: 0, south: 160 };
const cellsPerMeter = 1;
const gridOf = (heightAt) => Array.from({ length: 120 * 160 }, (_, index) => heightAt(index % 120, Math.floor(index / 120)));
const isRim = (x, z) => x < 20 || x >= 100 || z < 20 || z >= 140;

describe("photos from inside a stadium", () => {
  it("asks for all four corners when stands close in a wide low floor", () => {
    const views = insideViews({ patch, cellsPerMeter, heights: gridOf((x, z) => (isRim(x, z) ? 15 : 0)) });
    expect(views.map(({ name }) => name)).toEqual(["inside-northeast", "inside-southeast", "inside-southwest", "inside-northwest"]);
    expect(views.every(({ x, z }) => x === 60 && z === 80)).toBe(true);
    expect(views.map(({ heading }) => Math.sign(heading))).toEqual([-1, -1, 1, 1]);
  });

  it("asks nothing of a solid building, or of a field with one stand", () => {
    expect(insideViews({ patch, cellsPerMeter, heights: gridOf((x, z) => (isRim(x, z) ? 0 : 15)) })).toEqual([]);
    expect(insideViews({ patch, cellsPerMeter, heights: gridOf((x) => (x < 20 ? 15 : 0)) })).toEqual([]);
  });

  it("asks nothing of a small courtyard", () => {
    expect(insideViews({ patch, cellsPerMeter, heights: gridOf((x, z) => (Math.abs(x - 60) < 10 && Math.abs(z - 80) < 10 ? 0 : 15)) })).toEqual([]);
  });
});
