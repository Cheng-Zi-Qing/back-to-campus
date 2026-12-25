import { describe, expect, it } from "vitest";
import { isInsideRing } from "../../../src/world/rings";
import { buildHawkinsKerb, HAWKINS_KERB, hawkinsKerbWalls } from "./hawkinsKerb";
import { CHILDRENS_HOSPITAL_PLAN } from "./childrensHospital";

const parts = buildHawkinsKerb();
const spanOf = (material: Parameters<typeof parts.get>[0], axis: "getX" | "getY" | "getZ"): readonly [number, number] => {
  const position = parts.get(material)?.getAttribute("position");
  const values = Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.[axis](vertex) ?? 0);
  return [Math.min(...values), Math.max(...values)];
};

describe("wall and canopy along the east kerb of Hawkins Dr", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("stands the wall east of the sidewalk, as high as a car", () => {
    const [west, east] = spanOf("formedConcrete", "getX");
    const [, top] = spanOf("formedConcrete", "getY");
    expect(west).toBeCloseTo(HAWKINS_KERB.wallX, 1);
    expect(east - west).toBeLessThan(0.5);
    expect(top - HAWKINS_KERB.road).toBeGreaterThan(1.4);
    expect(top - HAWKINS_KERB.road).toBeLessThan(1.9);
  });

  it("runs the canopy from where the aerial shows its north end to where Street View shows its south end", () => {
    const [north, south] = spanOf("paleMetal", "getZ");
    expect(north).toBeCloseTo(298, 0);
    expect(south).toBeCloseTo(335, 0);
  });

  it("keeps the canopy clear of the hospital and above a walker's head", () => {
    const [, east] = spanOf("paleMetal", "getX");
    const [low] = spanOf("paleMetal", "getY");
    expect(CHILDRENS_HOSPITAL_PLAN.canopy.filter(({ x }) => x < east)).toEqual([]);
    expect(low - HAWKINS_KERB.road).toBeGreaterThan(3);
  });

  it("blocks walkers at the wall but not on the sidewalk", () => {
    const isWalled = (x: number, z: number): boolean => hawkinsKerbWalls.some((ring) => isInsideRing(ring, x, z));
    expect(isWalled(HAWKINS_KERB.wallX + 0.15, 320)).toBe(true);
    expect(isWalled(HAWKINS_KERB.wallX - 1.5, 320)).toBe(false);
  });
});
