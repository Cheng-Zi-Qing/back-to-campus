import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { finSpans } from "./finWindow";

const metres = (min: number, max: number): fc.Arbitrary<number> => fc.double({ min, max, noNaN: true });

describe("windows behind upright fins", () => {
  it("never puts a fin across the glass", async () => {
    await fc.assert(fc.property(metres(0.4, 3), metres(1, 3), metres(0, 1.5), metres(0, 2), (width, height, beside, above) => {
      const opening = { x: 5, bottom: 4, width, height };
      const zone = { left: 5 - width / 2 - beside, right: 5 + width / 2, bottom: 3, top: 4 + height + above };
      for (const { x, bottom, top } of finSpans({ opening, zone })) {
        const isBeside = Math.abs(x - opening.x) > width / 2;
        expect(isBeside || top <= opening.bottom || bottom >= opening.bottom + height).toBe(true);
        expect(top).toBeGreaterThan(bottom);
      }
    }));
  });
});
