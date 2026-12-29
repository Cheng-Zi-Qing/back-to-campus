import { describe, expect, it } from "vitest";
import { rakeHeight } from "./grandstand";
import type { SeatingBlock } from "./grandstand";
import { aisleWalk, openingWalk } from "./grandstandWalk";

const RAKE = [{ share: 0, y: 0 }, { share: 0.5, y: 8 }, { share: 1, y: 20 }] as const;
const OPENING = { along: 0.5, wide: 3.6, depth: [0.5, 0.58], floor: 7.8 } as const;
const BLOCK: SeatingBlock = {
  front: [{ x: 0, z: 0 }, { x: 0, z: 100 }], back: [{ x: 50, z: 0 }, { x: 50, z: 100 }], profile: RAKE, foot: { front: -1, sides: -1 }, walls: [false, false], openings: [OPENING],
};
const railsNear = (rails: ReturnType<typeof openingWalk>["rails"], x: number, z: number): number =>
  rails.filter(({ ring }) => ring.some(([atX, atZ]) => Math.hypot(atX - x, atZ - z) < 0.5)).length;

describe("ways over a stand", () => {
  it("follows the bends of the rake along an aisle", () => {
    const { decks } = aisleWalk(BLOCK, { along: 0.3, depth: [0, 1] });
    expect(decks[0]?.points).toEqual([{ x: 0, y: 0, z: 30 }, { x: 25, y: 8, z: 30 }, { x: 50, y: 20, z: 30 }]);
  });

  it("is a floor with square ends, held by the seats on both sides", () => {
    const { decks, rails } = aisleWalk(BLOCK, { along: 0.3, depth: [0, 1] });
    expect(decks.every(({ isFloor }) => isFloor)).toBe(true);
    expect(railsNear(rails, 25, 30.7)).toBeGreaterThan(0);
    expect(railsNear(rails, 25, 29.3)).toBeGreaterThan(0);
    expect(railsNear(rails, 25, 30)).toBe(0);
  });

  it("joins the opening to the aisle below, to a row across and to the aisle above beside it", () => {
    const { decks } = openingWalk(BLOCK, { opening: OPENING, aboveBy: -2.3 });
    const ends = decks.map(({ points }) => [points[0], points.at(-1)] as const);
    const meets = (one: number, other: number): boolean => (ends[one] ?? []).some((a) => (ends[other] ?? []).some((b) => a !== undefined && b !== undefined && Math.hypot(a.x - b.x, a.z - b.z) < 1.6 && Math.abs(a.y - b.y) < 0.35));
    expect([meets(0, 1), meets(0, 2), meets(2, 3)]).toEqual([true, true, true]);
    const top = decks[3]?.points.at(-1);
    expect([top?.x, top?.y]).toEqual([50, rakeHeight(RAKE, 1)]);
    expect(top?.z).toBeCloseTo(47.7);
  });

  it("leads the aisle below up to the row across without a step", () => {
    const [, below, across] = openingWalk(BLOCK, { opening: OPENING, aboveBy: -2.3 }).decks;
    const edge = (across?.points[0]?.x ?? 0) - (across?.width ?? 0) / 2;
    const [before, after] = [below?.points.findLast(({ x }) => x <= edge + 0.01), below?.points.find(({ x }) => x >= edge - 0.01)];
    expect(before?.y).toBeCloseTo(across?.points[0]?.y ?? 0);
    expect(after?.y).toBeCloseTo(across?.points[0]?.y ?? 0);
  });

  it("climbs steps inside an opening whose floor lies below the first row before it", () => {
    const sunken = { ...OPENING, floor: 7 };
    const [mouth] = openingWalk({ ...BLOCK, openings: [sunken] }, { opening: sunken, aboveBy: -2.3 }).decks;
    expect(mouth?.points.slice(0, 2).map(({ y }) => y)).toEqual([7, 7]);
    expect(Math.abs((mouth?.points.at(-1)?.y ?? 0) - 8)).toBeLessThan(0.4);
  });

  it("leaves the row across free between the two aisles", () => {
    const { rails } = openingWalk(BLOCK, { opening: OPENING, aboveBy: -2.3 });
    for (const z of [50, 49.2, 48.4, 47.7]) expect([z, railsNear(rails.filter(({ ring }) => ring.some(([x]) => x < 24.4 && x > 24.2)), 24.4, z)]).toEqual([z, 0]);
  });
});
