import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { goldBuildingAt, goldBuildings } from "./goldBuildings";

const square = (x: number): [number, number][] => [[x, 0], [x + 10, 0], [x + 10, 10], [x, 10]];
const buildings = [
  { id: 1, ring: square(0), isUniversity: true, isLandmark: false },
  { id: 2, ring: square(20), isUniversity: false, isLandmark: false },
  { id: 3, ring: square(40), isUniversity: false, isLandmark: true },
];
const gold = goldBuildings(buildings);

describe("clicking on the campus map", () => {
  it("finds the gold building under the pointer", () => {
    expect(goldBuildingAt(gold, { x: 5, z: 5 })?.id).toBe(1);
    expect(goldBuildingAt(gold, { x: 45, z: 5 })?.id).toBe(3);
  });

  it("does nothing on other buildings", () => {
    expect(goldBuildingAt(gold, { x: 25, z: 5 })).toBeUndefined();
  });

  it("does nothing on roads and lawns", () => {
    fc.assert(fc.property(fc.double({ min: 10.01, max: 39.99, noNaN: true }), fc.double({ min: -50, max: 50, noNaN: true }), (x, z) => goldBuildingAt(gold, { x, z }) === undefined));
  });
});
