import { describe, expect, it } from "vitest";
import type { MapSummary } from "./mapPackage";
import { surveySurroundings } from "./mirroredSurroundings";
import { measureSkyline } from "./sunOnWater";

const LEVEL = { area: { west: 0, east: 40, north: 0, south: 40 }, heightAt: () => 2 };
const house = { ring: [[10, 10], [20, 10], [20, 20], [10, 20]], eaves: 12, facade: "redBrick", look: { wall: "brick", tint: "#804020", windows: "sash" } };
const tree = { x: 30, z: 30, height: 8, crownRadius: 4, species: "oak" };
const survey = surveySurroundings({ buildings: [house], trees: [tree] } as unknown as Pick<MapSummary, "buildings" | "trees">, LEVEL);
const cellAt = (x: number, z: number): number => Math.floor(z / 2) * survey.columns + Math.floor(x / 2);
const colorAt = (x: number, z: number): readonly number[] => [...survey.colors.slice(cellAt(x, z) * 4, cellAt(x, z) * 4 + 4)];

describe("what window glass can mirror", () => {
  it("keeps the color of a house's walls and the height of its eaves", () => {
    expect(survey.tops[cellAt(15, 15)]).toBe(12);
    expect(colorAt(15, 15)).toEqual([0x80, 0x40, 0x20, 255]);
  });

  it("is measured once, for the water as well", () => {
    const standing = { buildings: [], trees: [] };
    expect(measureSkyline(standing, LEVEL).tops).toBe(measureSkyline(standing, LEVEL).tops);
    expect(surveySurroundings(standing, LEVEL).tops).toBe(measureSkyline(standing, LEVEL).tops);
  });

  it("makes crowns green", () => {
    const [red = 0, green = 0, blue = 0, stands] = colorAt(30, 30);
    expect(green).toBeGreaterThan(Math.max(red, blue));
    expect(stands).toBe(255);
  });

  it("leaves open ground to the aerial picture", () => {
    expect(survey.tops[cellAt(3, 35)]).toBe(2);
    expect(colorAt(3, 35)[3]).toBe(0);
  });
});
