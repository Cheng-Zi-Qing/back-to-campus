import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";

const BRIDGE: Deck = { kind: "path", width: 20, points: [{ x: 0, y: 3, z: 0 }, { x: 10, y: 3, z: 0 }] };
const FLOOR: Deck = { ...BRIDGE, isFloor: true };

describe("a floor of a building", () => {
  it("ends square at its walls, where a bridge ends round", () => {
    expect(heightOnDeck(BRIDGE, 15, 0)).toBe(3);
    expect(heightOnDeck(FLOOR, 15, 0)).toBeNull();
    expect(heightOnDeck(FLOOR, -0.1, 4)).toBeNull();
  });

  it("carries one everywhere between its walls and nowhere else", () => {
    fc.assert(fc.property(fc.double({ min: -30, max: 40, noNaN: true }), fc.double({ min: -30, max: 30, noNaN: true }), (x, z) => {
      const isInside = x >= 0 && x <= 10 && Math.abs(z) < 10;
      expect(heightOnDeck(FLOOR, x, z)).toBe(isInside ? 3 : null);
    }));
  });

  it("rises evenly when it slopes", () => {
    expect(heightOnDeck({ ...FLOOR, points: [{ x: 0, y: 0, z: 0 }, { x: 10, y: 5, z: 0 }] }, 4, 6)).toBeCloseTo(2);
  });
});
