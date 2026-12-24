import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { centersOf } from "../../../src/architecture/facade";
import { BLOCKS, buildSeamansCenter, seamansWalls } from "./seamansCenter";

const HILL = { top: -2, foot: -13, west: -108, east: -15 } as const;
const hillAt = (x: number): number => {
  const share = Math.min(1, Math.max(0, (x - HILL.west) / (HILL.east - HILL.west)));
  return HILL.foot + share * (HILL.top - HILL.foot);
};
const parts = buildSeamansCenter(hillAt);
const pointsOf = (name: Parameters<typeof parts.get>[0]): number[][] => {
  const position = parts.get(name)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0, position?.getZ(index) ?? 0]);
};

describe("Seamans Center", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("never puts a window in the ground", () => {
    const buried = pointsOf("glass").filter(([x = 0, y = 0]) => y < hillAt(x) + 0.1);
    expect(buried).toEqual([]);
  });

  it("shows more floors at the foot of the hill than at the top", () => {
    const floorsNear = (from: number, to: number): number => {
      const north = pointsOf("glass").filter(([x = 0, , z = 0]) => x > from && x < to && z < 149);
      return new Set(north.map(([, y = 0]) => Math.round(y / 4))).size;
    };
    expect(floorsNear(-77, -65)).toBeGreaterThan(floorsNear(-28, -16));
  });

  it("stays on the mapped footprint", () => {
    const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
    const ring = buildings.find(({ id }) => id === 125702885)?.ring ?? [];
    for (const [name, { x, z }] of Object.entries(BLOCKS)) expect([name, isInsideRing(ring, (x[0] + x[1]) / 2, (z[0] + z[1]) / 2)]).toEqual([name, true]);
  });

  it("lets people walk under the raised wing and up to the glass doors", () => {
    const isOpen = (x: number, z: number): boolean => !seamansWalls.some((wall) => isInsideRing(wall, x, z));
    for (let x = -34; x < -10; x += 0.5) expect([x, isOpen(x, 254)]).toEqual([x, true]);
    expect(isOpen(-20, 249.8)).toBe(true);
    expect(isOpen(-20, 248)).toBe(false);
  });

  it("puts the glass doors on the south side of the study lobby, under the raised wing", () => {
    const doors = pointsOf("steel").filter(([x = 0, y = 0, z = 0]) => z > 249.45 && z < 258.5 && y < 0 && x > -34);
    expect(doors.length).toBeGreaterThan(0);
    expect(doors.every(([, , z = 0]) => z < 258.5)).toBe(true);
  });

  it("spaces windows evenly inside the wall", () => {
    const centers = centersOf(62.3, 2.92);
    expect(centers).toHaveLength(21);
    expect((centers[0] ?? 0) + (centers.at(-1) ?? 0)).toBeCloseTo(62.3, 5);
  });
});
