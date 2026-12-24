import { describe, expect, it } from "vitest";
import { pickViews, viewOf } from "./patrolViews.mjs";

const box = (id, x, z, half, extra = {}) => ({ id, name: `Hall ${id}`, type: "campus", ground: 0, roof: 12, street: [x, z + 60], ring: [[x - half, z - half], [x + half, z - half], [x + half, z + half], [x - half, z + half]], ...extra });

describe("patrol views", () => {
  it("stands on the street side and looks at the building", () => {
    const hall = box(1, 0, 0, 10);
    const [x, z, heading] = viewOf(hall, [hall]).split(",").map(Number);
    expect(z).toBeGreaterThan(20);
    expect(Math.abs(x)).toBeLessThan(1);
    expect(-Math.cos(heading)).toBeCloseTo(-1, 2);
  });

  it("moves aside when another building blocks the street side", () => {
    const [hall, blocker] = [box(1, 0, 0, 10), box(2, 0, 24, 8)];
    const [x, z] = viewOf(hall, [hall, blocker]).split(",").map(Number);
    expect(Math.abs(x) > 8 || z < 16).toBe(true);
  });

  it("repeats the same tour for the same seed and changes it for another", () => {
    const halls = Array.from({ length: 30 }, (_, index) => box(index, index * 200, 0, 10));
    const tour = (seed) => pickViews(halls, { seed, count: 10 }).map(({ name }) => name);
    expect(tour(1)).toEqual(tour(1));
    expect(tour(1)).not.toEqual(tour(2));
  });
});
