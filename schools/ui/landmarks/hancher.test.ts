import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildHancher, HANCHER_COLUMNS, HANCHER_ID, HANCHER_LAYERS, hancherWalls } from "./hancher";

const { buildings } = JSON.parse(rawMap) as { buildings: (Building & Readonly<{ roofHigh: number }>)[] };
const hall = buildings.find(({ id }) => id === HANCHER_ID);
const parts = buildHancher();
const asRing = (outline: readonly Readonly<{ x: number; z: number }>[]) => outline.map(({ x, z }) => [x, z] as const);
const isWalled = (x: number, z: number): boolean => hancherWalls.some((ring) => isInsideRing(ring, x, z));

describe("Hancher Auditorium", () => {
  it("is marked as a crafted building on the map", () => {
    expect(hall?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("reaches the height that the laser scan measured", () => {
    const position = parts.get("shingleSteel")?.getAttribute("position");
    const top = Math.max(...Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getY(vertex) ?? 0));
    expect(Math.abs(top - (hall?.roofHigh ?? 0))).toBeLessThan(0.8);
  });

  it("keeps the glass of every floor back under the band above it", () => {
    for (const { glass, above } of HANCHER_LAYERS) {
      expect(glass.filter(({ x, z }) => !isInsideRing(asRing(above), x, z))).toEqual([]);
    }
  });

  it("lets a walker stand under the great overhang but not walk through the lobby glass", () => {
    expect(isWalled(-160, -957)).toBe(false);
    expect(isWalled(-148, -962)).toBe(false);
    expect(isWalled(-120, -985)).toBe(true);
    expect(isWalled(-100, -1030)).toBe(true);
  });

  it("stands every column under the lower band", () => {
    const lower = HANCHER_LAYERS[0]?.above ?? [];
    expect(HANCHER_COLUMNS.filter(({ x, z }) => !isInsideRing(asRing(lower), x, z))).toEqual([]);
  });
});
