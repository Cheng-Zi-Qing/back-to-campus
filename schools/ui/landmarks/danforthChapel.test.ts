import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildDanforthChapel, DANFORTH_ID, danforthPlants, danforthWalls } from "./danforthChapel";

const map = JSON.parse(rawMap) as MapSummary;
const chapel = map.buildings.find(({ id }) => id === DANFORTH_ID);
const parts = buildDanforthChapel();

describe("Danforth Chapel", () => {
  it("covers the outline on the map", () => {
    expect(chapel?.isLandmark).toBe(true);
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
    parts.get("redBrick")?.computeBoundingBox();
    const [xs, zs] = [(chapel?.ring ?? []).map(([x]) => x), (chapel?.ring ?? []).map(([, z]) => z)];
    const box = parts.get("redBrick")?.boundingBox;
    expect(Math.abs((box?.max.x ?? 0) - Math.max(...xs))).toBeLessThan(0.4);
    expect(Math.abs((box?.max.z ?? 0) - Math.max(...zs))).toBeLessThan(0.4);
  });

  it("has a steeple near the south-east door", () => {
    parts.get("paleMetal")?.computeBoundingBox();
    expect(parts.get("paleMetal")?.boundingBox?.max.y).toBeCloseTo(-0.7);
  });

  it("keeps shrubs out of the walls and away from the door", () => {
    const door = { x: -261.1, z: -106.4 };
    for (const { x, z } of danforthPlants) {
      expect(danforthWalls.some((wall) => isInsideRing(wall, x, z))).toBe(false);
      expect(Math.hypot(x - door.x, z - door.z)).toBeGreaterThan(1.8);
    }
  });
});
