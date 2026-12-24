import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildCarver, CARVER_ID, carverWalls, deckHeightAt } from "./carver";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const arena = buildings.find(({ id }) => id === CARVER_ID);
const parts = buildCarver();
const isWalled = (x: number, z: number): boolean => carverWalls.some((ring) => isInsideRing(ring, x, z));

describe("Carver-Hawkeye Arena", () => {
  it("is marked as a crafted building on the map", () => {
    expect(arena?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("slopes its roof as the laser measured", () => {
    for (const [x, z, height] of [[-1533.7, -271.8, 12.4], [-1525, -243, 11.4], [-1470, -283, 10.2]] as const) expect(Math.abs(deckHeightAt({ x, z }) - height)).toBeLessThan(0.35);
  });

  it("carries the truss as high as the laser measured", () => {
    const position = parts.get("rustSteel")?.getAttribute("position");
    const heights = Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getY(vertex) ?? 0);
    expect(Math.max(...heights)).toBeGreaterThan(19.2);
    expect(Math.max(...heights)).toBeLessThan(19.9);
  });

  it("blocks a walker inside the arena and the addition", () => {
    for (const [x, z] of [[-1533, -271], [-1610, -375], [-1560, -365], [-1528, -350], [-1580, -334], [-1590, -221]] as const) expect(isWalled(x, z)).toBe(true);
  });

  it("lets a walker stand under the eaves at the south entrance and on the entry plaza", () => {
    for (const [x, z] of [[-1515.3, -207.3], [-1592, -346]] as const) expect(isWalled(x, z)).toBe(false);
  });
});
