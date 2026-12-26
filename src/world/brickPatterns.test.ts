import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isSlabAt, patternColorAt, planBrickPatterns, trimmedAtBricks } from "./brickPatterns";
import type { BrickPatterns } from "./brickPatterns";
import type { Ring } from "./rings";

const square = (half: number): Ring => [[-half, -half], [half, -half], [half, half], [-half, half]];
const WEAVE = { origin: [0, 0], degrees: 45, side: 2, rows: [["gray", "tan"], ["red", "red"]] } as const;
const COLORS = { gray: "#808080", tan: "#c0a080", red: "#a05050", pale: "#f0f0f0" };
const patternsOf = (areas: BrickPatterns["areas"]): BrickPatterns => ({ colors: COLORS, areas });
const colorAt = (patterns: BrickPatterns, spot: readonly [number, number]): string | undefined => patternColorAt(planBrickPatterns(patterns), spot);

describe("brick patterns", () => {
  it("lays the last layer on top and nothing outside", () => {
    const patterns = patternsOf([{ layers: [{ ring: square(10), color: "red" }, { ring: square(2), color: "pale" }] }]);
    expect(colorAt(patterns, [0, 0])).toBe(COLORS.pale);
    expect(colorAt(patterns, [5, 5])).toBe(COLORS.red);
    expect(colorAt(patterns, [11, 0])).toBeUndefined();
  });

  it("weaves strips of squares along the given direction", () => {
    const patterns = patternsOf([{ layers: [{ ring: square(10), weave: WEAVE }] }]);
    const step = Math.SQRT2;
    expect(colorAt(patterns, [0, 0])).toBe(COLORS.gray);
    expect(colorAt(patterns, [step, step])).toBe(COLORS.tan);
    expect(colorAt(patterns, [2 * step, 2 * step])).toBe(COLORS.gray);
    expect(colorAt(patterns, [-step, step])).toBe(COLORS.red);
  });

  it("draws a seam between two strips", () => {
    const patterns = patternsOf([{ layers: [{ ring: square(10), weave: { ...WEAVE, seam: { color: "pale", width: 0.4 } } }] }]);
    expect(colorAt(patterns, [-Math.SQRT1_2, Math.SQRT1_2])).toBe(COLORS.pale);
    expect(colorAt(patterns, [0, 0])).toBe(COLORS.gray);
  });

  it("repeats one drawing at every copy", () => {
    const patterns = patternsOf([{ copies: [[0, 0], [30, 5]], layers: [{ ring: square(2), color: "tan" }] }]);
    expect(colorAt(patterns, [0, 0])).toBe(COLORS.tan);
    expect(colorAt(patterns, [30, 5])).toBe(COLORS.tan);
    expect(colorAt(patterns, [15, 2])).toBeUndefined();
  });

  it("tells colored slabs from bricks, also where bricks lie on top of them", () => {
    const plan = planBrickPatterns(patternsOf([{ layers: [{ ring: square(10), color: "gray", finish: "slabs" }, { ring: square(2), color: "red" }] }]));
    expect(isSlabAt(plan, [5, 5])).toBe(true);
    expect(isSlabAt(plan, [0, 0])).toBe(false);
    expect(isSlabAt(plan, [30, 0])).toBe(false);
  });

  it("plans nothing for a school without patterns", () => {
    expect(planBrickPatterns(undefined).bytes).toHaveLength(4);
  });
});

describe("paint and joints on patterned bricks", () => {
  const patterns = patternsOf([{ layers: [{ ring: square(5), color: "red" }] }]);

  it("stops a line at the bricks and goes on behind them", () => {
    const runs = trimmedAtBricks(patterns)([[-20, 0], [20, 0]]);
    expect(runs).toHaveLength(2);
    expect(runs[0]?.at(-1)?.[0]).toBeCloseTo(-5, 0);
    expect(runs[1]?.[0]?.[0]).toBeCloseTo(5, 0);
  });

  it("leaves a line elsewhere as it was", () => {
    const line: Ring = [[-20, 9], [20, 9]];
    expect(trimmedAtBricks(patterns)(line)).toEqual([line]);
    expect(trimmedAtBricks(undefined)(line)).toEqual([line]);
  });

  it("never keeps a point inside the bricks", () => {
    const place = fc.tuple(fc.integer({ min: -30, max: 30 }), fc.integer({ min: -30, max: 30 }));
    fc.assert(fc.property(place, place, (from, to) => {
      const kept = trimmedAtBricks(patterns)([from, to]).flat();
      return kept.every(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) >= 4.99);
    }));
  });
});
