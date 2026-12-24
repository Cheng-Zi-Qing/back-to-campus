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

  it("puts the first floor where a Street View camera of ordinary height sees it", () => {
    expect(LEVEL.first).toBeCloseTo(-12.15, 1);
  });

  it("ends every walkway on the ground or at a door, not at the foot of the garden wall", () => {
    for (const { points } of stanleyMuseumDecks) for (const { z } of points) expect(z).toBeLessThan(350.6);
  });

  it("opens the parking ramp under the west wall at the end of its driveway", () => {
    const rampFloor = verticesOf(["concrete"]).filter(({ x, y, z }) => x < -241 && z > 312 && z < 322 && y < -15 && y > -15.6);
    expect(rampFloor.length).toBeGreaterThan(0);
  });

  it("runs a long band of frosted glass along the third floor of the west wall", () => {
    const band = verticesOf(["seaFrostedGlass"]).filter(({ x, y }) => x < -242.2 && y > LEVEL.third);
    expect(Math.min(...band.map(({ z }) => z))).toBeCloseTo(319.7, 0);
    expect(Math.max(...band.map(({ z }) => z))).toBeCloseTo(346.4, 0);
  });

  it("opens two terraces in the third floor", () => {
    const parapet = verticesOf(["door"]).filter(({ y }) => y > LEVEL.top - 0.2);
    expect(parapet.some(({ x, z }) => x > -217 && z > 311 && z < 314)).toBe(false);
    expect(parapet.some(({ x, z }) => z > 346 && x > -231 && x < -221)).toBe(false);
  });
});
