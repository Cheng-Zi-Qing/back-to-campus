import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildMainLibrary, MAIN_LIBRARY_ID, mainLibraryWalls, stripWindows } from "./mainLibrary";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const library = buildings.find(({ id }) => id === MAIN_LIBRARY_ID);
const parts = buildMainLibrary();
const verticesOf = (name: string) => [...parts].filter(([material]) => material === name).flatMap(([, geometry]) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
});

describe("Main Library", () => {
  it("is marked as a crafted building on the map", () => {
    expect(library?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the outline of the map, but for the sheltered edges", () => {
    const { ring } = requirePresent(library, "library");
    const spots = Array.from({ length: 95 * 99 }, (_, index) => [-238 + (index % 95), 150 + Math.floor(index / 95)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(6000);
    expect(spots.filter(([x, z]) => !mainLibraryWalls.some((wall) => isInsideRing(wall, x, z))).length / spots.length).toBeLessThan(0.04);
  });

  it("carries the concrete roof out to where the laser found its edge", () => {
    const slab = verticesOf("precast").filter(({ y }) => y > 6);
    expect(Math.max(...slab.map(({ x }) => x))).toBeCloseTo(-142, 0);
    expect(Math.max(...slab.map(({ z }) => z))).toBeCloseTo(249.3, 0);
    expect(Math.max(...slab.map(({ y }) => y))).toBeCloseTo(7.4, 1);
  });

  it("stands the brick piers of the south front out from the glass, clear of the ground floor", () => {
    const glassLine = 247.3 - 1.2;
    const piers = verticesOf("redBrick").filter(({ x, z }) => z > glassLine + 1.6 && x > -205 && x < -177);
    expect(piers.length).toBeGreaterThan(20);
    expect(Math.min(...piers.map(({ y }) => y))).toBeCloseTo(-9.6, 1);
  });

  it("sets the windows of the low wings in pairs inside the concrete strip", () => {
    const windows = stripWindows(22);
    expect(windows.length % 2).toBe(0);
    expect(Math.min(...windows)).toBeGreaterThan(1.1);
    expect(Math.max(...windows)).toBeLessThan(20.9);
  });
});
