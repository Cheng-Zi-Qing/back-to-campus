import { describe, expect, it } from "vitest";
import { deckOf, outlineEdges, wallPieces } from "./blockWalls";
import type { Block, WallPiece } from "./blockWalls";

const box = (name: string, [west, east]: readonly [number, number], [base, top]: readonly [number, number], parapet = 0.5): Block =>
  ({ name, outline: [{ x: west, z: 0 }, { x: east, z: 0 }, { x: east, z: 8 }, { x: west, z: 8 }], base, top, parapet });
const areaOf = ({ from, to, bottom, top }: WallPiece): number => Math.hypot(to.x - from.x, to.z - from.z) * (top - bottom);
const areaAt = (pieces: readonly WallPiece[], x: number): number => pieces.filter(({ from, to }) => from.x === x && to.x === x).reduce((sum, piece) => sum + areaOf(piece), 0);

describe("walls round a group of blocks", () => {
  it("gives a block alone its whole outline, facing out", () => {
    const pieces = wallPieces([box("alone", [0, 10], [0, 6])]);
    expect(pieces).toHaveLength(4);
    expect(pieces.reduce((sum, piece) => sum + areaOf(piece), 0)).toBeCloseTo(36 * 6);
    expect(pieces.every(({ isCrown }) => isCrown)).toBe(true);
  });

  it("draws no wall between two blocks of one height and joins their straight fronts", () => {
    const pieces = wallPieces([box("west", [0, 10], [0, 6]), box("east", [10, 16], [0, 6])]);
    expect(areaAt(pieces, 10)).toBe(0);
    expect(pieces.filter(({ from, to }) => from.z === 0 && to.z === 0).map(({ from, to }) => to.x - from.x)).toEqual([16]);
  });

  it("starts the wall over a lower neighbour at its deck, not at the top of its parapet", () => {
    const low = box("low", [10, 16], [0, 4]);
    const over = wallPieces([box("high", [0, 10], [0, 9]), low]).filter(({ from, to, block }) => block.name === "high" && from.x === 10 && to.x === 10);
    expect(over.map(({ bottom, top }) => [bottom, top])).toEqual([[deckOf(low), 9]]);
  });

  it("leaves the wall under a neighbour that hangs in the air", () => {
    const under = wallPieces([box("tower", [0, 10], [0, 9]), box("bridge", [10, 16], [4, 7], 0)]).filter(({ from, to, block }) => block.name === "tower" && from.x === 10 && to.x === 10);
    expect(under.map(({ bottom, top }) => [bottom, top])).toEqual([[0, 4], [7, 9]]);
  });

  it("closes an outline with the edge back to its first corner", () => {
    const edges = outlineEdges(box("any", [0, 1], [0, 1]).outline);
    expect(edges.at(-1)?.[1]).toEqual(edges[0]?.[0]);
  });
});
