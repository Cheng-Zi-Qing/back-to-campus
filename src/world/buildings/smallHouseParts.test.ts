import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Building } from "../mapPackage";
import { planChimney } from "./chimneys";
import { splitAtLine } from "./lowerWall";
import { pierSpots } from "./pieredPorch";

const house: Pick<Building, "id" | "type" | "look"> = { id: 5, type: "house", look: null };
const roof = { rect: { x: 0, z: 0, alongX: 1, alongZ: 0, length: 12, width: 8 }, eaves: 6, rise: 3, isHipped: false };

describe("chimneys", () => {
  it("stand on most old houses, inside the roof and above the ridge", () => {
    const planned = Array.from({ length: 200 }, (_, id) => planChimney({ ...house, id }, roof)).filter((chimney) => chimney !== null);
    expect(planned.length).toBeGreaterThan(100);
    expect(planned.length).toBeLessThan(190);
    for (const { left, right, back, front, bottom, top } of planned) {
      expect(Math.max(Math.abs(left), Math.abs(right))).toBeLessThan(6);
      expect(Math.max(Math.abs(back), Math.abs(front))).toBeLessThan(4);
      expect(bottom).toBeGreaterThan(6);
      expect(bottom).toBeLessThan(9 - Math.max(Math.abs(back), Math.abs(front)) * 0.75);
      expect(top).toBeGreaterThan(9.5);
    }
  });

  it("are not invented where a photograph describes the building, nor put on large buildings", () => {
    for (let id = 0; id < 50; id++) {
      expect(planChimney({ id, type: "house", look: { wall: "siding", tint: "#dddddd", windows: "sash" } }, roof)).toBeNull();
      expect(planChimney({ id, type: "campus", look: null }, roof)).toBeNull();
    }
  });
});

describe("a wall of two bricks", () => {
  it("keeps the whole wall and changes brick exactly at the line", async () => {
    const height = fc.double({ min: 0, max: 20, noNaN: true });
    await fc.assert(fc.property(height, height, height, (from, to, line) => {
      const rect = { left: 0, right: 5, bottom: Math.min(from, to), top: Math.max(from, to) };
      const parts = splitAtLine(rect, line);
      expect(parts.reduce((sum, part) => sum + part.top - part.bottom, 0)).toBeCloseTo(rect.top - rect.bottom, 9);
      for (const { bottom, top, isLower } of parts) expect(isLower ? top <= line : bottom >= line).toBe(true);
    }));
  });
});

describe("a porch on stone piers", () => {
  it("has a pier at both corners and on either side of the steps", () => {
    const spots = pierSpots({ left: 0, right: 10 }, 5);
    expect(spots).toHaveLength(4);
    expect(spots[0]?.left).toBe(0);
    expect(spots[3]?.right).toBe(10);
    expect(spots[1]?.right).toBeLessThanOrEqual(4);
    expect(spots[2]?.left).toBeGreaterThanOrEqual(6);
  });

  it("drops the inner piers when the door is too close to a corner", () => {
    expect(pierSpots({ left: 0, right: 10 }, 1.5)).toHaveLength(3);
  });
});
