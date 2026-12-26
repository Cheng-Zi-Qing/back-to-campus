import { describe, expect, it } from "vitest";
import type { Ring } from "../rings";
import { createVolumes, indoorCells } from "./volumes";

const square = (west: number, size = 20): Ring => [[west, 0], [west + size, 0], [west + size, size], [west, size]];
const hall = { id: 1, type: "campus" as const, ring: square(0), eaves: 12, roof: 15, isRoofMeasured: true };
const skywalk = { id: 2, type: "skywalk" as const, ring: square(40), eaves: 9, roof: 9, isRoofMeasured: true };
const arcade = { id: 3, type: "campus" as const, ring: square(80), eaves: 8, roof: 10, isRoofMeasured: false };
const volumes = createVolumes([hall, skywalk, arcade], { withOwnWalls: new Set([3]), walls: [square(80, 8)], roofAt: (x) => (x < 5 ? 2 : 14) });

describe("the solid volume of buildings", () => {
  it("reaches to the measured roof, never lower than the eaves, and is nothing outside", () => {
    expect(volumes.topAt(2, 10)).toBe(12);
    expect(volumes.topAt(10, 10)).toBe(14);
    expect(volumes.topAt(30, 10)).toBe(Number.NEGATIVE_INFINITY);
  });

  it("leaves open what one walks under", () => {
    expect(volumes.topAt(50, 10)).toBe(Number.NEGATIVE_INFINITY);
  });

  it("follows the own walls of a crafted building, with its open ground floor", () => {
    expect(volumes.topAt(84, 4)).toBe(10);
    expect(volumes.topAt(96, 16)).toBe(Number.NEGATIVE_INFINITY);
  });
});

describe("ground under a building", () => {
  const { columns, bytes } = indoorCells(volumes, { west: -10, east: 110, north: -10, south: 30 });
  const isIndoors = (x: number, z: number): boolean => bytes[(z + 10) * columns + x + 10] === 255;

  it("is marked inside and nowhere else", () => {
    expect(isIndoors(10, 10)).toBe(true);
    expect(isIndoors(30, 10)).toBe(false);
    expect(isIndoors(50, 10)).toBe(false);
    expect(isIndoors(84, 4)).toBe(true);
    expect(isIndoors(96, 16)).toBe(false);
  });

  it("agrees with the volume at every cell", () => {
    for (let z = -10; z < 30; z++) for (let x = -10; x < 110; x++) expect(isIndoors(x, z)).toBe(volumes.topAt(x + 0.5, z + 0.5) > Number.NEGATIVE_INFINITY);
  });
});
