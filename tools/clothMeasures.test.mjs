import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { comesThrough, liesUnder, loopsOf, raggedness, turnsAround, viewFrom } from "./clothMeasures.mjs";

const CLOTH = 1;
const FRONT = viewFrom({ around: 0, up: 0 });
const plate = (half, z) => [-half, -half, z, half, -half, z, half, half, z, -half, half, z];
const TWO = [0, 1, 2, 0, 2, 3];
const bodyAndCloth = (bodyAt, clothAt) => ({ places: Float32Array.from([...plate(0.05, bodyAt), ...plate(0.1, clothAt)]), faces: [...TWO, ...TWO.map((corner) => corner + 4)], coveredBy: [CLOTH, CLOTH, 0, 0], covers: [0, 0, CLOTH, CLOTH] });
const areaOf = (shown) => [...shown.get(CLOTH).values()].reduce((sum, area) => sum + area, 0);
const cube = { places: [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], faces: [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 3, 7, 6, 3, 6, 2, 0, 4, 7, 0, 7, 3, 1, 2, 6, 1, 6, 5] };

describe("what comes through the cloth, as an eye sees it", () => {
  it("counts the area of a body in front of the cloth that should cover it", () => {
    expect(areaOf(comesThrough(bodyAndCloth(0.01, 0), FRONT))).toBeCloseTo(0.01, 3);
  });
  it("counts nothing while the cloth covers the body", () => {
    expect(areaOf(comesThrough(bodyAndCloth(-0.01, 0), FRONT))).toBe(0);
  });
  it("counts nothing when the cloth hangs far behind, as when one looks up a sleeve", () => {
    expect(areaOf(comesThrough(bodyAndCloth(0.08, 0), FRONT))).toBe(0);
  });
  it("counts nothing from behind, where only the inside of the cloth is", () => {
    expect(areaOf(comesThrough(bodyAndCloth(0.01, 0), viewFrom({ around: Math.PI, up: 0 })))).toBe(0);
  });
});

describe("where a point is", () => {
  it("tells inside from outside of a closed shape", () => {
    expect(turnsAround([0.5, 0.5, 0.5], cube.places, cube.faces)).toBeCloseTo(1, 5);
    expect(turnsAround([1.5, 0.5, 0.5], cube.places, cube.faces)).toBeCloseTo(0, 5);
  });
  it("finds cloth above it only within reach", () => {
    const point = { place: new Vector3(0.5, 0.4, 0.9), way: new Vector3(0, 0, 1) };
    expect(liesUnder({ ...point, reach: 0.2 }, cube)).toBe(true);
    expect(liesUnder({ ...point, reach: 0.05 }, cube)).toBe(false);
  });
});

describe("a hem", () => {
  const ring = (jag) => Array.from({ length: 60 }, (_, index) => { const turn = (index / 60) * Math.PI * 2; return [Math.cos(turn) * 0.2, index % 2 === 0 ? jag : 0, Math.sin(turn) * 0.2]; }).flat();
  const loop = Array.from({ length: 60 }, (_, index) => index);
  it("is found as the open edge of the cloth", () => {
    expect(loopsOf(plate(0.1, 0), TWO).map((own) => own.toSorted())).toEqual([[0, 1, 2, 3]]);
  });
  it("is ragged when it goes up and down from thread to thread, and not when it is even", () => {
    expect(raggedness(ring(0), loop)).toBeLessThan(0.05);
    expect(raggedness(ring(0.02), loop)).toBeGreaterThan(0.3);
  });
});
