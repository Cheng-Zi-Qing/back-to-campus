import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { deckFrame } from "./bridgeFrame";
import { guardsOf } from "./bridgeGuards";
import type { Deck } from "./bridges";

const bridge: Deck = { kind: "path", width: 3, points: [{ x: -30, y: 5, z: 0 }, { x: 30, y: 5, z: 0 }] };
const joiningAt = (x: number, y = 5): Deck => ({ kind: "path", width: 2.6, points: [{ x, y, z: 0 }, { x, y, z: 25 }] });
const steelNear = (deck: Deck, others: readonly Deck[], [x, z]: readonly [number, number]): number =>
  guardsOf(deck, deckFrame(deck), others).steel.filter((quad) => {
    const [xs, zs] = [quad.map((spot) => spot[0]), quad.map((spot) => spot[2])];
    return Math.min(...xs) <= x && Math.max(...xs) >= x && Math.min(...zs) - 0.1 <= z && Math.max(...zs) + 0.1 >= z;
  }).length;

describe("railings where two bridges meet", () => {
  it("opens the side where another bridge comes in, and keeps the other side", () => {
    expect(steelNear(bridge, [], [0, 1.42])).toBeGreaterThan(0);
    expect(steelNear(bridge, [joiningAt(0)], [0, 1.42])).toBe(0);
    expect(steelNear(bridge, [joiningAt(0)], [0, -1.42])).toBeGreaterThan(0);
  });

  it("keeps the railing over a bridge on another level", () => {
    expect(steelNear(bridge, [joiningAt(0, 0)], [0, 1.42])).toBeGreaterThan(0);
  });

  it("never leaves a railing across the way in, wherever it is", () => {
    fc.assert(fc.property(fc.integer({ min: -25, max: 25 }), (x) => steelNear(bridge, [joiningAt(x)], [x, 1.42]) === 0));
  });

  it("ends the railing of the bridge that comes in at the edge of the other", () => {
    expect(steelNear(joiningAt(0), [bridge], [1.22, 0.5])).toBe(0);
  });
});
