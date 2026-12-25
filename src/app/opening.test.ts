import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { OPENING_SECONDS, openingAt, shouldOpen } from "./opening";

const moment = fc.double({ min: 0, max: OPENING_SECONDS, noNaN: true });

describe("opening the eyes", () => {
  it("starts in the dark, looking up, and ends wide awake on the view of the place", () => {
    expect(openingAt(0)).toMatchObject({ open: 0, isOver: false });
    expect(openingAt(0).lift).toBeGreaterThan(0.3);
    expect(openingAt(OPENING_SECONDS)).toEqual({ open: 1, blur: 0, glare: 0, lift: 0, isOver: true });
  });

  it("keeps the eyes shut when the clock of the first frame runs behind", () => {
    expect(openingAt(-0.01)).toEqual(openingAt(0));
  });

  it("blinks at least twice before the eyes stay open", () => {
    const opens = Array.from({ length: 200 }, (_, step) => openingAt((step / 199) * OPENING_SECONDS).open);
    const closings = opens.filter((open, step) => step > 0 && step < 199 && open < (opens[step - 1] ?? 0) && open <= (opens[step + 1] ?? 1));
    expect(closings.length).toBeGreaterThanOrEqual(2);
  });

  it("never jumps", () => {
    fc.assert(fc.property(moment, (at) => {
      const [now, next] = [openingAt(at), openingAt(Math.min(OPENING_SECONDS, at + 0.016))];
      expect(Math.abs(next.open - now.open)).toBeLessThan(0.12);
      expect(Math.abs(next.lift - now.lift)).toBeLessThan(0.02);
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
