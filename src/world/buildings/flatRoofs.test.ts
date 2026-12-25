import { Texture } from "three";
import { createHeightGrid } from "../heightGrid";
import { describe, expect, it, vi } from "vitest";
import { createRoofs } from "./flatRoofs";
import type { Building } from "../mapPackage";

const area = { west: 0, east: 100, north: 0, south: 100 };

describe("measured flat roofs", () => {
  it("reads the height of each roof corner once", () => {
    const readings: string[] = [];
    const heightAt = (x: number, z: number): number => {
      readings.push(`${x},${z}`);
      return 12;
    };
    const hall = { ring: [[10, 10], [10, 30], [40, 30], [40, 10]], eaves: 10, isOpenRoof: false, isRoofMeasured: true } as unknown as Building;
    createRoofs([hall], { roofs: { area, heightAt }, aerial: new Texture(), aerialMeters: area });
    expect(readings.length).toBeGreaterThan(400);
    expect(new Set(readings).size).toBe(readings.length);
  });

  it("makes an empty group without a complaint when every building has its own roof", () => {
    const area = { west: 0, east: 2, north: 0, south: 2 };
    const complaint = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(createRoofs([], { roofs: createHeightGrid(area, new Int16Array(4)), aerial: new Texture(), aerialMeters: area }).children).toEqual([]);
    expect(complaint).not.toHaveBeenCalled();
    complaint.mockRestore();
  });
});
