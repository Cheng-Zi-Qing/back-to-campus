import { describe, expect, it } from "vitest";
import type { Deck } from "../world/bridges";
import { deckFaults, swallowed } from "./placement";

const flatGround: Parameters<typeof deckFaults>[1] = { groundAt: () => 0, surfaceAt: () => 0, isBlocked: () => false };
const ramp = (from: number, to: number): Deck => ({ kind: "path", width: 2, points: [{ x: 0, y: from, z: 0 }, { x: 10, y: to, z: 0 }] });
const kindsOf = (decks: readonly Deck[], surfaces = flatGround): string[] => deckFaults(decks, surfaces).map(({ kind }) => kind);

describe("placement faults", () => {
  it("finds the end of a ramp that never comes down", () => {
    expect(deckFaults([ramp(0.1, 1.8)], flatGround)).toEqual([{ x: 10, z: 0, kind: "ends in the air", detail: "1.8 m above what comes next" }]);
  });

  it("accepts a ramp that lands, and one that stops at a wall", () => {
    expect(kindsOf([ramp(0.1, 0.1)])).toEqual([]);
    expect(kindsOf([ramp(0.1, 1.8)], { ...flatGround, isBlocked: (x) => x > 10.4 && x < 10.8 })).toEqual([]);
  });

  it("finds ground that rises through a floor", () => {
    expect(kindsOf([ramp(0.1, 0.1)], { ...flatGround, groundAt: (x) => (x > 5 ? 0.6 : 0) })).toEqual(["ground pokes through"]);
  });

  it("finds a tree standing inside a building", () => {
    const wall = [[0, 0], [4, 0], [4, 4], [0, 4]] as const;
    expect(swallowed("tree", [{ x: 2, z: 2 }, { x: 9, z: 2 }], [wall])).toEqual([{ x: 2, z: 2, kind: "stands inside a wall", detail: "tree" }]);
  });
});
