import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { BECKWITH_ID, beckwithWalls, boathouseRoofAt, buildBeckwithBoathouse } from "./beckwithBoathouse";

const map = JSON.parse(rawMap) as MapSummary;
const boathouse = map.buildings.find(({ id }) => id === BECKWITH_ID);
const parts = buildBeckwithBoathouse();
const boxOf = (material: "redPanel" | "sandPanel" | "lightMetal") => {
  const geometry = parts.get(material);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("Beckwith Boathouse", () => {
  it("covers the outline on the map", () => {
    expect(boathouse?.isLandmark).toBe(true);
    const ring = boathouse?.ring ?? [];
    const reach = 0.4;
    const covered = ring.filter(([x, z]) => [-reach, reach].some((dx) => [-reach, reach].some((dz) => beckwithWalls.some((wall) => isInsideRing(wall, x + dx, z + dz)))));
    expect(covered.length / ring.length).toBeGreaterThan(0.85);
  });

  it("keeps the hall roof level and lifts the east end by a metre", () => {
    expect(boathouseRoofAt({ x: -10, z: 0 })).toBeCloseTo(-6.05);
    expect(boathouseRoofAt({ x: 40, z: -5 })).toBeCloseTo(-5.1, 1);
  });

  it("puts the red panels above the stone and reaches the ground", () => {
    expect(boxOf("sandPanel")?.min.y).toBeLessThan(-15.7);
    expect(boxOf("redPanel")?.min.y).toBeGreaterThan(-13.5);
  });

  it("floats the dock just above the river", () => {
    expect(boxOf("lightMetal")?.min.y).toBeLessThan(map.waterLevel);
    expect(boxOf("lightMetal")?.min.y).toBeGreaterThan(map.waterLevel - 1);
  });

  it("is built of finite geometry", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
