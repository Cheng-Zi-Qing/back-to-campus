import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildCourthouse, COURTHOUSE_ID, courthouseWalls } from "./courthouse";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const parts = buildCourthouse();
const isWalled = (x: number, z: number): boolean => courthouseWalls.some((ring) => isInsideRing(ring, x, z));
const highest = (material: "darkRoof" | "buffStone" | "copper"): number => {
  const position = parts.get(material)?.getAttribute("position");
  return Math.max(...Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getY(vertex) ?? 0));
};

describe("Johnson County Courthouse", () => {
  it("is marked as a crafted building on the map", () => {
    expect(buildings.find(({ id }) => id === COURTHOUSE_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("lifts the tower as high as the laser measured", () => {
    expect(highest("darkRoof")).toBeGreaterThan(35);
    expect(highest("darkRoof")).toBeLessThan(37);
  });

  it("blocks a walker inside and leaves the landing at the arch free", () => {
    for (const [x, z] of [[70, 582], [60, 567], [81, 598], [84.5, 576.6], [55.5, 587.6]] as const) expect(isWalled(x, z)).toBe(true);
    for (const [x, z] of [[85.5, 582.2], [70, 603], [92, 582]] as const) expect(isWalled(x, z)).toBe(false);
  });
});
