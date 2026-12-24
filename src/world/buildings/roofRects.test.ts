import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { isInsideRing } from "../rings";
import { coverWithRects } from "./roofRects";
import type { RoofRect } from "./roofRects";

const holds = ({ x, z, alongX, alongZ, length, width }: RoofRect, spotX: number, spotZ: number): boolean => {
  const [dx, dz] = [spotX - x, spotZ - z];
  return Math.abs(dx * alongX + dz * alongZ) <= length / 2 + 0.3 && Math.abs(dz * alongX - dx * alongZ) <= width / 2 + 0.3;
};
const turnedBy = (ring: Building["ring"], angle: number): Building["ring"] =>
  ring.map(([x, z]) => [x * Math.cos(angle) - z * Math.sin(angle) + 40, x * Math.sin(angle) + z * Math.cos(angle) - 25]);

describe("roof rectangles", () => {
  it("covers a plain house with one rectangle whatever way it faces", () => {
    for (const angle of [0, 0.4, 1.2]) {
      const rects = coverWithRects(turnedBy([[0, 0], [12, 0], [12, 8], [0, 8]], angle));
      expect(rects).toHaveLength(1);
      expect(rects[0]?.length).toBeCloseTo(12, 0);
      expect(rects[0]?.width).toBeCloseTo(8, 0);
    }
  });

  it("covers an L shaped house with a main roof and a wing", () => {
    const ring: Building["ring"] = turnedBy([[0, 0], [14, 0], [14, 7], [7, 7], [7, 13], [0, 13]], 0.7);
    const rects = coverWithRects(ring);
    expect(rects).toHaveLength(2);
    const inside = Array.from({ length: 900 }, (_, index) => [30 + (index % 30), -30 + Math.floor(index / 30)] as const).filter(([x, z]) => isInsideRing(ring, x, z));
    expect(inside.length).toBeGreaterThan(80);
    expect(inside.filter(([x, z]) => !rects.some((rect) => holds(rect, x, z)))).toEqual([]);
  });
});
