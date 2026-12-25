import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { heightOnDeck } from "./bridges";
import type { Deck } from "./bridges";
import { deckSurface } from "./deckSurface";

const spot = fc.record({ x: fc.integer({ min: -60, max: 60 }), y: fc.integer({ min: 0, max: 20 }), z: fc.integer({ min: -60, max: 60 }) });
const deck = fc.record({ points: fc.array(spot, { minLength: 1, maxLength: 7 }), width: fc.integer({ min: 1, max: 14 }) }).map((shape): Deck => ({ ...shape, kind: "path" }));

describe("the surface of a deck", () => {
  it("is as high as the deck everywhere, near it and far from it", () => {
    fc.assert(fc.property(deck, fc.integer({ min: -90, max: 90 }), fc.integer({ min: -90, max: 90 }), (bridge, x, z) => {
      expect(deckSurface(bridge)(x, z)).toBe(heightOnDeck(bridge, x, z));
    }), { numRuns: 1000 });
  });

  it("does not look at the points of a deck that is far away", () => {
    let looks = 0;
    const points = [{ x: 0, y: 3, z: 0 }, { x: 10, y: 3, z: 0 }].map((point) => ({ ...point, get y() { looks++; return 3; } }));
    const heightAt = deckSurface({ points, width: 4, kind: "path" });
    looks = 0;
    expect(heightAt(500, 500)).toBeNull();
    expect(looks).toBe(0);
  });
});
