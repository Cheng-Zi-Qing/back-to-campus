import { describe, expect, it } from "vitest";
import { planCornice } from "./cornice";

const wall = { left: 0, right: 20, top: 12, friezeMeters: 1 };

describe("the cornice of an old hall", () => {
  it("is a plain band where the sloping eaves already overhang", () => {
    expect(planCornice({ ...wall, isFlat: false })).toEqual([expect.objectContaining({ bottom: 11, top: 12 })]);
  });

  it("adds a shelf that juts out past the band under a flat roof", () => {
    const [band, shelf] = planCornice({ ...wall, isFlat: true });
    expect(shelf?.bottom).toBe(band?.top);
    expect(shelf?.front).toBeGreaterThan(band?.front ?? Infinity);
  });
});
