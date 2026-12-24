import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { breezeAt, veerAt } from "./breeze";

const seconds = fc.double({ min: 0, max: 36_000, noNaN: true });

describe("the breeze that grass, leaves and sound share", () => {
  it("stays between a lull and a full gust", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(breezeAt(at)).toBeGreaterThanOrEqual(0);
      expect(breezeAt(at)).toBeLessThanOrEqual(1);
    }));
  });

  it("swells slowly, never in a jolt", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (at) => {
      expect(Math.abs(breezeAt(at + 0.5) - breezeAt(at))).toBeLessThan(0.16);
    }));
  });

  it("has both quiet spells and gusts within any two minutes", async () => {
    await fc.assert(fc.asyncProperty(seconds, async (from) => {
      const spell = Array.from({ length: 120 }, (_, index) => breezeAt(from + index));
      expect(Math.min(...spell)).toBeLessThan(0.2);
      expect(Math.max(...spell)).toBeGreaterThan(0.6);
    }));
  });

  it("never settles into a rhythm: the pauses between gusts differ", async () => {
    await fc.assert(fc.asyncProperty(fc.integer({ min: 0, max: 2 ** 31 }), async (seed) => {
      const strengths = Array.from({ length: 3600 }, (_, at) => breezeAt(at, seed));
      const gusts = strengths.flatMap((strength, at) => (strength > 0.5 && (strengths[at - 1] ?? 0) <= 0.5 ? [at] : []));
      const pauses = gusts.slice(1).map((at, index) => at - (gusts[index] ?? 0));
      expect(Math.max(...pauses) - Math.min(...pauses)).toBeGreaterThan(30);
    }), { numRuns: 30 });
  });

  it("keeps every visit gentle: no jolts, and always both a rest and a gust", async () => {
    await fc.assert(fc.asyncProperty(seconds, fc.integer({ min: 0, max: 2 ** 41 }), async (from, seed) => {
      const spell = Array.from({ length: 240 }, (_, index) => breezeAt(from + index / 2, seed));
      expect(Math.min(...spell)).toBeLessThan(0.2);
      expect(Math.max(...spell)).toBeGreaterThan(0.6);
      expect(Math.max(...spell.slice(1).map((strength, index) => Math.abs(strength - (spell[index] ?? 0))))).toBeLessThan(0.16);
    }), { numRuns: 300 });
  });

  it("blows differently on every visit", () => {
    const visit = (seed: number): number[] => Array.from({ length: 60 }, (_, at) => breezeAt(at, seed));
    expect(visit(1)).toEqual(visit(1));
    expect(visit(1)).not.toEqual(visit(2));
  });

  it("turns only a little and slowly", async () => {
    await fc.assert(fc.asyncProperty(seconds, fc.integer({ min: 0, max: 2 ** 31 }), async (at, seed) => {
      expect(Math.abs(veerAt(at, seed))).toBeLessThanOrEqual(0.5);
      expect(Math.abs(veerAt(at + 0.5, seed) - veerAt(at, seed))).toBeLessThan(0.05);
    }));
  });
});
