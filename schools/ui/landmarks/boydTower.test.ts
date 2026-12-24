import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { BOYD_TOWER_CENTER, buildBoydTower, GENERAL_HOSPITAL_ID, ROY_CARVER_PAVILION_ID } from "./boydTower";

const map = JSON.parse(rawMap) as MapSummary;
const hospital = map.buildings.find(({ id }) => id === GENERAL_HOSPITAL_ID);
const pavilion = map.buildings.find(({ id }) => id === ROY_CARVER_PAVILION_ID);

describe("Boyd Tower", () => {
  it("rises from the old brick hospital, not from the concrete pavilions", () => {
    expect(isInsideRing(hospital?.ring ?? [], BOYD_TOWER_CENTER.x, BOYD_TOWER_CENTER.z)).toBe(true);
    expect(isInsideRing(pavilion?.ring ?? [], BOYD_TOWER_CENTER.x, BOYD_TOWER_CENTER.z)).toBe(false);
  });

  it("gives the two halves of the hospital their own walls", () => {
    expect(hospital?.look?.wall).toBe("brick");
    expect(pavilion?.look?.wall).toBe("concrete");
  });

  it("starts below the roof and ends at the measured height", () => {
    const stone = buildBoydTower().get("agedStone");
    stone?.computeBoundingBox();
    expect(stone?.boundingBox?.min.y).toBeLessThan(32);
    expect(stone?.boundingBox?.max.y).toBeCloseTo(52, 0);
  });

  it("is built of finite geometry", () => {
    for (const geometry of buildBoydTower().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });
});
