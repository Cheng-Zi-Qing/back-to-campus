import { describe, expect, it } from "vitest";
import { wallPieces } from "./blockWalls";
import type { Block } from "./blockWalls";
import { placedOn } from "./placedOpenings";

const house: Block = { name: "house", outline: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 6 }, { x: 0, z: 6 }], base: 0, top: 9 };
const pieces = wallPieces([house]);
const southWindow = { from: { x: 7, z: 6 }, to: { x: 5, z: 6 }, row: [1, 3] } as const;
const holders = (opening: Parameters<typeof placedOn>[1]) => pieces.flatMap((piece) => placedOn(piece, opening));

describe("an opening given by two points on a wall", () => {
  it("lands on the one wall it lies in, measured from the end of that wall", () => {
    expect(holders(southWindow)).toEqual([{ opening: southWindow, left: 5, right: 7 }]);
  });

  it("does not care which of its two ends comes first", () => {
    const turned = { ...southWindow, from: southWindow.to, to: southWindow.from };
    expect(holders(turned).map(({ left, right }) => [left, right])).toEqual([[5, 7]]);
  });

  it("lands nowhere when it leaves the wall sideways, upwards or in depth", () => {
    expect(holders({ ...southWindow, from: { x: 11, z: 6 } })).toEqual([]);
    expect(holders({ ...southWindow, row: [8, 10] })).toEqual([]);
    expect(holders({ ...southWindow, from: { x: 7, z: 5.9 }, to: { x: 5, z: 5.9 } })).toEqual([]);
  });
});
