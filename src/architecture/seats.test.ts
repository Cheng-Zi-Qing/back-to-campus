import { describe, expect, it } from "vitest";
import { seatsIn } from "./grandstand";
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

  it("look towards the field", () => {
    expect(seats.every(({ heading }) => Math.abs(Math.sin(heading) - 1) < 1e-6)).toBe(true);
  });
});
