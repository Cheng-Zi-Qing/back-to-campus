import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { requirePresent } from "../../../src/invariant";
import { createOpeningProbe } from "../../../src/architecture/openingProbe";
import { buildPappajohn, PAPPAJOHN_ID, pappajohnDecks, pappajohnWalls, SOUTH_PORCH, STONE, TOWER_CENTERS } from "./pappajohn";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const school = buildings.find(({ id }) => id === PAPPAJOHN_ID);
const parts = buildPappajohn();
const highestNear = (x: number, z: number, reach: number): number => {
  const heights = [...parts.values()].flatMap((geometry) => {
    const position = geometry.getAttribute("position");
    return Array.from({ length: position.count }, (_, vertex) => vertex).filter((vertex) => Math.hypot(position.getX(vertex) - x, position.getZ(vertex) - z) < reach).map((vertex) => position.getY(vertex));
  });
  return heights.reduce((high, height) => Math.max(high, height), -Infinity);
};

describe("Pappajohn Business Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(school?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(geometry.getAttribute("position").array.every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the outline of the map and leaves the courtyard open", () => {
    const ring = requirePresent(school, "school").ring;
    const isWalled = (x: number, z: number): boolean => pappajohnWalls.some((wall) => isInsideRing(wall, x, z));
    const spots = Array.from({ length: 48 * 49 }, (_, index) => [19 + 2 * (index % 48), -244 + 2 * Math.floor(index / 48)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(900);
    expect(spots.filter(([x, z]) => !isWalled(x, z)).length / spots.length).toBeLessThan(0.03);
    expect(isWalled(66, -200)).toBe(false);
  });

  it("stands a stacked tower at every corner the laser found, all near 22 metres", () => {
    expect(TOWER_CENTERS).toHaveLength(15);
    for (const { x, z } of TOWER_CENTERS) expect(highestNear(x, z, 0.5)).toBeCloseTo(21.8, 0);
  });

  it("lifts two lanterns to 29 metres", () => {
    for (const [x, z] of [[65.5, -230.5], [96, -197]] as const) expect(highestNear(x, z, 0.5)).toBeCloseTo(29, 0);
  });

  it("leads both stairs of the south porch from the street to its floor", () => {
    for (const { points } of pappajohnDecks) {
      expect(points[0]?.y).toBeLessThan(0.5);
      expect(points.at(-1)).toMatchObject({ x: SOUTH_PORCH.x, y: SOUTH_PORCH.floor });
    }
    expect(pappajohnDecks).toHaveLength(2);
  });
});

describe("the towers of Pappajohn Business Building", () => {
  it("close the short side wall where a tower steps out in front of its neighbour", () => {
    const nearCorner = [...parts.values()].flatMap((geometry) => {
      const position = geometry.getAttribute("position");
      return Array.from({ length: position.count }, (_, vertex) => vertex).filter((vertex) => Math.hypot(position.getX(vertex) - 105.3, position.getZ(vertex) + 148.15) < 0.02).map((vertex) => position.getY(vertex));
    });
    expect(Math.min(...nearCorner)).toBeLessThan(-0.5);
    expect(Math.max(...nearCorner)).toBeGreaterThan(17);
  });
});

describe("the garage of Pappajohn Business Building", () => {
  const probe = createOpeningProbe(parts);
  const lanes = [-194.62, -198.2];

  it.each(lanes)("opens for the lane at z %d with room for a car", (z) => {
    const { depth, width, headroom } = probe({ x: 112.56, z, inward: [-1, 0], floor: 0.72 });
    expect(depth).toBeGreaterThan(5);
    expect(width).toBeCloseTo(7.95, 1);
    expect(headroom).toBeGreaterThan(1.85);
  });

  it("keeps solid stone north of the opening, as in the photo", () => {
    expect(probe({ x: 112.2, z: -200.5, inward: [-1, 0], floor: 0.72 }).material).toBe(STONE);
  });
});
