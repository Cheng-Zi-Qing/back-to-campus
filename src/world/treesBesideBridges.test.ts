import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Deck } from "./bridges";
import { clearOfBridges, leavesOverBridges } from "./treesBesideBridges";

const deck: Deck = { kind: "path", width: 3, points: [{ x: -30, y: 5, z: 0 }, { x: 30, y: 5, z: 0 }] };
const groundAt = (): number => 0;
const tree = (z: number, crownRadius = 4, crownBase = 1) => ({ x: 0, z, height: 12, crownRadius, crownBase });

describe("trees beside a bridge", () => {
  it("draws the crown in to the edge of the bridge", () => {
    const [kept] = clearOfBridges([tree(5)], [deck], groundAt);
    expect(kept?.crownRadius).toBeCloseTo(3.2, 1);
  });

  it("plants none on the bridge itself", () => {
    expect(clearOfBridges([tree(1)], [deck], groundAt)).toEqual([]);
  });

  it("leaves alone what is far away, below the floor or high above the heads", () => {
    const fine = [tree(9), { ...tree(5), height: 4 }, tree(5, 4, 9)];
    expect(clearOfBridges(fine, [deck], groundAt)).toEqual(fine);
  });

  it("lets plants grow out of a floor that lies on the ground, such as the soil of a bed", () => {
    const soil: Deck = { ...deck, isFloor: true, points: deck.points.map((point) => ({ ...point, y: 0.4 })) };
    expect(clearOfBridges([tree(0)], [soil], groundAt)).toEqual([tree(0)]);
    expect(clearOfBridges([tree(0)], [{ ...soil, points: deck.points }], groundAt)).toEqual([]);
  });

  it("never leaves leaves over a bridge", () => {
    const anyTree = fc.record({ x: fc.integer({ min: -40, max: 40 }), z: fc.integer({ min: -12, max: 12 }), height: fc.integer({ min: 3, max: 25 }), crownRadius: fc.integer({ min: 1, max: 9 }) });
    fc.assert(fc.property(fc.array(anyTree), (trees) => leavesOverBridges(clearOfBridges(trees, [deck], groundAt), [deck], groundAt).length === 0));
  });
});
