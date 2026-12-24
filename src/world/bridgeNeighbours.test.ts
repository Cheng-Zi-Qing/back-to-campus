import { describe, expect, it } from "vitest";
import { joinNeighbours } from "./bridgeNeighbours";
import type { Deck } from "./bridges";

const along = (z: number, y = 0): Deck["points"] => [0, 20, 40, 60].map((x) => ({ x, y, z }));
const road: Deck = { kind: "road", width: 14, points: along(0) };
const walk = (z: number, y = 0): Deck => ({ kind: "path", width: 2, points: along(z, y) });

describe("decks side by side", () => {
  it("fills the slot between a road and its sidewalk", () => {
    const [, sidewalk] = joinNeighbours([road, walk(9)]);
    expect(sidewalk).toMatchObject({ width: 3, edges: { left: "none", right: "railing" } });
    expect(sidewalk?.points[1]).toMatchObject({ x: 20, z: 8.5, y: 0.15 });
  });

  it("puts the barrier of the road where the sidewalk begins", () => {
    expect(joinNeighbours([road, walk(9)])[0]?.edges).toEqual({ left: "railing", right: "barrier" });
    expect(joinNeighbours([road, walk(-9)])[0]?.edges).toEqual({ left: "barrier", right: "railing" });
  });

  it("knows the side of a sidewalk that was drawn the other way round", () => {
    const backwards = { ...walk(9), points: along(9).toReversed() };
    expect(joinNeighbours([road, backwards])[1]?.edges).toEqual({ left: "railing", right: "none" });
  });

  it("closes the slot between the two halves of a divided road", () => {
    const [north, south] = joinNeighbours([road, { ...road, points: along(15) }]);
    expect([north?.width, north?.points[0]?.z, south?.width, south?.points[0]?.z]).toEqual([14.5, 0.25, 14.5, 14.75]);
  });

  it("leaves a footbridge alone that is far off, crossing or on another level", () => {
    const crossing: Deck = { kind: "path", width: 2, points: [{ x: 30, y: 0, z: -40 }, { x: 30, y: 0, z: 40 }] };
    for (const other of [walk(14), walk(9, 5), crossing]) expect(joinNeighbours([road, other])).toEqual([road, other]);
  });
});
