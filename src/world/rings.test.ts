import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { insideAlong, isInsideRing, longEdges, placeAlong } from "./rings";

const square = [[0, 0], [10, 0], [10, 10], [0, 10]] as const;

describe("rings", () => {
  it("tells inside from outside", () => {
    expect(isInsideRing(square, 5, 5)).toBe(true);
    expect(isInsideRing(square, 12, 5)).toBe(false);
  });

  it("gives the same answer along a whole row as spot by spot", async () => {
    const corner = fc.tuple(fc.integer({ min: -20, max: 20 }), fc.integer({ min: -20, max: 20 }));
    await fc.assert(fc.property(fc.array(corner, { minLength: 3, maxLength: 12 }), fc.integer({ min: -44, max: 44 }), (ring, doubled) => {
      const z = doubled / 2;
      const isInside = insideAlong(ring, z);
      return Array.from({ length: 90 }, (_, index) => index / 2 - 22).every((x) => isInside(x) === isInsideRing(ring, x, z));
    }));
  });

  it("joins nearly straight corners into one wall", () => {
    expect(longEdges([[0, 0], [5, 0.01], [10, 0], [10, 10], [0, 10]])).toHaveLength(4);
  });

  it("places posts at even spacing beside a path", () => {
    const posts = placeAlong([[0, 0], [30, 0]], { spacing: 10, offset: 2 });
    expect(posts.map(({ x }) => x)).toEqual([5, 15, 25]);
    expect(posts.every(({ z }) => Math.abs(z) === 2)).toBe(true);
  });
});
