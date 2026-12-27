import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isInsideRing } from "../world/rings";
import { shellWalls } from "./shellWalls";

const BOX = [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 10 }, { x: 0, z: 10 }] as const;

describe("walls of a shell", () => {
  it("closes the outline with thin walls and leaves the inside free", () => {
    const walls = shellWalls({ path: BOX, isClosed: true });
    const isWall = (x: number, z: number): boolean => walls.some((ring) => isInsideRing(ring, x, z));
    expect([isWall(10, 0.1), isWall(19.9, 5), isWall(10, 9.9), isWall(0.1, 5)]).toEqual([true, true, true, true]);
    expect(isWall(10, 5)).toBe(false);
  });

  it("leaves the last side out of an open path", () => {
    const walls = shellWalls({ path: BOX, isClosed: false });
    expect(walls.some((ring) => isInsideRing(ring, 0.1, 5))).toBe(false);
  });

  it("is open at every door and closed just beside it", () => {
    fc.assert(fc.property(fc.double({ min: 3, max: 17, noNaN: true }), fc.double({ min: 0.5, max: 2, noNaN: true }), (x, half) => {
      const walls = shellWalls({ path: BOX, isClosed: true, doors: [{ x, z: 0, half }] });
      const isWall = (spot: number): boolean => walls.some((ring) => isInsideRing(ring, spot, 0.1));
      expect([isWall(x), isWall(x - half + 0.05), isWall(x + half - 0.05)]).toEqual([false, false, false]);
      expect([isWall(x - half - 0.05), isWall(x + half + 0.05)]).toEqual([true, true]);
    }));
  });
});
