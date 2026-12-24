import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildCapitolCenter, CAPITOL_CENTER_ID, capitolCenterWalls } from "./capitolCenter";

const STREET = -3;
const parts = buildCapitolCenter(() => STREET);
const pointsOf = (name: Parameters<typeof parts.get>[0]): number[][] => {
  const position = parts.get(name)?.getAttribute("position");
  return Array.from({ length: position?.count ?? 0 }, (_, index) => [position?.getX(index) ?? 0, position?.getY(index) ?? 0, position?.getZ(index) ?? 0]);
};
const isOpen = (x: number, z: number): boolean => !capitolCenterWalls.some((wall) => isInsideRing(wall, x, z));

describe("University Capitol Center", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("lets people walk from Capitol Street into the recess, up to the doors and no further", () => {
    for (let x = 4; x < 17.8; x += 0.4) expect([x, isOpen(x, 261.5)]).toEqual([x, true]);
    expect(isOpen(18.3, 261.5)).toBe(false);
    expect(isOpen(20, 261.5)).toBe(false);
  });

  it("does the same on the Clinton Street side", () => {
    for (let x = 112; x > 99.6; x -= 0.4) expect([x, isOpen(x, 252)]).toEqual([x, true]);
    expect(isOpen(94, 252)).toBe(false);
  });

  it("hangs the upper glass over the doors, in front of them", () => {
    const west = pointsOf("curtainGlass").filter(([x = 0, y = 0, z = 0]) => x > 11 && x < 30 && y > 1 && z > 257 && z < 266);
    const doors = pointsOf("bronze").filter(([x = 0, y = 0, z = 0]) => x > 18 && x < 20 && y < 1 && z > 257 && z < 266);
    expect(west.length).toBeGreaterThan(0);
    expect(doors.length).toBeGreaterThan(0);
    expect(Math.max(...west.map(([x = 0]) => x))).toBeLessThan(Math.min(...doors.map(([x = 0]) => x)));
  });

  it("keeps the solid walls on the mapped footprint", () => {
    const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
    const ring = buildings.find(({ id }) => id === CAPITOL_CENTER_ID)?.ring ?? [];
    for (const [x, z] of [[60, 200], [20, 160], [100, 290], [20, 300]] as const) expect([isInsideRing(ring, x, z), isOpen(x, z)]).toEqual([true, false]);
    for (const [x, z] of [[2, 200], [114, 200], [60, 140], [60, 316]] as const) expect(isOpen(x, z)).toBe(true);
  });

  it("has a row of upper windows along Capitol Street, above loading bays that are cut into the wall", () => {
    const street = pointsOf("glass").filter(([x = 0]) => x < 11);
    const windowNear = (z: number): boolean => street.some(([, y = 0, at = 0]) => y > 2 && Math.abs(at - z) < 1.1);
    for (const z of [302.6, 289.7, 273.5, 236.6, 214]) expect([z, windowNear(z)]).toEqual([z, true]);
    const inBay = pointsOf("metalPanel").filter(([x = 0, y = 0, z = 0]) => y < 0.8 && z > 295 && z < 304 && x > 10.5);
    expect(inBay.length).toBeGreaterThan(0);
  });

  it("has the International Programs door under a canopy near the north end of Capitol Street", () => {
    const doors = pointsOf("steel").filter(([x = 0, y = 0, z = 0]) => x > 9 && x < 9.6 && y < -0.3 && z > 166.4 && z < 168.7);
    const canopy = pointsOf("metalPanel").filter(([x = 0, y = 0, z = 0]) => x < 7.2 && y > 1.3 && y < 2.1 && z > 164 && z < 175);
    expect(doors.length).toBeGreaterThan(0);
    expect(canopy.length).toBeGreaterThan(0);
  });
});
