import { describe, expect, it } from "vitest";
import { aislesThrough, groundThroughStand, seatsIn } from "./grandstand";
import type { SeatingBlock } from "./grandstand";

const BLOCK: SeatingBlock = {
  front: [{ x: 0, z: 0 }, { x: 0, z: 40 }], back: [{ x: 16, z: 0 }, { x: 16, z: 40 }],
  profile: [{ share: 0, y: 1 }, { share: 1, y: 9 }], foot: { front: -1, sides: -1 }, walls: [true, true], aisles: () => [0.5],
};

describe("the seats of a grandstand", () => {
  const seats = seatsIn(BLOCK);

  it("fill every row and stay inside the stand", () => {
    expect(new Set(seats.map(({ y }) => y.toFixed(2))).size).toBe(20);
    expect(seats.every(({ x, z }) => x > 0 && x < 16 && z > 0 && z < 40)).toBe(true);
    expect(seats.length).toBeGreaterThan(20 * 60);
  });

  it("belong to the section between two aisles, the same one from the front row to the last", () => {
    expect(seats.every(({ z, section }) => section === (z < 20 ? 0 : 1))).toBe(true);
  });

  it("leave the aisles and the ways in free", () => {
    expect(seats.some(({ z }) => Math.abs(z - 20) < 0.6)).toBe(false);
    const open = seatsIn({ ...BLOCK, openings: [{ along: 0.25, wide: 4, depth: [0.4, 0.6], floor: 3 }] });
    expect(open.some(({ x, z }) => x > 6.5 && x < 9.5 && Math.abs(z - 10) < 1.9)).toBe(false);
    expect(new Set(open.map(({ section }) => section)).size).toBe(2);
  });

  it("never share a place, whatever order the aisles are named in", () => {
    const places = seatsIn({ ...BLOCK, aisles: () => [0.75, 0.5, 0.25] }).map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(1)}`);
    expect(new Set(places).size).toBe(places.length);
  });

  it("look towards the field", () => {
    expect(seats.every(({ heading }) => Math.abs(Math.sin(heading) - 1) < 1e-6)).toBe(true);
  });
});

describe("aisles of a wedge", () => {
  const wedge: SeatingBlock = { front: [{ x: 0, z: 0 }, { x: 14, z: 0 }], back: [{ x: -16, z: 13 }, { x: 14, z: 13 }], profile: [{ share: 0, y: 0 }, { share: 1, y: 5 }], foot: { front: -1, sides: -1 }, walls: [false, false] };
  const sectionsByRow = (block: SeatingBlock): number[] => {
    const seats = seatsIn(block);
    return [...new Set(seats.map(({ y }) => y))].map((level) => new Set(seats.filter(({ y }) => y === level).map(({ section }) => section)).size);
  };

  it("run from the first row to the last without a break", () => {
    expect(new Set(sectionsByRow(wedge)).size).toBe(1);
  });

  it("can be placed square to the rows, and keep the numbers of the sections beside them", () => {
    const block = { ...wedge, aisles: aislesThrough(wedge, [{ x: -6, z: 13 }, { x: 5, z: 0 }]) };
    const seats = seatsIn(block);
    expect(seats.filter(({ x }) => Math.abs(x - 5) < 0.6 || Math.abs(x + 6) < 0.6)).toEqual([]);
    expect(new Set(seats.filter(({ x }) => x > 5).map(({ section }) => section))).toEqual(new Set([2]));
  });
});

describe("ground under a stand", () => {
  const block: SeatingBlock = { front: [{ x: 0, z: 0 }, { x: 20, z: 0 }], back: [{ x: 0, z: 10 }, { x: 20, z: 10 }], profile: [{ share: 0, y: 0 }, { share: 1, y: 5 }], foot: { front: -1, sides: -1 }, walls: [false, false], openings: [{ along: 0.5, wide: 4, depth: [0, 0.5], floor: -1 }] };

  it("is a fault where it comes up through the steps or the floor of a way in", () => {
    expect(groundThroughStand(block, () => -1.2)).toEqual([]);
    expect(groundThroughStand(block, () => -0.5).every(({ x }) => Math.abs(x - 10) < 2)).toBe(true);
    expect(groundThroughStand(block, () => -0.5).length).toBeGreaterThan(0);
    expect(groundThroughStand(block, () => 9).length).toBeGreaterThan(200);
  });
});
