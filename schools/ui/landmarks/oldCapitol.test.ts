import { describe, expect, it } from "vitest";
import { Box3, BufferAttribute } from "three";
import type { BufferGeometry } from "three";
import { buildOldCapitol, OLD_CAPITOL_HEIGHTS } from "./oldCapitol";

const boundsOf = (geometry: BufferGeometry | undefined): Box3 =>
  new Box3().setFromBufferAttribute(geometry?.getAttribute("position") as BufferAttribute);

describe("buildOldCapitol", () => {
  const parts = buildOldCapitol();

  it("matches the mapped footprint of the main walls", () => {
    const { min, max } = boundsOf(parts.get("ashlar"));
    expect(max.x - min.x).toBeCloseTo(20, 0);
    expect(max.z - min.z).toBeCloseTo(38.5, 0);
  });

  it("matches the lidar heights of the main ridge, dome and flagpole", () => {
    expect(boundsOf(parts.get("roofMetal")).max.y).toBeCloseTo(OLD_CAPITOL_HEIGHTS.ridge, 0);
    expect(boundsOf(parts.get("ironwork")).max.y).toBeCloseTo(OLD_CAPITOL_HEIGHTS.flagpole, 1);
    expect(boundsOf(parts.get("gold")).min.y).toBeCloseTo(OLD_CAPITOL_HEIGHTS.domeSpring, 1);
  });

  it("contains only finite coordinates", () => {
    for (const geometry of parts.values()) {
      expect((geometry.getAttribute("position").array as Float32Array).every(Number.isFinite)).toBe(true);
    }
  });
});
