import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildPresidentsResidence, PRESIDENTS_RESIDENCE_ID, presidentsResidencePlants, presidentsResidenceWalls } from "./presidentsResidence";

const map = JSON.parse(rawMap) as MapSummary;
const residence = map.buildings.find(({ id }) => id === PRESIDENTS_RESIDENCE_ID);
const parts = buildPresidentsResidence();

describe("Presidents Residence", () => {
  it("covers the outline on the map", () => {
    expect(residence?.isLandmark).toBe(true);
    const ring = residence?.ring ?? [];
    const covered = ring.filter(([x, z]) => hasWallNear(x, z));
    expect(covered.length / ring.length).toBeGreaterThan(0.9);
  });

  it("raises its chimneys as high as the laser scan shows", () => {
    parts.get("redBrick")?.computeBoundingBox();
    expect(parts.get("redBrick")?.boundingBox?.max.y).toBeCloseTo(21.2, 0);
  });

  it("leaves the front steps clear of hedges", () => {
    const onSteps = presidentsResidencePlants.filter(({ x, z, crownRadius }) => Math.abs(x - 160.27) < 1 + crownRadius && z > -764.4);
    expect(onSteps).toEqual([]);
  });

  it("is built of finite geometry", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});

function hasWallNear(x: number, z: number): boolean {
  const reach = 0.35;
  return [-reach, reach].some((dx) => [-reach, reach].some((dz) => presidentsResidenceWalls.some((wall) => isInsideRing(wall, x + dx, z + dz))));
}
