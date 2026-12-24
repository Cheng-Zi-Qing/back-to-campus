import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { placeSigns } from "../../../src/world/signs/placeSigns";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildPsychology, PSYCHOLOGY_ID, psychologyDecks, psychologyWalls, WEST_BASE } from "./psychology";
import { EAST_WING_EAST, EAST_WING_NORTH, EAST_WING_SOUTH, FLARED_WINDOWS, ROOF, SOFFIT, WEST_WING_EAST, WEST_WING_SOUTH } from "./psychologyWindows";

const map = JSON.parse(rawMap) as MapSummary;
const { buildings }: { buildings: readonly Building[] } = map;
const psychology = buildings.find(({ id }) => id === PSYCHOLOGY_ID);
const parts = buildPsychology();
const LASER_SHIFT = { x: 1.7, z: 1.2 } as const;
const FACES = { EAST_WING_EAST, EAST_WING_NORTH, EAST_WING_SOUTH, WEST_WING_EAST, WEST_WING_SOUTH: [...WEST_WING_SOUTH, ...FLARED_WINDOWS] };

describe("Psychological and Brain Sciences Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(psychology?.isLandmark).toBe(true);
  });

  it("carries the new building's own name on a sign", () => {
    const sign = placeSigns(map).find(({ title }) => title === "Psychological and Brain Sciences Building");
    expect(sign?.address).toBe("340 Iowa Avenue");
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("blocks a walker inside the footprint the laser measured, except under the open walkway", () => {
    const { ring } = requirePresent(psychology, "psychology");
    const spots = Array.from({ length: 110 * 35 }, (_, index) => [380.5 + (index % 110), -46.5 + Math.floor(index / 110)] as const);
    const isWalkway = ([x, z]: readonly [number, number]): boolean => x < WEST_BASE.x[1] && x > WEST_BASE.x[0] && z > WEST_BASE.z[1];
    const inside = spots.filter(([x, z]) => isInsideRing(ring, x + LASER_SHIFT.x, z + LASER_SHIFT.z)).filter((spot) => !isWalkway(spot));
    const blocked = inside.filter(([x, z]) => psychologyWalls.some((wall) => isInsideRing(wall, x, z)));
    expect(blocked.length / inside.length).toBeGreaterThan(0.9);
  });

  it("keeps the landing level at the height the laser measured, with a ramp from the west and steps to the east", () => {
    const heights = psychologyDecks.flatMap(({ points }) => points.map(({ x, y }) => ({ x, y })));
    const level = heights.filter(({ x }) => x > 422 && x < 443);
    expect(level.length).toBeGreaterThan(0);
    for (const { y } of level) expect(y).toBeCloseTo(-6, 1);
    expect(Math.min(...heights.map(({ x }) => x))).toBeLessThan(402);
    expect(Math.max(...heights.map(({ x }) => x))).toBeCloseTo(444.8, 0);
  });

  it("leaves the way to the west doors open", () => {
    const { points } = requirePresent(psychologyDecks[0], "entrance landing");
    expect(points.some(({ x, z }) => psychologyWalls.some((wall) => isInsideRing(wall, x, z)))).toBe(false);
  });

  it.each(Object.entries(FACES))("keeps the windows of %s apart and on the wall", (_, windows) => {
    for (const [index, a] of windows.entries()) {
      expect(a.bottom).toBeGreaterThan(SOFFIT);
      expect(a.bottom + a.height).toBeLessThan(ROOF);
      const crossing = windows.slice(index + 1).filter((b) => a.from < b.to - 1e-6 && b.from < a.to - 1e-6 && a.bottom < b.bottom + b.height && b.bottom < a.bottom + a.height);
      expect(crossing).toEqual([]);
    }
  });
});
