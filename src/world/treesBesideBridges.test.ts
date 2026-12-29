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

  it("ends a floor where it ends, however wide it is", () => {
    const hall: Deck = { ...deck, isFloor: true, width: 34 };
    const beyondTheEnd = { ...tree(0), x: 36 };
    expect(clearOfBridges([beyondTheEnd], [hall], groundAt)).toEqual([beyondTheEnd]);
    expect(clearOfBridges([{ ...beyondTheEnd, x: 32 }], [hall], groundAt)[0]?.crownRadius).toBeCloseTo(1.7, 5);
    expect(clearOfBridges([{ ...tree(20), x: 33 }], [hall], groundAt)[0]?.crownRadius).toBeCloseTo(Math.hypot(3, 3) - 0.3, 5);
    expect(clearOfBridges([{ ...tree(16), x: 29 }], [hall], groundAt)).toEqual([]);
  });

  it("keeps the same distance from a floor whichever way it is laid", () => {
    const across: Deck = { ...deck, isFloor: true, width: 60, points: [{ x: 0, y: 5, z: -17 }, { x: 0, y: 5, z: 17 }] };
    const hall: Deck = { ...deck, isFloor: true, width: 34 };
    const spot = fc.record({ x: fc.integer({ min: -45, max: 45 }), z: fc.integer({ min: -30, max: 30 }) });
    fc.assert(fc.property(spot, ({ x, z }) => {
      const [one, other] = [hall, across].map((floor) => clearOfBridges([{ ...tree(z), x }], [floor], groundAt)[0]?.crownRadius ?? 0);
      return Math.abs((one ?? 0) - (other ?? 0)) < 1e-9;
    }));
  });

  it("never leaves leaves over a bridge", () => {
    const anyTree = fc.record({ x: fc.integer({ min: -40, max: 40 }), z: fc.integer({ min: -12, max: 12 }), height: fc.integer({ min: 3, max: 25 }), crownRadius: fc.integer({ min: 1, max: 9 }) });
    fc.assert(fc.property(fc.array(anyTree), (trees) => leavesOverBridges(clearOfBridges(trees, [deck], groundAt), [deck], groundAt).length === 0));
  });

  it("gives a tree the same room among many bridges as beside the tightest of them", () => {
    const anyBridge = fc.record({ x: fc.integer({ min: -80, max: 80 }), z: fc.integer({ min: -80, max: 80 }) }).map(({ x, z }): Deck => ({ kind: "path", width: 3, points: [{ x, y: 5, z }, { x: x + 25, y: 5, z: z + 10 }] }));
    const anyTree = fc.record({ x: fc.integer({ min: -90, max: 110 }), z: fc.integer({ min: -90, max: 95 }), crownRadius: fc.integer({ min: 1, max: 12 }) }).map((spot) => ({ ...spot, height: 12, crownBase: 1 }));
    const radiusBeside = (one: ReturnType<typeof tree>, bridges: readonly Deck[]): number => clearOfBridges([one], bridges, groundAt)[0]?.crownRadius ?? 0;
    fc.assert(fc.property(fc.array(anyBridge, { minLength: 1, maxLength: 8 }), fc.array(anyTree, { minLength: 1, maxLength: 8 }), (bridges, trees) => {
      const alone = trees.map((one) => ({ ...one, crownRadius: Math.min(...bridges.map((bridge) => radiusBeside(one, [bridge]))) })).filter(({ crownRadius }) => crownRadius > 0);
      expect(clearOfBridges(trees, bridges, groundAt)).toEqual(alone);
    }));
  });
});
