import { describe, expect, it } from "vitest";
import type { BufferGeometry } from "three";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { MapSummary } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildIatl } from "./iatl";
import { IATL_ID, IATL_SITE, iatlWalls, vaultAt } from "./iatlPlan";
import { kerbWalls } from "./iatlStreet";

const map = JSON.parse(rawMap) as MapSummary;
const isWalled = (x: number, z: number): boolean => iatlWalls.some((wall) => isInsideRing(wall, x, z));
const topOf = (geometry: BufferGeometry | undefined): number => {
  geometry?.computeBoundingBox();
  return geometry?.boundingBox?.max.y ?? Number.NaN;
};

describe("Iowa Advanced Technology Laboratories", () => {
  it("is marked as crafted on the map", () => {
    expect(map.buildings.find(({ id }) => id === IATL_ID)?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const parts of buildIatl()) for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("is as high as the scan found each kind of piece", () => {
    const [straight, turned] = buildIatl();
    expect(topOf(straight.get("coursedLimestone"))).toBeCloseTo(5.4, 1);
    expect(topOf(straight.get("copperSheet"))).toBeLessThan(-8);
    expect(topOf(turned.get("steelSheet"))).toBeCloseTo(13.6, 1);
  });

  it("arches over Madison Street, highest in the middle", () => {
    expect(vaultAt({ x: -147, z: -332 })).toBeCloseTo(-4.7, 1);
    expect(vaultAt({ x: -147, z: -370 })).toBeCloseTo(-8.3, 0);
    expect(vaultAt({ x: -142, z: -335 })).toBeCloseTo(-5.7, 0);
  });

  it("keeps a low wall with a rail along Madison Street, below the copper", () => {
    expect(kerbWalls.some((wall) => isInsideRing(wall, -134.55, -325))).toBe(true);
  });

  it("leaves the ramp between its two walls and the sunken court open", () => {
    expect(isWalled(-150, -267)).toBe(false);
    expect(isWalled(-147, -280)).toBe(false);
    expect(kerbWalls.some((wall) => isInsideRing(wall, -150, -267))).toBe(false);
    expect(kerbWalls.some((wall) => isInsideRing(wall, -150, -269.4))).toBe(true);
  });

  it("leaves the court between the steel and the limestone open", () => {
    expect(isWalled(-192, -299)).toBe(false);
    expect(isWalled(-165, -350)).toBe(true);
    const lab = IATL_SITE.spotAt({ x: 5, z: -10 });
    expect(isWalled(lab.x, lab.z)).toBe(true);
  });
});
