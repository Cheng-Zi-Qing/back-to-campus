import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { OPENING_SECONDS, openingAt, shadeOf, shouldOpen } from "./opening";

const moment = fc.double({ min: 0, max: OPENING_SECONDS, noNaN: true });

describe("opening the eyes", () => {
  it("starts in the dark, looking up, and ends wide awake on the view of the place", () => {
    expect(openingAt(0)).toMatchObject({ open: 0, isOver: false });
    expect(openingAt(0).lift).toBeGreaterThan(0.3);
    expect(openingAt(OPENING_SECONDS)).toEqual({ open: 1, blur: 0, glare: 0, haze: 0, lift: 0, turn: 0, roll: 0, isOver: true });
  });

  it("keeps the eyes shut when the clock of the first frame runs behind", () => {
    expect(openingAt(-0.01)).toEqual(openingAt(0));
  });

  it("blinks at least twice before the eyes stay open", () => {
    const opens = Array.from({ length: 200 }, (_, step) => openingAt((step / 199) * OPENING_SECONDS).open);
    const closings = opens.filter((open, step) => step > 0 && step < 199 && open < (opens[step - 1] ?? 0) && open <= (opens[step + 1] ?? 1));
    expect(closings.length).toBeGreaterThanOrEqual(2);
  });

  it("lets the eyes lose the picture once more before it becomes clear", () => {
    const blurs = Array.from({ length: 200 }, (_, step) => openingAt((step / 199) * OPENING_SECONDS)).filter(({ open }) => open > 0.95).map(({ blur }) => blur);
    expect(blurs.some((blur, step) => blur > (blurs[step - 1] ?? 1) + 1e-4)).toBe(true);
    expect(blurs[0]).toBeGreaterThan(0.25);
  });

  it("shows nothing but light while the eyes first open", () => {
    const first = Array.from({ length: 200 }, (_, step) => openingAt((step / 199) * OPENING_SECONDS)).find(({ open }) => open > 0.05);
    expect(first?.blur).toBeGreaterThan(0.9);
    expect(first?.haze).toBeGreaterThan(0.5);
  });

  it("never jumps", () => {
    fc.assert(fc.property(moment, (at) => {
      const [now, next] = [openingAt(at), openingAt(Math.min(OPENING_SECONDS, at + 0.016))];
      expect(Math.abs(next.open - now.open)).toBeLessThan(0.12);
      expect(Math.abs(next.lift - now.lift)).toBeLessThan(0.02);
    }));
  });
});

describe("the light between the eyelids", () => {
  it("is gone before the lids meet, so that a blink leaves no bright line", () => {
    expect([0, 0.01, 0.03].map(shadeOf)).toEqual([1, 1, 1]);
  });

  it("comes back without a jump as the lids part", () => {
    expect(shadeOf(0.2)).toBe(0);
    fc.assert(fc.property(moment, (at) => {
      expect(Math.abs(shadeOf(openingAt(at + 0.016).open) - shadeOf(openingAt(at).open))).toBeLessThan(0.25);
    }));
  });
});

describe("when the opening plays", () => {
  const visit = { search: "?school=ui", hasPose: false, wasSeen: false, wantsStill: false };

  it("plays on the first visit only", () => {
    expect(shouldOpen(visit)).toBe(true);
    expect(shouldOpen({ ...visit, wasSeen: true })).toBe(false);
  });

  it("stays away from an address that names a spot, and plays again when asked", () => {
    expect(shouldOpen({ ...visit, hasPose: true })).toBe(false);
    expect(shouldOpen({ search: "?opening", hasPose: false, wasSeen: true, wantsStill: false })).toBe(true);
  });

  it("leaves out visitors whose system asks for less motion", () => {
    expect(shouldOpen({ ...visit, wantsStill: true })).toBe(false);
  });
});
