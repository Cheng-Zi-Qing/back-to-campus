import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildMemorialUnion, MEMORIAL_UNION_ID, memorialUnionWalls } from "./memorialUnion";
import { hallBays } from "./memorialUnionHall";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const union = buildings.find(({ id }) => id === MEMORIAL_UNION_ID);
const parts = buildMemorialUnion();
const verticesOf = (names: readonly string[]) => [...parts].filter(([name]) => names.includes(name)).flatMap(([, geometry]) => {
  const position = geometry.getAttribute("position");
  return Array.from({ length: position.count }, (_, vertex) => ({ x: position.getX(vertex), y: position.getY(vertex), z: position.getZ(vertex) }));
});

describe("Iowa Memorial Union", () => {
  it("is marked as a crafted building on the map", () => {
    expect(union?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the outline of the map, but for the sheltered entrance", () => {
    const { ring } = requirePresent(union, "union");
    const spots = Array.from({ length: 122 * 108 }, (_, index) => [-261 + (index % 122), -251 + Math.floor(index / 122)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(spots.length).toBeGreaterThan(6000);
    expect(spots.filter(([x, z]) => !memorialUnionWalls.some((wall) => isInsideRing(wall, x, z))).length / spots.length).toBeLessThan(0.04);
  });

  it("carries the green roof of the old hall to the height the laser measured", () => {
    const copper = verticesOf(["copper"]).filter(({ x }) => x > -161);
    expect(Math.max(...copper.map(({ y }) => y))).toBeCloseTo(6.8, 1);
  });

  it("bows the glass of the entrance out towards Madison Street", () => {
    const glass = verticesOf(["curtainGlass"]).filter(({ y, z }) => y > -8 && z < -188);
    const eastAt = (from: number, to: number) => Math.max(...glass.filter(({ z }) => z >= from && z <= to).map(({ x }) => x));
    expect(eastAt(-198, -194)).toBeGreaterThan(eastAt(-205, -203.5) + 1);
  });

  it("sets nine even bays between two wider ends on the old hall", () => {
    const { windows } = hallBays(41);
    expect(windows).toHaveLength(11);
    expect(Math.min(...windows)).toBeCloseTo(41 - Math.max(...windows));
  });
});
