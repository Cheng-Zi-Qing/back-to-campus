import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cheerAt, crowdAt } from "./dream";
import { OPENING_SECONDS, openingAt } from "./opening";

const CLEAR = 0.05;
const RECOGNISABLE = 0.08;
const moments = Array.from({ length: 400 }, (_, step) => (step / 399) * OPENING_SECONDS);

describe("the crowd of the dream", () => {
  it("fills the stands while the eyes are heavy, and can be made out", () => {
    expect(moments.some((at) => crowdAt(at) === 1 && openingAt(at).open > 0.95 && openingAt(at).blur < RECOGNISABLE)).toBe(true);
  });

  it("is gone before anything is clear", () => {
    const late = moments.filter((at) => at > OPENING_SECONDS / 2 && openingAt(at).blur < CLEAR);
    expect(late.length).toBeGreaterThan(0);
    expect(late.every((at) => crowdAt(at) === 0)).toBe(true);
  });

  it("never comes back once it starts to go", () => {
    fc.assert(fc.property(fc.double({ min: 0, max: OPENING_SECONDS, noNaN: true }), (at) => {
      expect(crowdAt(at + 0.05)).toBeLessThanOrEqual(crowdAt(at));
    }));
  });

  it("is looked at to the left and to the right while it is there", () => {
    const turns = moments.filter((at) => crowdAt(at) === 1 && openingAt(at).open > 0.95).map((at) => openingAt(at).turn);
    expect(Math.max(...turns)).toBeGreaterThan(0.5);
    expect(Math.min(...turns)).toBeLessThan(-0.5);
  });
});

describe("the cheering", () => {
  it("is heard in the dark first, dull and far away", () => {
    const dark = cheerAt(1.2);
    expect(openingAt(1.2).open).toBeLessThan(0.05);
    expect(dark.volume).toBeGreaterThan(0);
    expect(dark.volume).toBeLessThan(0.5);
    expect(dark.nearness).toBeLessThan(0.3);
  });

  it("is loudest with the crowd in sight, and silent at the end", () => {
    const loudest = moments.reduce((best, at) => (cheerAt(at).volume > cheerAt(best).volume ? at : best), 0);
    expect(crowdAt(loudest)).toBe(1);
    expect(cheerAt(OPENING_SECONDS).volume).toBe(0);
  });
});
