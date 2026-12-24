import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildHydraulicsLaboratory, HYDRAULICS_ID, hydraulicsWalls } from "./hydraulicsLaboratory";

const map = JSON.parse(rawMap) as MapSummary;
const laboratory = map.buildings.find(({ id }) => id === HYDRAULICS_ID);
const parts = buildHydraulicsLaboratory();
const boxOf = (material: "redBrick" | "boardConcrete") => {
  parts.get(material)?.computeBoundingBox();
  return parts.get(material)?.boundingBox;
};

describe("Stanley Hydraulics Laboratory", () => {
  it("covers the outline on the map", () => {
    expect(laboratory?.isLandmark).toBe(true);
    const middles = (laboratory?.ring ?? []).map(([x, z], index, ring) => {
      const [nextX = x, nextZ = z] = ring[(index + 1) % ring.length] ?? [];
      return { x: (x + nextX) / 2 - 0.6 * Math.sign((x + nextX) / 2 + 435.3), z: (z + nextZ) / 2 };
    });
    const covered = middles.filter(({ x, z }) => hydraulicsWalls.some((wall) => isInsideRing(wall, x, z)));
    expect(covered.length / middles.length).toBeGreaterThan(0.6);
  });

  it("stands on concrete that reaches below the river", () => {
    expect(boxOf("boardConcrete")?.min.y).toBeLessThan(map.waterLevel - 2);
    expect(boxOf("redBrick")?.min.y).toBeGreaterThan(map.waterLevel);
    expect(boxOf("redBrick")?.max.y).toBeCloseTo(9.2, 0);
  });

  it("is built of finite geometry", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
