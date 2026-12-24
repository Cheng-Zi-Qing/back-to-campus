import { describe, expect, it } from "vitest";
import { isInsideRing } from "../../../src/world/rings";
import { biologySkywalkWalls, buildBiologySkywalk } from "./biologySkywalk";

const parts = buildBiologySkywalk();
const boundsOf = (name: Parameters<typeof parts.get>[0]) => {
  const geometry = parts.get(name);
  geometry?.computeBoundingBox();
  return geometry?.boundingBox;
};

describe("the skywalk over Dubuque Street", () => {
  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("leaves room for a bus over the street, which lies at -3.5", () => {
    for (const name of ["sageSheet", "spruceSheet", "skyBlueGlass"] as const) expect(boundsOf(name)?.min.y).toBeGreaterThan(-3.5 + 4.2);
  });

  it("reaches from one building to the other", () => {
    expect(boundsOf("sageSheet")?.max.x).toBeCloseTo(267, 1);
    expect(boundsOf("spruceSheet")?.min.x).toBeCloseTo(237.3, 1);
  });

  it("shows blue glass on the low part and amber glass on the high part", () => {
    expect(boundsOf("skyBlueGlass")?.min.x).toBeGreaterThan(253.6);
    expect(boundsOf("amberGlass")?.max.x).toBeLessThan(253.6);
  });

  it("lets people walk under it and blocks them at the legs", () => {
    const isBlocked = (x: number, z: number): boolean => biologySkywalkWalls.some((ring) => isInsideRing(ring, x, z));
    expect(isBlocked(255, -32)).toBe(false);
    expect(isBlocked(242.6, -34)).toBe(true);
  });
});
