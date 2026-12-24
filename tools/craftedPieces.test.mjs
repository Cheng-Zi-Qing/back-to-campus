import { expect, it } from "vitest";
import { piecesOf } from "./craftedPieces.mjs";

const wall = { isBufferGeometry: true };
const door = { isBufferGeometry: true };

it("sees every part of a building that comes in several pieces, even in the same material", () => {
  const pieces = piecesOf([{ name: "hall", parts: [new Map([["brick", wall]]), new Map([["brick", door]])] }]);
  expect(pieces.map(({ geometry }) => geometry)).toEqual([wall, door]);
  expect(new Set(pieces.map(({ name }) => name)).size).toBe(2);
});

it("reads a building made in one piece and leaves out what is not a shape", () => {
  expect(piecesOf([{ name: "shed", parts: new Map([["brick", wall], ["lamps", 3]]) }, { name: "skipped" }])).toEqual([{ name: "brick#shed#0", geometry: wall }]);
});
