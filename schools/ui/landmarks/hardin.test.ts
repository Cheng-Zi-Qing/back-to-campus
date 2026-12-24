import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { requirePresent } from "../../../src/invariant";
import { buildHardin, ENTRANCE, HARDIN_ID, hardinWalls } from "./hardin";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const library = buildings.find(({ id }) => id === HARDIN_ID);
const parts = buildHardin();
const isWalled = (x: number, z: number): boolean => hardinWalls.some((ring) => isInsideRing(ring, x, z));
const highestNear = (x: number, z: number): number => {
  const heights = [...parts.values()].flatMap((geometry) => {
    const position = geometry.getAttribute("position");
    return Array.from({ length: position.count }, (_, vertex) => vertex).filter((vertex) => Math.hypot(position.getX(vertex) - x, position.getZ(vertex) - z) < 0.6).map((vertex) => position.getY(vertex));
  });
  return Math.max(...heights);
};

describe("Hardin Library for the Health Sciences", () => {
  it("is marked as a crafted building on the map", () => {
    expect(library?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker nearly everywhere inside the outline of the map", () => {
    const ring = requirePresent(library, "library").ring;
    const spots = Array.from({ length: 74 * 74 }, (_, index) => [-993 + (index % 74), -161 + Math.floor(index / 74)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(2500);
    expect(spots.filter(([x, z]) => !isWalled(x, z)).length / spots.length).toBeLessThan(0.03);
  });

  it("lets a walker step under the roof of the entrance", () => {
    const [x, z] = [(ENTRANCE.from.x + ENTRANCE.to.x) / 2 - 1.2, (ENTRANCE.from.z + ENTRANCE.to.z) / 2];
    expect(isWalled(x, z)).toBe(false);
    expect(isWalled(x - 4, z)).toBe(true);
  });

  it("folds every cut corner the way the laser measured it", () => {
    for (const [[ax, az], [bx, bz]] of [[[-921.86, -103.33], [-927.65, -97.64]], [[-944.62, -92.95], [-950.98, -87.6]], [[-983.97, -99.98], [-989.34, -105.55]]] as const) {
      expect(highestNear(ax, az)).toBeCloseTo(14.9, 0);
      expect(highestNear((ax + bx) / 2, (az + bz) / 2)).toBeLessThan(12);
    }
  });
});
