import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildStanleyMuseum, LEVEL, STAIR, STANLEY_MUSEUM_ID, stanleyMuseumDecks, stanleyMuseumWalls } from "./stanleyMuseum";

const FEET = 0.3048;
const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const parts = buildStanleyMuseum();
const isWalled = (x: number, z: number): boolean => stanleyMuseumWalls.some((wall) => isInsideRing(wall, x, z));
const verticesOf = (names: readonly string[]) => [...parts].filter(([name]) => names.includes(name)).flatMap(([, geometry]) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
});

describe("Stanley Museum of Art", () => {
  it("is marked as a crafted building on the map", () => {
    expect(buildings.find(({ id }) => id === STANLEY_MUSEUM_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("rises 59 feet 2 inches from the first floor terrace to the parapet, as the museum states", () => {
    expect(LEVEL.top - LEVEL.first).toBeCloseTo((59 + 2 / 12) * FEET, 1);
  });

  it("holds the galleries over an open corner where visitors walk in", () => {
    expect(isWalled(-208, 341)).toBe(false);
    expect(isWalled(-213, 341)).toBe(true);
    expect(isWalled(-208, 325)).toBe(true);
    const soffit = verticesOf(["wood"]);
    expect(Math.max(...soffit.map(({ x }) => x))).toBeCloseTo(-205.9);
    expect(new Set(soffit.map(({ y }) => y.toFixed(2)))).toEqual(new Set([LEVEL.second.toFixed(2)]));
  });

  it("climbs from the lawn to the doors by steps of a comfortable height", () => {
    const [path] = stanleyMuseumDecks;
    const heights = path?.points.map(({ y }) => y) ?? [];
    const riser = (Math.max(...heights) - Math.min(...heights)) / STAIR.steps;
    expect(riser).toBeGreaterThan(0.14);
    expect(riser).toBeLessThan(0.19);
  });

  it("opens two terraces in the third floor", () => {
    const parapet = verticesOf(["door"]).filter(({ y }) => y > LEVEL.top - 0.2);
    expect(parapet.some(({ x, z }) => x > -217 && z > 311 && z < 314)).toBe(false);
    expect(parapet.some(({ x, z }) => z > 346 && x > -231 && x < -221)).toBe(false);
  });
});
